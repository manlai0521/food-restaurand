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
        );`);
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
    };

    return {
        list: () => statements.list.all(),
        get: (id) => statements.get.all(id),
        // food: { name, price, description, type, image }
        create: (food) => ({ affectedRows: 1, insertId: Number(statements.insert.run(food).lastInsertRowid) }),
        update: (id, food) => ({ affectedRows: Number(statements.update.run({ ...food, id }).changes) }),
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
        close: () => db.close(),
    };
}
