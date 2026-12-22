import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDatabase } from './db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const {
    DB_FILE = path.join(here, 'data', 'food.db'),
    HOST = "127.0.0.1",
    PORT = 8081,
    CORS_ORIGIN
} = process.env;

const corsOrigins = CORS_ORIGIN
    ? CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : undefined;

createApp(openDatabase(DB_FILE), { corsOrigins }).listen(PORT, HOST, () => {
    console.log(`Server: http://${HOST}:${PORT}`)
})
