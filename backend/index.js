import { networkInterfaces } from 'node:os';
import { createApp } from './app.js';
import { DB_FILE, openDatabase } from './db.js';
import { qpayFromEnv } from './qpay.js';

// npm run start:lan: ижил Wi-Fi дахь утас, өөр компьютерээс нээгдэнэ
const lan = process.argv.includes('--lan');

const {
    HOST = lan ? "0.0.0.0" : "127.0.0.1",
    PORT = 8081,
    CORS_ORIGIN,
    COOKIE_SECURE,
    TRUST_PROXY
} = process.env;

const corsOrigins = CORS_ORIGIN
    ? CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : undefined;

const db = openDatabase(DB_FILE);
await db.start();

// Сайт HTTPS дээр гарвал COOKIE_SECURE=true болгоно
createApp(db, {
    corsOrigins, secureCookie: COOKIE_SECURE === 'true', trustProxy: Number(TRUST_PROXY) || false, lan, qpay: qpayFromEnv(process.env)
}).listen(PORT, HOST, () => {
    console.log(`Server: http://${HOST}:${PORT}`)
    if (!lan) return;
    const addresses = Object.values(networkInterfaces()).flat().filter(({ family, internal }) => family === 'IPv4' && !internal);
    for (const { address } of addresses) console.log(`Утаснаасаа нээх: http://${address}:19006`);
})
