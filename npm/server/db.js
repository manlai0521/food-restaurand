import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from './store.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DB_FILE = process.env.DB_FILE || path.join(here, 'data', 'food.db');

// PC дээр: SQLite, бүх өгөгдөл нэг файлд байна. Онлайнд Turso ашиглана (online.js).
export function openDatabase(file) {
    if (file !== ':memory:') mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    const db = new DatabaseSync(file);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');

    const prepared = new Map();
    const query = (sql, args = {}) => {
        let statement = prepared.get(sql);
        if (!statement) prepared.set(sql, statement = db.prepare(sql));
        return statement.all(args);
    };
    // Нэг ч await байхгүй тул өөр хүсэлт дундуур нь орохгүй
    const batch = (statements) => {
        db.exec('BEGIN IMMEDIATE');
        try {
            const results = statements.map(([sql, args]) => query(sql, args));
            db.exec('COMMIT');
            return results;
        } catch (err) {
            db.exec('ROLLBACK');
            throw err;
        }
    };
    return createStore({
        query: async (sql, args) => query(sql, args),
        batch: async (statements) => batch(statements),
        close: () => db.close(),
    });
}
