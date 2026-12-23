import { createApp } from './app.js';
import { DB_FILE, openDatabase } from './db.js';

const {
    HOST = "127.0.0.1",
    PORT = 8081,
    CORS_ORIGIN,
    COOKIE_SECURE,
    TRUST_PROXY
} = process.env;

const corsOrigins = CORS_ORIGIN
    ? CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : undefined;

// Сайт HTTPS дээр гарвал COOKIE_SECURE=true болгоно
createApp(openDatabase(DB_FILE), {
    corsOrigins, secureCookie: COOKIE_SECURE === 'true', trustProxy: Number(TRUST_PROXY) || false
}).listen(PORT, HOST, () => {
    console.log(`Server: http://${HOST}:${PORT}`)
})
