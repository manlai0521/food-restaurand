import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MENU } from './menu.js';

// SQLite: бүх өгөгдөл нэг файлд байна, тусдаа мэдээллийн сангийн сервер хэрэггүй.
export function openDatabase(file) {
    if (file !== ':memory:') mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    const db = new DatabaseSync(file);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');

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
    };

    return {
        list: () => statements.list.all(),
        get: (id) => statements.get.all(id),
        // food: { name, price, description, type, image }
        create: (food) => ({ affectedRows: 1, insertId: Number(statements.insert.run(food).lastInsertRowid) }),
        update: (id, food) => ({ affectedRows: Number(statements.update.run({ ...food, id }).changes) }),
        remove: (id) => ({ affectedRows: Number(statements.remove.run(id).changes) }),
        close: () => db.close(),
    };
}
