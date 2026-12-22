import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { MENU } from './menu.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('test')]);
const dataUrl = (bytes, type = 'png') => `data:image/${type};base64,${bytes.toString('base64')}`;
const food = { name: 'Цуйван', price: '12000', type: '2-р хоол', description: 'Амттай', image: '' };

let dir, dbFile, uploadsDir, server, base, db;
// Тест бүр шинэ, жинхэнэ SQLite файл дээр ажиллана.
const app = (...args) => createApp(db, { uploadsDir })(...args);

const send = (method, url, body) => fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body)
});

before(async () => {
    server = createServer(app).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
    server.closeAllConnections();
    server.close();
});

beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'food-'));
    uploadsDir = path.join(dir, 'uploads');
    await mkdir(uploadsDir);
    dbFile = path.join(dir, 'data', 'food.db');
    db = openDatabase(dbFile);
});

afterEach(async () => {
    try { db.close(); } catch { /* тест өөрөө хаасан */ }
    await rm(dir, { recursive: true, force: true });
});

const list = async () => (await send('GET', '/')).json();

test('a new database is filled with the menu', async () => {
    const rows = await list();
    assert.equal(rows.length, MENU.length);
    assert.deepEqual(rows[0], {
        id: 1, productName: 'Будаатай шөл', price: 10, description: 'Сонгино, үхрийн мах, халуун ногоо',
        productType: '1-р хоол', productImage: 'menu/1.png'
    });
});

test('add, read, update and delete survive a restart', async () => {
    const { insertId } = await (await send('POST', '/food', food)).json();
    const read = async () => (await send('GET', `/read/${insertId}`)).json();
    const expected = { id: insertId, productName: 'Цуйван', price: 12000, description: 'Амттай', productType: '2-р хоол', productImage: '' };
    assert.deepEqual(await read(), [expected]);

    assert.equal((await send('PUT', `/update/${insertId}`, { ...food, name: "Бууз'); DROP TABLE food;--", type: '1-р хоол' })).status, 200);
    db.close();
    db = openDatabase(dbFile);
    assert.deepEqual(await read(), [{ ...expected, productName: "Бууз'); DROP TABLE food;--", productType: '1-р хоол' }]);

    assert.equal((await send('DELETE', `/delete/${insertId}`)).status, 200);
    assert.deepEqual(await read(), []);
    assert.equal((await list()).length, MENU.length);
});

test('a menu that was emptied is not filled again', async () => {
    for (const { id } of await list()) await send('DELETE', `/delete/${id}`);
    db.close();
    db = openDatabase(dbFile);
    assert.deepEqual(await list(), []);
});

test('invalid input gives 400 and never reaches the database', async () => {
    const bad = [
        { name: '  ' }, { name: 5 },
        { price: -1 }, { price: 'abc' }, { price: '' }, { price: null }, { price: 'Infinity' },
        { type: 'пицца' }, { description: undefined },
        { image: 5 }, { image: 'x'.repeat(256) },
        { image: dataUrl(PNG, 'gif') }, { image: dataUrl(PNG, 'jpeg') }, { image: 'data:text/html,hi' },
        { image: dataUrl(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)])) }
    ];
    for (const change of bad) {
        for (const [method, url] of [['POST', '/food'], ['PUT', '/update/1']]) {
            const res = await send(method, url, { ...food, ...change });
            assert.equal(res.status, 400, JSON.stringify(change).slice(0, 80));
            assert.match((await res.json()).message, /[а-яөү]/i);
        }
    }
    for (const id of ['0', '-1', '1.5', 'abc', '1e3']) {
        assert.equal((await send('GET', `/read/${id}`)).status, 400);
        assert.equal((await send('PUT', `/update/${id}`, food)).status, 400);
        assert.equal((await send('DELETE', `/delete/${id}`)).status, 400);
    }
    assert.equal((await list()).length, MENU.length);
    assert.equal((await list())[0].productName, MENU[0].name);
    assert.deepEqual(await readdir(uploadsDir), []);
});

test('malformed and oversized JSON give 400 and 413', async () => {
    const headers = { 'Content-Type': 'application/json' };
    assert.equal((await fetch(base + '/food', { method: 'POST', headers, body: '{' })).status, 400);
    assert.equal((await send('POST', '/food', { image: 'x'.repeat(9 * 1024 * 1024) })).status, 413);
});

test('data URL images are saved and served', async () => {
    const images = {
        png: PNG,
        jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
        webp: Buffer.from('RIFF0000WEBPVP8 ')
    };
    for (const [type, bytes] of Object.entries(images)) {
        const { insertId } = await (await send('POST', '/food', { ...food, image: dataUrl(bytes, type) })).json();
        const [{ productImage: url }] = await (await send('GET', `/read/${insertId}`)).json();
        assert.match(url, /^\/uploads\/[0-9a-f-]{36}\.(png|jpg|webp)$/);
        const res = await fetch(base + url);
        assert.equal(res.headers.get('content-type'), `image/${type}`);
        assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
        assert.deepEqual(Buffer.from(await res.arrayBuffer()), bytes);
    }
});

test('an image just under 5 MB fits the JSON limit', async () => {
    const image = dataUrl(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 - PNG.length)]));
    assert.equal((await send('POST', '/food', { ...food, image })).status, 200);
});

test('update and delete of a missing id give 404 and leave no file', async () => {
    assert.equal((await send('PUT', '/update/99', { ...food, image: dataUrl(PNG) })).status, 404);
    assert.equal((await send('DELETE', '/delete/99')).status, 404);
    assert.deepEqual(await readdir(uploadsDir), []);
});

test('database errors give a generic 500, are logged, and leave no file', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    db.close();
    const requests = [
        ['GET', '/'], ['GET', '/read/1'], ['DELETE', '/delete/1'],
        ['POST', '/food', { ...food, image: dataUrl(PNG) }],
        ['PUT', '/update/1', { ...food, image: dataUrl(PNG) }]
    ];
    for (const request of requests) {
        const res = await send(...request);
        assert.equal(res.status, 500);
        assert.deepEqual(await res.json(), { message: 'Серверийн алдаа гарлаа' });
    }
    assert.equal(log.mock.callCount(), requests.length);
    assert.deepEqual(await readdir(uploadsDir), []);
});

test('CORS preflight allows PUT from known origins only', async () => {
    const preflight = (origin) => fetch(base + '/update/1', {
        method: 'OPTIONS',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'PUT' }
    });
    const ok = await preflight('http://localhost:3000');
    assert.equal(ok.status, 204);
    assert.equal(ok.headers.get('access-control-allow-origin'), 'http://localhost:3000');
    assert.equal(ok.headers.get('access-control-allow-credentials'), 'true');
    assert.deepEqual(ok.headers.get('access-control-allow-methods').split(','), ['GET', 'POST', 'PUT', 'DELETE']);
    const other = await preflight('http://evil.example');
    assert.equal(other.headers.get('access-control-allow-origin'), null);
});
