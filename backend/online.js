import { createClient } from '@libsql/client/web';
import express from 'express';
import { createApp } from './app.js';
import { databaseImages } from './images.js';
import { qpayFromEnv } from './qpay.js';
import { createStore } from './store.js';

const rowsOf = ({ columns, rows }) => rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i]])));

// client: @libsql/client
export function openTurso(client) {
    const statement = ([sql, args = {}]) => ({ sql, args });
    return createStore({
        query: async (sql, args) => rowsOf(await client.execute(statement([sql, args]))),
        batch: async (statements) => (await client.batch(statements.map(statement), 'write')).map(rowsOf),
        close: () => client.close(),
    });
}

// Vercel дээр Turso холбоход TURSO_DATABASE_URL гэж нэмэгдэнэ. Холбохдоо угтвар өгсөн байж болно: FOOD_TURSO_DATABASE_URL.
function setting(env, name) {
    const key = env[name] ? name : Object.keys(env).find((other) => other.endsWith(`_${name}`) && env[other]);
    return key ? env[key].trim() : '';
}

// QPay төлбөр орсныг мэдэгдэх хаяг. Vercel-ийн өөрийн нэмдэг хаягийг ашиглана, хүсэлтийн Host-д итгэхгүй.
function callbackBase(env) {
    const host = env.VERCEL_ENV === 'production' ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_URL;
    return env.QPAY_CALLBACK_BASE || (host ? `https://${host}/api` : '');
}

const answer = (res, status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
};

// Vercel-ийн функц: /api/... хүсэлт бүгд энд ирнэ. Сан холбогдоогүй бол сайт үзүүлэх хувилбараараа ажиллана.
export function createHandler(env = process.env, { connect = createClient, ...options } = {}) {
    let app;
    return async (req, res) => {
        const url = setting(env, 'TURSO_DATABASE_URL');
        if (!url) return answer(res, 503, { code: 'no-database', message: "Мэдээллийн сан холбогдоогүй байна" });
        try {
            if (!app) {
                const db = openTurso(connect({ url, authToken: setting(env, 'TURSO_AUTH_TOKEN') || undefined }));
                await db.start();
                app = express().disable('x-powered-by').use('/api', createApp(db, {
                    images: databaseImages(db), sameSite: true, secureCookie: true, trustProxy: 1,
                    setupCode: (env.ADMIN_SETUP_CODE || '').trim(),
                    qpay: qpayFromEnv({ ...env, QPAY_CALLBACK_BASE: callbackBase(env) }), ...options
                }));
            }
        } catch (err) {
            console.error(err);
            return answer(res, 503, { message: "Мэдээллийн сантай холбогдсонгүй. Дараа дахин оролдоно уу" });
        }
        // Vercel-ийн нэмсэн туслахууд Express-ийнхийг дарахаас сэргийлнэ
        for (const name of ['body', 'cookies', 'query']) Reflect.deleteProperty(req, name);
        for (const name of ['status', 'send', 'json', 'redirect']) Reflect.deleteProperty(res, name);
        app(req, res);
    };
}
