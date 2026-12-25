import { MENU } from './menu.js';

const INSERT_FOOD = `INSERT INTO food (productName, price, description, productType, productImage)
                     VALUES (:name, :price, :description, :type, :image) RETURNING id`;

const TABLES = [
    // role: 'admin' эрхийг зөвхөн create-admin.js, эсвэл онлайнд /setup өгнө. Сайтаас бүртгүүлэгч 'visitor' байна
    `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        passwordHash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'visitor'))
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
        tokenHash TEXT PRIMARY KEY,
        userId INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        expiresAt INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        requestKey TEXT NOT NULL UNIQUE,
        createdAt INTEGER NOT NULL,
        customerName TEXT NOT NULL,
        phone TEXT NOT NULL,
        note TEXT NOT NULL,
        payment TEXT NOT NULL,
        total REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done', 'cancelled'))
    )`,
    `CREATE TABLE IF NOT EXISTS order_items (
        orderId INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        price REAL NOT NULL,
        count INTEGER NOT NULL
    )`,
    'CREATE INDEX IF NOT EXISTS order_items_order ON order_items (orderId)',
    `CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        createdAt INTEGER NOT NULL,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        subject TEXT NOT NULL,
        message TEXT NOT NULL
    )`,
    // Оролдлогын хязгаар: онлайнд олон сервер зэрэг ажилладаг тул санд тоолно
    `CREATE TABLE IF NOT EXISTS attempts (
        key TEXT PRIMARY KEY,
        count INTEGER NOT NULL,
        until INTEGER NOT NULL
    )`,
    'CREATE TABLE IF NOT EXISTS used_codes (codeHash TEXT PRIMARY KEY)',
    // QPay-ийн нэхэмжлэх, захиалга бүрд нэг. invoiceId нь NULL: яг одоо үүсгэж байна
    `CREATE TABLE IF NOT EXISTS qpay_invoices (
        orderId INTEGER PRIMARY KEY REFERENCES orders (id) ON DELETE CASCADE,
        number TEXT NOT NULL,
        secretHash TEXT NOT NULL UNIQUE,
        startedAt INTEGER NOT NULL,
        test INTEGER NOT NULL CHECK (test IN (0, 1)),
        invoiceId TEXT,
        qrImage TEXT,
        banks TEXT,
        paidAt INTEGER
    )`,
    // Онлайнд файл хадгалах дискгүй тул хоолны зураг санд байна
    `CREATE TABLE IF NOT EXISTS images (
        name TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        createdAt INTEGER NOT NULL,
        bytes BLOB NOT NULL
    )`,
];

const flag = (initial) => `INTEGER NOT NULL DEFAULT ${initial}`;
// Хуучин санд дутуу байж болох багана
const COLUMNS = [
    ['food', 'available', `${flag(1)} CHECK (available IN (0, 1))`], // 0: түр дууссан, захиалж болохгүй
    ['orders', 'accepted', `${flag(0)} CHECK (accepted IN (0, 1))`], // гал тогоо хүлээн авсан
    ['orders', 'paid', `${flag(0)} CHECK (paid IN (0, 1))`], // ажилтан төлбөрийг шалгасан
    ['orders', 'tableName', 'TEXT'], // '': очиж авна, NULL: энэ багана нэмэгдэхээс өмнөх захиалга
    ['feedback', 'seen', `${flag(0)} CHECK (seen IN (0, 1))`],
];

const ORDER_ITEMS = `SELECT orderId, name, price, count FROM order_items`;
const HOUR = 60 * 60 * 1000;
// Туршилтын QPay-ээр төлсөн: жинхэнэ мөнгө ороогүй
const TEST_PAID = 'EXISTS (SELECT 1 FROM qpay_invoices WHERE orderId = orders.id AND test = 1 AND paidAt IS NOT NULL) AS testPaid';

// Хаана ч ижил ажиллах сан. driver: { query(sql, args) → мөрүүд, batch([[sql, args]]) → бүгд эсвэл юу ч үгүй, close() }
export function createStore(driver) {
    const { batch } = driver;

    async function prepare() {
        const hasMenu = async () => (await driver.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'food'")).length > 0;
        if (!await hasMenu()) {
            try {
                await batch([
                    [`CREATE TABLE food (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        productName TEXT NOT NULL,
                        price REAL NOT NULL CHECK (price >= 0),
                        description TEXT NOT NULL,
                        productType TEXT NOT NULL,
                        productImage TEXT NOT NULL
                    )`],
                    ...MENU.map((food) => [INSERT_FOOD, food]),
                ]);
            } catch (err) {
                if (!await hasMenu()) throw err; // зэрэг эхэлсэн өөр сервер цэсийг бичсэн
            }
        }
        await batch(TABLES.map((sql) => [sql]));
        const missing = async (table, name) => !(await driver.query(`PRAGMA table_info(${table})`)).some((column) => column.name === name);
        for (const [table, name, type] of COLUMNS) {
            if (!await missing(table, name)) continue;
            try {
                await driver.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
            } catch (err) {
                if (await missing(table, name)) throw err;
            }
        }
    }
    let ready;
    const start = () => {
        ready ??= prepare().catch((err) => { ready = undefined; throw err; });
        return ready;
    };

    const all = async (sql, args) => { await start(); return driver.query(sql, args); };
    const one = async (sql, args) => (await all(sql, args))[0];
    // sql нь RETURNING-тэй байна
    const change = async (sql, args) => ({ affectedRows: (await all(sql, args)).length });
    const together = async (statements) => { await start(); return batch(statements); };

    const withItems = (orders, items) => orders.map((order) => ({
        ...order,
        items: items.filter(({ orderId }) => orderId === order.id).map(({ name, price, count }) => ({ name, price, count })),
    }));
    const saveAdmin = (user) => [
        [`INSERT INTO users (name, email, passwordHash, role) VALUES (:name, :email, :passwordHash, 'admin')
          ON CONFLICT (email) DO UPDATE SET passwordHash = excluded.passwordHash, role = 'admin'`, user],
        // хуучин нууц үгээр нэвтэрсэн бүгдийг гаргана
        ['DELETE FROM sessions WHERE userId = (SELECT id FROM users WHERE email = :email)', { email: user.email }],
    ];

    return {
        start,
        list: () => all('SELECT * FROM food ORDER BY id'),
        get: (id) => all('SELECT * FROM food WHERE id = :id', { id }),
        // food: { name, price, description, type, image }
        create: async (food) => ({ affectedRows: 1, insertId: (await one(INSERT_FOOD, food)).id }),
        update: (id, food) => change(`UPDATE food SET productName = :name, price = :price, description = :description,
                                      productType = :type, productImage = :image WHERE id = :id RETURNING id`, { ...food, id }),
        setAvailable: (id, available) => change('UPDATE food SET available = :available WHERE id = :id RETURNING id', { id, available: Number(available) }),
        remove: (id) => change('DELETE FROM food WHERE id = :id RETURNING id', { id }),

        findUser: (email) => one('SELECT * FROM users WHERE email = :email', { email }),
        // false: имэйл аль хэдийн бүртгэлтэй
        addVisitor: async (user) => (await change(`INSERT INTO users (name, email, passwordHash, role)
            VALUES (:name, :email, :passwordHash, 'visitor') ON CONFLICT (email) DO NOTHING RETURNING id`, user)).affectedRows === 1,
        saveAdmin: async (user) => { await together(saveAdmin(user)); },
        // Нэг код нэг л удаа админ үүсгэнэ. false: код ашиглагдсан
        saveFirstAdmin: async (user, codeHash) => {
            const used = () => one('SELECT 1 FROM used_codes WHERE codeHash = :codeHash', { codeHash });
            if (await used()) return false;
            try {
                await together([['INSERT INTO used_codes (codeHash) VALUES (:codeHash)', { codeHash }], ...saveAdmin(user)]);
                return true;
            } catch (err) {
                if (await used()) return false;
                throw err;
            }
        },
        addSession: async (tokenHash, userId, expiresAt) => {
            const now = Date.now();
            await together([
                ['DELETE FROM sessions WHERE expiresAt <= :now', { now }],
                ['DELETE FROM attempts WHERE until <= :now', { now }],
                ['INSERT INTO sessions (tokenHash, userId, expiresAt) VALUES (:tokenHash, :userId, :expiresAt)', { tokenHash, userId, expiresAt }],
            ]);
        },
        sessionUser: (tokenHash) => one(`SELECT users.name, users.email, users.role FROM sessions
                                         JOIN users ON users.id = sessions.userId
                                         WHERE sessions.tokenHash = :tokenHash AND sessions.expiresAt > :now`, { tokenHash, now: Date.now() }),
        dropSession: async (tokenHash) => { await all('DELETE FROM sessions WHERE tokenHash = :tokenHash', { tokenHash }); },

        // windowMs хугацаанд max удаа true. Нэг үйлдлээр тоолж, шалгадаг тул зэрэг илгээсэн хүсэлт хязгаарыг давахгүй.
        attempt: async (key, max, windowMs) => {
            const now = Date.now();
            const { affectedRows } = await change(`INSERT INTO attempts (key, count, until) VALUES (:key, 1, :until)
                ON CONFLICT (key) DO UPDATE SET
                    count = CASE WHEN until <= :now THEN 1 ELSE count + 1 END,
                    until = CASE WHEN until <= :now THEN :until ELSE until END
                WHERE until <= :now OR count < :max RETURNING count`, { key, now, max, until: now + windowMs });
            return affectedRows === 1;
        },
        clearAttempts: async (key) => { await all('DELETE FROM attempts WHERE key = :key', { key }); },

        // order: { key, name, phone, note, tableName, payment, items: [{ id, count }] }. check(total, foods) алдаа шидвэл хадгалахгүй.
        // Ижил key дахин ирвэл (сүлжээ тасарч дахин илгээсэн) өмнөх захиалгыг буцаана.
        createOrder: async ({ items, ...order }, check) => {
            const saved = 'SELECT id, total FROM orders WHERE requestKey = :key';
            const existing = await one(saved, { key: order.key });
            if (existing) return existing;
            const menu = new Map((await all('SELECT * FROM food')).map((food) => [food.id, food]));
            const foods = items.map(({ id, count }) => ({ food: menu.get(id), count }));
            // Үнийг хөтчөөс авахгүй, мэдээллийн сангаас тооцно
            const total = foods.reduce((sum, { food, count }) => sum + (food ? food.price * count : 0), 0);
            check(total, foods);
            const [, , rows] = await together([
                [`INSERT INTO orders (requestKey, createdAt, customerName, phone, note, tableName, payment, total)
                  VALUES (:key, :createdAt, :name, :phone, :note, :tableName, :payment, :total)
                  ON CONFLICT (requestKey) DO NOTHING`, { ...order, total, createdAt: Date.now() }],
                [`INSERT INTO order_items (orderId, name, price, count)
                  SELECT orders.id, item.value ->> 'name', item.value ->> 'price', item.value ->> 'count'
                  FROM orders, json_each(:items) AS item
                  WHERE orders.requestKey = :key AND NOT EXISTS (SELECT 1 FROM order_items WHERE orderId = orders.id)
                  ORDER BY item.key`, {
                    key: order.key,
                    items: JSON.stringify(foods.map(({ food, count }) => ({ name: food.productName, price: food.price, count }))),
                }],
                [saved, { key: order.key }],
            ]);
            return rows[0];
        },
        // Захиалагч өөрийн түлхүүрээр төлөвөө харна. Нэр, утас, тэмдэглэл гарахгүй.
        trackOrder: async (key) => {
            const [orders, items] = await together([
                [`SELECT id, createdAt, total, tableName, payment, status, accepted, paid, ${TEST_PAID} FROM orders WHERE requestKey = :key`, { key }],
                [`${ORDER_ITEMS} WHERE orderId = (SELECT id FROM orders WHERE requestKey = :key) ORDER BY rowid`, { key }],
            ]);
            return withItems(orders, items)[0];
        },
        orders: async () => {
            // Шинэ захиалга хэзээ ч жагсаалтаас үлдэхгүй: эхэнд нь гарна
            const latest = "FROM orders ORDER BY status = 'new' DESC, id DESC LIMIT 200";
            const [orders, items] = await together([
                [`SELECT id, createdAt, customerName, phone, note, tableName, payment, total, status, accepted, paid, ${TEST_PAID} ${latest}`],
                [`${ORDER_ITEMS} WHERE orderId IN (SELECT id ${latest}) ORDER BY rowid`],
            ]);
            return withItems(orders, items);
        },
        // change: { status, accepted, paid }, зөвхөн өгснийг нь өөрчилнө
        updateOrder: (id, { status = null, accepted, paid }) => {
            const optional = (value) => (value === undefined ? null : Number(value));
            return change(`UPDATE orders SET status = COALESCE(:status, status), accepted = COALESCE(:accepted, accepted),
                           paid = COALESCE(:paid, paid) WHERE id = :id RETURNING id`, { id, status, accepted: optional(accepted), paid: optional(paid) });
        },

        orderTotal: async (id) => (await one('SELECT total FROM orders WHERE id = :id', { id })).total,
        qpayInvoice: (orderId) => one('SELECT * FROM qpay_invoices WHERE orderId = :orderId', { orderId }),
        qpayInvoiceBySecret: (secretHash) => one('SELECT * FROM qpay_invoices WHERE secretHash = :secretHash', { secretHash }),
        // Нэг захиалгад зэрэг хоёр нэхэмжлэх үүсгэхгүй. false: өөр хүсэлт үүсгэж байна, эсвэл үүссэн. Гацсан бол minStart-аас хойш дахин авна.
        startQpayInvoice: async (invoice) => (await change(`INSERT INTO qpay_invoices (orderId, number, secretHash, startedAt, test)
            VALUES (:orderId, :number, :secretHash, :startedAt, :test)
            ON CONFLICT (orderId) DO UPDATE SET number = excluded.number, secretHash = excluded.secretHash,
                startedAt = excluded.startedAt, test = excluded.test
            WHERE invoiceId IS NULL AND startedAt < :minStart RETURNING orderId`, invoice)).affectedRows === 1,
        // false: энэ хооронд өөр хүсэлт дахин эхлүүлсэн
        saveQpayInvoice: async ({ number, invoiceId, qrImage, banks }) => (await change(`UPDATE qpay_invoices
            SET invoiceId = :invoiceId, qrImage = :qrImage, banks = :banks WHERE number = :number RETURNING orderId`,
        { number, invoiceId, qrImage, banks: JSON.stringify(banks) })).affectedRows === 1,
        dropQpayInvoice: async (number) => { await all('DELETE FROM qpay_invoices WHERE number = :number AND paidAt IS NULL', { number }); },
        markQpayPaid: async (orderId) => {
            await together([
                ['UPDATE qpay_invoices SET paidAt = COALESCE(paidAt, :now) WHERE orderId = :orderId', { orderId, now: Date.now() }],
                ['UPDATE orders SET paid = 1 WHERE id = :orderId', { orderId }],
            ]);
        },
        waiting: () => one(`SELECT COUNT(*) AS count, COALESCE(MAX(id), 0) AS latest,
                            (SELECT COUNT(*) FROM feedback WHERE seen = 0) AS feedback
                            FROM orders WHERE status = 'new' AND accepted = 0`),

        addFeedback: async (feedback) => {
            await all(`INSERT INTO feedback (createdAt, name, email, subject, message)
                       VALUES (:createdAt, :name, :email, :subject, :message)`, { ...feedback, createdAt: Date.now() });
        },
        feedback: () => all('SELECT * FROM feedback ORDER BY id DESC LIMIT 200'),
        setSeen: (id, seen) => change('UPDATE feedback SET seen = :seen WHERE id = :id RETURNING id', { id, seen: Number(seen) }),

        // dayStarts: өдөр бүрийн эхлэл, хамгийн сүүлийнх нь өнөөдөр
        stats: async (dayStarts) => {
            const totals = (start, end = Number.MAX_SAFE_INTEGER) => [
                `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue FROM orders
                 WHERE status <> 'cancelled' AND createdAt >= :start AND createdAt < :end`, { start, end }];
            const [[allTime], top, ...days] = await together([
                totals(0),
                [`SELECT name, SUM(count) AS count, SUM(count * price) AS revenue FROM order_items
                  JOIN orders ON orders.id = order_items.orderId
                  WHERE orders.status <> 'cancelled'
                  GROUP BY name ORDER BY count DESC, name LIMIT 10`],
                ...dayStarts.map((start, i) => totals(start, dayStarts[i + 1])),
            ]);
            const rows = days.map(([day], i) => ({ start: dayStarts[i], ...day }));
            return { all: allTime, today: rows.at(-1), days: rows, top };
        },

        saveImage: async (image) => {
            await all('INSERT INTO images (name, type, createdAt, bytes) VALUES (:name, :type, :createdAt, :bytes)', { ...image, createdAt: Date.now() });
        },
        image: (name) => one('SELECT type, bytes FROM images WHERE name = :name', { name }),
        // Цэсэнд ашиглагдахгүй болсон зураг. Яг одоо хадгалагдаж байгааг хөндөхгүй.
        dropUnusedImages: async () => {
            await all(`DELETE FROM images WHERE createdAt < :before
                       AND '/uploads/' || name NOT IN (SELECT productImage FROM food)`, { before: Date.now() - HOUR });
        },
        removeImage: async (name) => { await all('DELETE FROM images WHERE name = :name', { name }); },
        close: () => driver.close(),
    };
}
