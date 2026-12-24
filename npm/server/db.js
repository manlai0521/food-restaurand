import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { MENU } from './menu.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DB_FILE = process.env.DB_FILE || path.join(here, 'data', 'food.db');

// SQLite: бүх өгөгдөл нэг файлд байна, тусдаа мэдээллийн сангийн сервер хэрэггүй.
export function openDatabase(file) {
    if (file !== ':memory:') mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    const db = new DatabaseSync(file);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');

    const insertSql = `INSERT INTO food (productName, price, description, productType, productImage)
                       VALUES (:name, :price, :description, :type, :image)`;

    // Хуучин файлд дутуу байгаа тийм/үгүй (1/0) баганыг нэмнэ
    const addColumn = (table, name, initial) => {
        if (db.prepare(`PRAGMA table_info(${table})`).all().some((column) => column.name === name)) return;
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} INTEGER NOT NULL DEFAULT ${initial} CHECK (${name} IN (0, 1))`);
    };

    const addText = (table, name) => {
        if (db.prepare(`PRAGMA table_info(${table})`).all().some((column) => column.name === name)) return;
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} TEXT`);
    };

    // IMMEDIATE: хоёр сервер зэрэг эхэлбэл цэсийг зөвхөн нэг нь бичнэ
    db.exec('BEGIN IMMEDIATE');
    try {
        const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'food'").get();
        if (!exists) {
            db.exec(`CREATE TABLE food (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                productName TEXT NOT NULL,
                price REAL NOT NULL CHECK (price >= 0),
                description TEXT NOT NULL,
                productType TEXT NOT NULL,
                productImage TEXT NOT NULL
            )`);
            const insert = db.prepare(insertSql);
            for (const food of MENU) insert.run(food);
        }
        // 0: түр дууссан, цэсэнд харагдах ч захиалж болохгүй
        addColumn('food', 'available', 1);
        // role: 'admin' эрхийг зөвхөн create-admin.js өгнө, сайтаас бүртгүүлэгч 'visitor' байна
        db.exec(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            passwordHash TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'visitor'))
        );
        CREATE TABLE IF NOT EXISTS sessions (
            tokenHash TEXT PRIMARY KEY,
            userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
            expiresAt INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            requestKey TEXT NOT NULL UNIQUE,
            createdAt INTEGER NOT NULL,
            customerName TEXT NOT NULL,
            phone TEXT NOT NULL,
            note TEXT NOT NULL,
            payment TEXT NOT NULL,
            total REAL NOT NULL,
            status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done', 'cancelled'))
        );
        CREATE TABLE IF NOT EXISTS order_items (
            orderId INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            price REAL NOT NULL,
            count INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS order_items_order ON order_items (orderId);
        CREATE TABLE IF NOT EXISTS feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            createdAt INTEGER NOT NULL,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            subject TEXT NOT NULL,
            message TEXT NOT NULL
        );`);
        addColumn('orders', 'accepted', 0); // гал тогоо хүлээн авсан
        addColumn('orders', 'paid', 0); // ажилтан төлбөрийг шалгасан
        addText('orders', 'tableName'); // '': очиж авна, NULL: энэ багана нэмэгдэхээс өмнөх захиалга
        addColumn('feedback', 'seen', 0);
        db.exec('COMMIT');
    } catch (err) {
        db.exec('ROLLBACK');
        throw err;
    }

    const statements = {
        list: db.prepare('SELECT * FROM food ORDER BY id'),
        get: db.prepare('SELECT * FROM food WHERE id = ?'),
        insert: db.prepare(insertSql),
        update: db.prepare(`UPDATE food SET productName = :name, price = :price, description = :description,
                            productType = :type, productImage = :image WHERE id = :id`),
        setAvailable: db.prepare('UPDATE food SET available = ? WHERE id = ?'),
        remove: db.prepare('DELETE FROM food WHERE id = ?'),
        findUser: db.prepare('SELECT * FROM users WHERE email = ?'),
        addVisitor: db.prepare(`INSERT INTO users (name, email, passwordHash, role)
                                VALUES (:name, :email, :passwordHash, 'visitor') ON CONFLICT (email) DO NOTHING`),
        saveAdmin: db.prepare(`INSERT INTO users (name, email, passwordHash, role)
                               VALUES (:name, :email, :passwordHash, 'admin')
                               ON CONFLICT (email) DO UPDATE SET passwordHash = excluded.passwordHash, role = 'admin'`),
        dropSessions: db.prepare('DELETE FROM sessions WHERE userId = (SELECT id FROM users WHERE email = ?)'),
        dropExpired: db.prepare('DELETE FROM sessions WHERE expiresAt <= ?'),
        addSession: db.prepare('INSERT INTO sessions (tokenHash, userId, expiresAt) VALUES (?, ?, ?)'),
        sessionUser: db.prepare(`SELECT users.name, users.email, users.role FROM sessions
                                 JOIN users ON users.id = sessions.userId
                                 WHERE sessions.tokenHash = ? AND sessions.expiresAt > ?`),
        dropSession: db.prepare('DELETE FROM sessions WHERE tokenHash = ?'),
        orderByKey: db.prepare('SELECT id, total FROM orders WHERE requestKey = ?'),
        trackOrder: db.prepare('SELECT id, createdAt, total, tableName, payment, status, accepted, paid FROM orders WHERE requestKey = ?'),
        addOrder: db.prepare(`INSERT INTO orders (requestKey, createdAt, customerName, phone, note, tableName, payment, total)
                              VALUES (:key, :createdAt, :name, :phone, :note, :tableName, :payment, :total)`),
        addOrderItem: db.prepare('INSERT INTO order_items (orderId, name, price, count) VALUES (?, ?, ?, ?)'),
        // Шинэ захиалга хэзээ ч жагсаалтаас үлдэхгүй: эхэнд нь гарна
        orders: db.prepare(`SELECT id, createdAt, customerName, phone, note, tableName, payment, total, status, accepted, paid FROM orders
                            ORDER BY status = 'new' DESC, id DESC LIMIT 200`),
        orderItems: db.prepare('SELECT name, price, count FROM order_items WHERE orderId = ? ORDER BY rowid'),
        updateOrder: db.prepare(`UPDATE orders SET status = COALESCE(:status, status), accepted = COALESCE(:accepted, accepted),
                                 paid = COALESCE(:paid, paid) WHERE id = :id`),
        addFeedback: db.prepare(`INSERT INTO feedback (createdAt, name, email, subject, message)
                                 VALUES (:createdAt, :name, :email, :subject, :message)`),
        feedback: db.prepare('SELECT * FROM feedback ORDER BY id DESC LIMIT 200'),
        setSeen: db.prepare('UPDATE feedback SET seen = ? WHERE id = ?'),
        unseen: db.prepare('SELECT COUNT(*) AS count FROM feedback WHERE seen = 0'),
        waiting: db.prepare("SELECT COUNT(*) AS count, COALESCE(MAX(id), 0) AS latest FROM orders WHERE status = 'new' AND accepted = 0"),
        totals: db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue FROM orders
                            WHERE status <> 'cancelled' AND createdAt >= ? AND createdAt < ?`),
        topFoods: db.prepare(`SELECT name, SUM(count) AS count, SUM(count * price) AS revenue FROM order_items
                              JOIN orders ON orders.id = order_items.orderId
                              WHERE orders.status <> 'cancelled'
                              GROUP BY name ORDER BY count DESC, name LIMIT 10`),
    };

    // work() бүхэлдээ хадгалагдана, эсвэл юу ч хадгалагдахгүй
    const transaction = (work) => {
        db.exec('BEGIN IMMEDIATE');
        try {
            const result = work();
            db.exec('COMMIT');
            return result;
        } catch (err) {
            db.exec('ROLLBACK');
            throw err;
        }
    };

    return {
        list: () => statements.list.all(),
        get: (id) => statements.get.all(id),
        // food: { name, price, description, type, image }
        create: (food) => ({ affectedRows: 1, insertId: Number(statements.insert.run(food).lastInsertRowid) }),
        update: (id, food) => ({ affectedRows: Number(statements.update.run({ ...food, id }).changes) }),
        setAvailable: (id, available) => ({ affectedRows: Number(statements.setAvailable.run(available ? 1 : 0, id).changes) }),
        remove: (id) => ({ affectedRows: Number(statements.remove.run(id).changes) }),
        findUser: (email) => statements.findUser.get(email),
        // false: имэйл аль хэдийн бүртгэлтэй
        addVisitor: (user) => Number(statements.addVisitor.run(user).changes) === 1,
        saveAdmin: (user) => {
            statements.saveAdmin.run(user);
            statements.dropSessions.run(user.email); // хуучин нууц үгээр нэвтэрсэн бүгдийг гаргана
        },
        addSession: (tokenHash, userId, expiresAt) => {
            statements.dropExpired.run(Date.now());
            statements.addSession.run(tokenHash, userId, expiresAt);
        },
        sessionUser: (tokenHash) => statements.sessionUser.get(tokenHash, Date.now()),
        dropSession: (tokenHash) => { statements.dropSession.run(tokenHash); },
        // order: { key, name, phone, note, tableName, payment, items: [{ id, count }] }. check(total, foods) алдаа шидвэл хадгалахгүй.
        // Ижил key дахин ирвэл (сүлжээ тасарч дахин илгээсэн) өмнөх захиалгыг буцаана.
        createOrder: ({ items, ...order }, check) => transaction(() => {
            const existing = statements.orderByKey.get(order.key);
            if (existing) return existing;
            const foods = items.map(({ id, count }) => ({ food: statements.get.get(id), count }));
            // Үнийг хөтчөөс авахгүй, мэдээллийн сангаас тооцно
            const total = foods.reduce((sum, { food, count }) => sum + (food ? food.price * count : 0), 0);
            check(total, foods);
            const id = Number(statements.addOrder.run({ ...order, total, createdAt: Date.now() }).lastInsertRowid);
            for (const { food, count } of foods) statements.addOrderItem.run(id, food.productName, food.price, count);
            return { id, total };
        }),
        // Захиалагч өөрийн түлхүүрээр төлөвөө харна. Нэр, утас, тэмдэглэл гарахгүй.
        trackOrder: (key) => {
            const order = statements.trackOrder.get(key);
            return order && { ...order, items: statements.orderItems.all(order.id) };
        },
        orders: () => statements.orders.all().map((order) => ({ ...order, items: statements.orderItems.all(order.id) })),
        // change: { status, accepted, paid }, зөвхөн өгснийг нь өөрчилнө
        updateOrder: (id, { status = null, accepted, paid }) => {
            const flag = (value) => (value === undefined ? null : Number(value));
            const result = statements.updateOrder.run({ id, status, accepted: flag(accepted), paid: flag(paid) });
            return { affectedRows: Number(result.changes) };
        },
        addFeedback: (feedback) => { statements.addFeedback.run({ ...feedback, createdAt: Date.now() }); },
        feedback: () => statements.feedback.all(),
        setSeen: (id, seen) => ({ affectedRows: Number(statements.setSeen.run(Number(seen), id).changes) }),
        waiting: () => ({ ...statements.waiting.get(), feedback: statements.unseen.get().count }),
        // dayStarts: өдөр бүрийн эхлэл, хамгийн сүүлийнх нь өнөөдөр
        stats: (dayStarts) => {
            const days = dayStarts.map((start, i) => ({
                start, ...statements.totals.get(start, dayStarts[i + 1] ?? Number.MAX_SAFE_INTEGER)
            }));
            return {
                all: statements.totals.get(0, Number.MAX_SAFE_INTEGER), today: days.at(-1), days, top: statements.topFoods.all()
            };
        },
        close: () => db.close(),
    };
}
