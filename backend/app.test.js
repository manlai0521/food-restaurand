import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createClient as connectFile } from '@libsql/client';
import { createClient as connectWeb } from '@libsql/client/web';
import { request as httpRequest } from 'node:http';
import { createApp } from './app.js';
import { hashPassword, hashToken } from './auth.js';
import { openDatabase } from './db.js';
import { MENU } from './menu.js';
import { createHandler, openTurso } from './online.js';
import { createQpay, qpayFromEnv } from './qpay.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('test')]);
const dataUrl = (bytes, type = 'png') => `data:image/${type};base64,${bytes.toString('base64')}`;
const food = { name: 'Цуйван', price: '12000', type: '2-р хоол', description: 'Амттай', image: '' };

let dir, dbFile, uploadsDir, server, base, db, handler, adminHash, admin;
// Тест бүр шинэ, жинхэнэ SQLite файл дээр ажиллана.
const app = (...args) => handler(...args);
// TEST_DB=libsql: онлайнд ашигладаг клиентээр, TEST_DB=http://…: жинхэнэ libSQL серверээр ижил тестүүдийг ажиллуулна
const TEST_DB = process.env.TEST_DB;
const remote = TEST_DB?.startsWith('http');
const connect = () => (remote ? connectWeb({ url: TEST_DB }) : connectFile({ url: `file:${dbFile}` }));
async function raw(sql) {
    if (!TEST_DB) {
        const old = new DatabaseSync(dbFile);
        old.exec(sql);
        old.close();
        return;
    }
    const client = connect();
    await client.executeMultiple(sql);
    client.close();
}
const reopen = async () => {
    db = TEST_DB ? openTurso(connect()) : openDatabase(dbFile);
    handler = createApp(db, { uploadsDir });
    await db.start();
};
const PASSWORD = randomBytes(12).toString('hex') + 'aA1';

const request = (cookie) => (method, url, body) => fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    body: body && JSON.stringify(body)
});
const guest = request();
const send = (...args) => request(admin)(...args); // админаар нэвтэрсэн

async function login(email, password = PASSWORD) {
    const res = await guest('POST', '/login', { email, password });
    assert.equal(res.status, 200);
    return res.headers.get('set-cookie').split(';')[0];
}
async function visitor(email = 'visitor@example.com') {
    assert.equal((await guest('POST', '/signup', { name: 'Зочин', email, password: PASSWORD })).status, 201);
    return login(email);
}

before(async () => {
    adminHash = await hashPassword(PASSWORD);
    server = createServer(app).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    // Диск 5 секундээс удаан гацвал сервер сул холболтыг яг дахин ашиглах агшинд хааж, fetch тасардаг байсан
    server.keepAliveTimeout = 0;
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
    await mkdir(path.dirname(dbFile));
    if (remote) for (const table of ['qpay_invoices', 'order_items', 'orders', 'sessions', 'users', 'food', 'feedback', 'attempts', 'used_codes', 'images']) await raw(`DROP TABLE IF EXISTS ${table}`);
    await reopen();
    await db.saveAdmin({ name: 'Админ', email: 'admin@example.com', passwordHash: adminHash });
    admin = await login('admin@example.com');
});

afterEach(async () => {
    try { db.close(); } catch { /* тест өөрөө хаасан */ }
    await rm(dir, { recursive: true, force: true }).catch((err) => {
        // Windows дээр @libsql/client-ийн файл процесс дуустал түгжээтэй үлддэг. Энэ нь түр хавтас л, онлайнд файл огт ашиглахгүй.
        if (process.platform !== 'win32' || err.code !== 'EBUSY') throw err;
    });
});

const list = async () => (await send('GET', '/')).json();

test('a new database is filled with the menu', async () => {
    const rows = await list();
    assert.equal(rows.length, MENU.length);
    assert.deepEqual(rows[0], {
        id: 1, productName: 'Будаатай шөл', price: 10000, description: 'Сонгино, үхрийн мах, халуун ногоо',
        productType: '1-р хоол', productImage: 'menu/1.png', available: 1
    });
});

test('add, read, update and delete survive a restart', async () => {
    const { insertId } = await (await send('POST', '/food', food)).json();
    const read = async () => (await send('GET', `/read/${insertId}`)).json();
    const expected = { id: insertId, productName: 'Цуйван', price: 12000, description: 'Амттай', productType: '2-р хоол', productImage: '', available: 1 };
    assert.deepEqual(await read(), [expected]);

    assert.equal((await send('PUT', `/update/${insertId}`, { ...food, name: "Бууз'); DROP TABLE food;--", type: '1-р хоол' })).status, 200);
    db.close();
    await reopen();
    assert.deepEqual(await read(), [{ ...expected, productName: "Бууз'); DROP TABLE food;--", productType: '1-р хоол' }]);

    assert.equal((await send('DELETE', `/delete/${insertId}`)).status, 200);
    assert.deepEqual(await read(), []);
    assert.equal((await list()).length, MENU.length);
});

test('a menu that was emptied is not filled again', async () => {
    for (const { id } of await list()) await send('DELETE', `/delete/${id}`);
    db.close();
    await reopen();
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
    const headers = { 'Content-Type': 'application/json', Cookie: admin };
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

test('only an admin can add, change or delete food', async () => {
    const before = await list();
    const writes = [
        ['POST', '/food', { ...food, image: dataUrl(PNG) }],
        ['PUT', '/update/1', { ...food, image: dataUrl(PNG) }],
        ['DELETE', '/delete/1']
    ];
    const cases = [
        [guest, 401],
        [request('food_session=wrong'), 401],
        [request('food_session=j:{"role":"admin"}'), 401],
        [request(await visitor()), 403]
    ];
    for (const [client, status] of cases) {
        for (const write of writes) {
            const res = await client(...write);
            assert.equal(res.status, status, write.join(' ').slice(0, 30));
            assert.match((await res.json()).message, /админ/i);
        }
        assert.equal((await client('GET', '/')).status, 200);
        assert.equal((await client('GET', '/read/1')).status, 200);
    }
    assert.deepEqual(await list(), before);
    assert.deepEqual(await readdir(uploadsDir), []);
    for (const write of writes) assert.equal((await send(...write)).status, 200);
});

test('signup never gives admin rights and never stores the password', async () => {
    const body = { name: 'Бат', email: ' Bat@Example.com ', password: PASSWORD, role: 'admin' };
    assert.equal((await guest('POST', '/signup', body)).status, 201);
    const user = await db.findUser('bat@example.com');
    assert.equal(user.role, 'visitor');
    assert.ok(!JSON.stringify(user).includes(PASSWORD));

    assert.equal((await guest('POST', '/signup', body)).status, 409);
    // Админы имэйлээр бүртгүүлж нууц үгийг нь солих боломжгүй
    assert.equal((await guest('POST', '/signup', { ...body, email: 'admin@example.com' })).status, 409);
    assert.equal((await db.findUser('admin@example.com')).passwordHash, adminHash);

    for (const bad of [{ name: ' ' }, { email: 'x' }, { password: 'short1A' }, { password: 'alllowercase1' }, { password: 5 }]) {
        assert.equal((await guest('POST', '/signup', { ...body, email: 'new@example.com', ...bad })).status, 400);
    }
});

test('login, session and logout', async () => {
    const res = await guest('POST', '/login', { email: 'ADMIN@example.com', password: PASSWORD });
    const cookie = res.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.deepEqual(await res.json(), { valid: true, name: 'Админ', email: 'admin@example.com', role: 'admin' });
    const client = request(cookie.split(';')[0]);
    assert.equal((await (await client('GET', '/session')).json()).role, 'admin');
    assert.deepEqual(await (await guest('GET', '/session')).json(), { valid: false });

    assert.equal((await client('POST', '/logout')).status, 200);
    assert.deepEqual(await (await client('GET', '/session')).json(), { valid: false });
    assert.equal((await client('DELETE', '/delete/1')).status, 401);
    assert.equal((await send('GET', '/session')).status, 200); // өөр төхөөрөмж дээрх нэвтрэлт хэвээр
});

test('wrong password and unknown email look the same, and guessing is limited', async () => {
    const attempt = async (email, password = 'Wrong1234') => {
        const res = await guest('POST', '/login', { email, password });
        return [res.status, (await res.json()).message];
    };
    assert.deepEqual(await attempt('admin@example.com'), await attempt('nobody@example.com'));
    const results = await Promise.all(Array.from({ length: 12 }, () => attempt('admin@example.com')));
    assert.deepEqual(new Set(results.map(([status]) => status)), new Set([401, 429]));
    assert.equal((await attempt('admin@example.com', PASSWORD))[0], 429);
    assert.equal((await send('GET', '/session')).status, 200);
});

test('expired sessions and a changed admin password sign people out', async () => {
    const user = await db.findUser('admin@example.com');
    await db.addSession(hashToken('old'), user.id, Date.now() - 1);
    assert.equal((await request('food_session=old')('DELETE', '/delete/1')).status, 401);

    await db.saveAdmin({ name: 'x', email: 'admin@example.com', passwordHash: await hashPassword('Other1234') });
    assert.equal((await send('DELETE', '/delete/1')).status, 401);
    assert.equal((await guest('POST', '/login', { email: 'admin@example.com', password: PASSWORD })).status, 401);
    await login('admin@example.com', 'Other1234');
});

test('writes from an unknown website are refused even with an admin cookie', async () => {
    const res = await fetch(base + '/delete/1', { method: 'DELETE', headers: { Cookie: admin, Origin: 'http://evil.example' } });
    assert.equal(res.status, 403);
    assert.equal((await list()).length, MENU.length);
});

const order = (change) => ({
    key: randomBytes(16).toString('hex'), name: 'Бат', phone: '9911 2233', note: 'Сонгиногүй', table: ' 2 ', payment: 'qpay',
    items: [{ id: 1, count: 2 }, { id: 2, count: 1 }], total: 40000, ...change
});

test('an order reaches the admin with the prices of the menu', async () => {
    const res = await guest('POST', '/orders', order());
    assert.equal(res.status, 201);
    const { id, total } = await res.json();
    assert.equal(total, 40000);
    await send('DELETE', '/delete/1'); // цэснээс хассан ч захиалгад нэр, үнэ үлдэнэ
    db.close();
    await reopen();
    const [{ createdAt, ...saved }] = await (await send('GET', '/orders')).json();
    assert.ok(Math.abs(Date.now() - createdAt) < 60000);
    assert.deepEqual(saved, {
        id, customerName: 'Бат', phone: '9911 2233', note: 'Сонгиногүй', tableName: '2', payment: 'qpay', total: 40000, status: 'new', accepted: 0, paid: 0, testPaid: 0,
        items: [{ name: 'Будаатай шөл', price: 10000, count: 2 }, { name: 'Банштай шөл', price: 20000, count: 1 }]
    });
});

test('sending the same order twice saves it once', async () => {
    const body = order();
    const ids = await Promise.all([1, 2].map(async () => (await (await guest('POST', '/orders', body)).json()).id));
    assert.equal(ids[0], ids[1]);
    assert.equal((await (await send('GET', '/orders')).json()).length, 1);
});

test('a wrong total, a missing dish or bad fields save nothing', async () => {
    assert.equal((await guest('POST', '/orders', order({ total: 1 }))).status, 409);
    assert.equal((await guest('POST', '/orders', order({ items: [{ id: 1, count: 4 }, { id: 999, count: 1 }] }))).status, 409);
    const bad = [
        { key: 'x' }, { key: undefined }, { name: ' ' }, { name: 'x'.repeat(101) }, { phone: 'abc' }, { phone: '12' },
        { note: 'x'.repeat(501) }, { note: 5 }, { payment: 'cheque' }, { table: 5 }, { table: 'x'.repeat(21) }, { items: [] }, { items: 'x' }, { items: [null] },
        { items: [{ id: 1, count: 0 }] }, { items: [{ id: 1, count: 1.5 }] }, { items: [{ id: 1, count: 100 }] },
        { items: [{ id: 1, count: 1 }, { id: 1, count: 1 }] }, { items: [{ id: '1', count: 1 }] }, { total: '40000' }
    ];
    for (const change of bad) {
        assert.equal((await guest('POST', '/orders', order(change))).status, 400, JSON.stringify(change).slice(0, 80));
    }
    assert.deepEqual(await (await send('GET', '/orders')).json(), []);
});

test('only an admin sees orders and numbers, and can change a status', async () => {
    const { id } = await (await guest('POST', '/orders', order())).json();
    for (const [client, status] of [[guest, 401], [request(await visitor()), 403]]) {
        assert.equal((await client('GET', '/orders')).status, status);
        assert.equal((await client('GET', '/stats')).status, status);
        assert.equal((await client('GET', '/orders/waiting')).status, status);
        assert.equal((await client('PUT', '/available/1', { available: false })).status, status);
        assert.equal((await client('PUT', `/orders/${id}`, { status: 'done' })).status, status);
    }
    assert.equal((await send('PUT', `/orders/${id}`, { status: 'eaten' })).status, 400);
    assert.equal((await send('PUT', '/orders/99', { status: 'done' })).status, 404);
    assert.equal((await send('PUT', `/orders/${id}`, { status: 'done' })).status, 200);
    assert.equal((await (await send('GET', '/orders')).json())[0].status, 'done');
});

test('numbers leave out cancelled orders', async () => {
    const stats = async () => {
        const { days, today: { start, ...today }, ...rest } = await (await send('GET', '/stats')).json();
        assert.equal(days.length, 7);
        assert.deepEqual(days[6], { start, ...today });
        return { ...rest, today };
    };
    assert.deepEqual(await stats(), { all: { orders: 0, revenue: 0 }, today: { orders: 0, revenue: 0 }, top: [] });
    await guest('POST', '/orders', order());
    const { id } = await (await guest('POST', '/orders', order({ items: [{ id: 3, count: 9 }], total: 180000 }))).json();
    await send('PUT', `/orders/${id}`, { status: 'cancelled' });
    assert.deepEqual(await stats(), {
        all: { orders: 1, revenue: 40000 }, today: { orders: 1, revenue: 40000 },
        top: [{ name: 'Будаатай шөл', count: 2, revenue: 20000 }, { name: 'Банштай шөл', count: 1, revenue: 20000 }]
    });
});

test('one address cannot flood the kitchen with orders', async () => {
    const statuses = [];
    for (let i = 0; i < 31; i++) statuses.push((await guest('POST', '/orders', order())).status);
    assert.deepEqual([statuses[29], statuses[30]], [201, 429]);
});

test('a sold out dish stays on the menu but cannot be ordered', async () => {
    assert.equal((await send('PUT', '/available/1', { available: 'no' })).status, 400);
    assert.equal((await send('PUT', '/available/99', { available: false })).status, 404);
    assert.equal((await send('PUT', '/available/1', { available: false })).status, 200);
    assert.equal((await guest('POST', '/orders', order())).status, 409);
    await send('PUT', '/update/1', { ...food, price: 10000 }); // засахад төлөв хэвээр
    assert.equal((await list())[0].available, 0);
    await send('PUT', '/available/1', { available: true });
    assert.equal((await guest('POST', '/orders', order())).status, 201);
});

test('waiting orders are counted', async () => {
    const waiting = async () => (await send('GET', '/orders/waiting')).json();
    assert.deepEqual(await waiting(), { count: 0, latest: 0, feedback: 0 });
    const { id } = await (await guest('POST', '/orders', order())).json();
    assert.deepEqual(await waiting(), { count: 1, latest: id, feedback: 0 });
    await send('PUT', `/orders/${id}`, { status: 'done' });
    assert.equal((await waiting()).count, 0);
});

test('each day gets its own total', async () => {
    const place = async (at, key) => {
        t.now = at;
        await db.createOrder({ key: key.repeat(16), name: 'Бат', phone: '99112233', note: '', tableName: '', payment: 'qpay', items: [{ id: 1, count: 1 }] }, () => {});
    };
    const realNow = Date.now;
    const t = { now: 0 };
    const now = new Date();
    const day = (ago, hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, hour).getTime();
    Date.now = () => t.now;
    try { await place(day(7, 23), 'a'); await place(day(6, 0), 'b'); await place(day(1, 23), 'c'); await place(day(0, 0), 'd'); } finally { Date.now = realNow; }
    const { days, all } = await (await send('GET', '/stats')).json();
    assert.deepEqual(days.map(({ orders }) => orders), [1, 0, 0, 0, 0, 1, 1]);
    assert.equal(all.orders, 4);
});

test('a database made before sold out dishes keeps its food', async () => {
    db.close();
    await raw('ALTER TABLE food DROP COLUMN available');
    await reopen();
    const rows = await list();
    assert.equal(rows.length, MENU.length);
    assert.ok(rows.every(({ available }) => available === 1));
});

test('a visitor follows an order with its key and sees no personal details', async () => {
    const body = order();
    const { id } = await (await guest('POST', '/orders', body)).json();
    await send('PUT', `/orders/${id}`, { status: 'done' });
    const { createdAt, ...seen } = await (await guest('GET', `/orders/track/${body.key}`)).json();
    assert.deepEqual(seen, {
        id, total: 40000, tableName: '2', payment: 'qpay', status: 'done', accepted: 0, paid: 0, testPaid: 0,
        items: [{ name: 'Будаатай шөл', price: 10000, count: 2 }, { name: 'Банштай шөл', price: 20000, count: 1 }]
    });
    assert.equal((await guest('GET', `/orders/track/${'0'.repeat(32)}`)).status, 404);
    assert.equal((await guest('GET', `/orders/track/${id}`)).status, 404);
});

test('accepting and paying are marked separately from the status', async () => {
    const { id } = await (await guest('POST', '/orders', order())).json();
    const now = async () => { const [{ status, accepted, paid }] = await (await send('GET', '/orders')).json(); return [status, accepted, paid]; };
    for (const bad of [{}, { paid: 1 }, { accepted: 'yes' }, { status: 'eaten', paid: true }]) {
        assert.equal((await send('PUT', `/orders/${id}`, bad)).status, 400);
    }
    assert.deepEqual(await now(), ['new', 0, 0]);
    await send('PUT', `/orders/${id}`, { accepted: true });
    assert.deepEqual(await now(), ['new', 1, 0]);
    assert.equal((await (await send('GET', '/orders/waiting')).json()).count, 0);
    await send('PUT', `/orders/${id}`, { paid: true });
    await send('PUT', `/orders/${id}`, { status: 'done' });
    assert.deepEqual(await now(), ['done', 1, 1]);
    await send('PUT', `/orders/${id}`, { paid: false });
    assert.deepEqual(await now(), ['done', 1, 0]);
});

const note = { name: 'Бат', email: 'bat@example.com', subject: 'Амттай', message: 'Цуйван их гоё байлаа' };

test('feedback reaches only the admin', async () => {
    for (const bad of [{ name: ' ' }, { email: 'x' }, { subject: 5 }, { message: '' }, { message: 'x'.repeat(5001) }]) {
        assert.equal((await guest('POST', '/feedback', { ...note, ...bad })).status, 400);
    }
    assert.equal((await guest('POST', '/feedback', note)).status, 201);
    for (const [client, status] of [[guest, 401], [request(await visitor()), 403]]) {
        assert.equal((await client('GET', '/feedback')).status, status);
        assert.equal((await client('PUT', '/feedback/1', { seen: true })).status, status);
    }
    const [{ createdAt, ...saved }] = await (await send('GET', '/feedback')).json();
    assert.deepEqual(saved, { id: 1, ...note, seen: 0 });
    assert.equal((await (await send('GET', '/orders/waiting')).json()).feedback, 1);
    assert.equal((await send('PUT', '/feedback/1', { seen: true })).status, 200);
    assert.equal((await send('PUT', '/feedback/9', { seen: true })).status, 404);
    assert.equal((await (await send('GET', '/orders/waiting')).json()).feedback, 0);
});

test('one address cannot flood the feedback', async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await guest('POST', '/feedback', note)).status);
    assert.deepEqual([statuses[9], statuses[10]], [201, 429]);
});

test('orders made before accepting and paying existed are kept', async () => {
    await guest('POST', '/orders', order());
    db.close();
    await raw('ALTER TABLE orders DROP COLUMN accepted; ALTER TABLE orders DROP COLUMN paid; ALTER TABLE orders DROP COLUMN tableName; DROP TABLE feedback;');
    await reopen();
    const [{ accepted, paid, total, tableName }] = await (await send('GET', '/orders')).json();
    assert.deepEqual([accepted, paid, total, tableName], [0, 0, 40000, null]);
});

test('a pickup order can be paid in cash', async () => {
    assert.equal((await guest('POST', '/orders', order({ table: undefined, payment: 'cash' }))).status, 201);
    const [{ tableName, payment }] = await (await send('GET', '/orders')).json();
    assert.deepEqual([tableName, payment], ['', 'cash']);
});

test('the site opens from a phone on the same Wi-Fi only when that is switched on', async () => {
    // fetch нь Host-ыг солиулдаггүй тул node:http ашиглана
    const ask = (app, host, origin) => new Promise((resolve, reject) => {
        const server = app.listen(0, '127.0.0.1', () => {
            httpRequest({ port: server.address().port, host: '127.0.0.1', method: 'POST', path: '/logout', headers: { Host: host, Origin: origin } }, (res) => {
                res.resume();
                server.close();
                resolve([res.statusCode, res.headers['access-control-allow-origin']]);
            }).on('error', reject).end();
        });
    });
    const lan = createApp(db, { uploadsDir, lan: true });
    const phone = 'http://192.168.1.5:19006';
    assert.deepEqual(await ask(lan, '192.168.1.5:8081', phone), [200, phone]);
    assert.deepEqual(await ask(lan, 'localhost:8081', 'http://localhost:19006'), [200, 'http://localhost:19006']);
    for (const [host, origin] of [
        ['192.168.1.5:8081', 'http://192.168.1.6:19006'], ['192.168.1.5:8081', 'http://192.168.1.5:9999'],
        ['evil.example:8081', 'http://evil.example:19006'], ['8.8.8.8:8081', 'http://8.8.8.8:19006'], ['192.168.1.5:8081', 'null']
    ]) assert.deepEqual(await ask(lan, host, origin), [403, undefined], origin);
    assert.deepEqual(await ask(createApp(db, { uploadsDir }), '192.168.1.5:8081', phone), [403, undefined]);
});

test('days follow the clock of the admin, not of the server', async () => {
    const starts = async (offset) => (await (await send('GET', `/stats?offset=${offset}`)).json()).days.map(({ start }) => start);
    const ulaanbaatar = await starts(-480);
    assert.deepEqual(new Set(ulaanbaatar.map((start) => new Date(start + 480 * 60000).toISOString().slice(11))), new Set(['00:00:00.000Z']));
    assert.ok(Date.now() - ulaanbaatar[6] >= 0 && Date.now() - ulaanbaatar[6] < 86400000);
    assert.equal((await send('GET', '/stats?offset=x')).status, 400);
});

test('limits are kept when the server restarts, and addresses are not stored readable', async () => {
    const wrong = () => guest('POST', '/login', { email: 'admin@example.com', password: 'Wrong1234' });
    for (let i = 0; i < 10; i++) assert.equal((await wrong()).status, 401);
    db.close();
    await reopen();
    assert.equal((await wrong()).status, 429);
    assert.equal(await db.attempt('window', 1, -1), true);
    assert.equal(await db.attempt('window', 1, 60000), true); // хугацаа нь дууссан бол шинээр тоолно
    assert.equal(await db.attempt('window', 1, 60000), false);
});

test('two servers starting together write the menu once', async () => {
    db.close();
    await raw('DROP TABLE food');
    const open = () => (TEST_DB ? openTurso(connect()) : openDatabase(dbFile));
    const two = [open(), open()];
    await Promise.all(two.map((store) => store.start()));
    assert.equal((await two[0].list()).length, MENU.length);
    two.forEach((store) => store.close());
    await reopen();
});

// Онлайн функц: /api/... , нэг хаяг, зураг санд, эхний админ кодоор
const CODE = 'test-code-' + randomBytes(8).toString('hex');
const TURSO = { TURSO_DATABASE_URL: remote ? TEST_DB : 'libsql://test.invalid', TURSO_AUTH_TOKEN: '' };
async function online(env = {}, wrap = (client) => client) {
    const clients = [];
    const connectOnce = (...args) => {
        clients.push(remote ? connectWeb(...args) : connect());
        return wrap(clients.at(-1));
    };
    const site = createServer(createHandler({ ...TURSO, ADMIN_SETUP_CODE: CODE, ...env }, { connect: connectOnce })).listen(0, '127.0.0.1');
    await new Promise((resolve) => site.once('listening', resolve));
    site.keepAliveTimeout = 0;
    const host = `127.0.0.1:${site.address().port}`;
    const ask = (method, url, body, { cookie, origin = `https://${host}`, ip = '203.0.113.1' } = {}) => fetch(`http://${host}/api${url}`, {
        method, body: body && JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', Origin: origin, 'X-Forwarded-For': ip, ...(cookie && { Cookie: cookie }) }
    });
    return { ask, stop: () => { site.closeAllConnections(); site.close(); clients.forEach((client) => client.close()); } };
}

test('online: without a database the site is told so', async () => {
    const { ask, stop } = await online({ TURSO_DATABASE_URL: '' });
    const res = await ask('GET', '/session');
    assert.deepEqual([res.status, (await res.json()).code], [503, 'no-database']);
    stop();
});

test('online: only the owner of the code makes the first admin, once', async () => {
    const owner = { code: CODE, name: 'Эзэн', email: 'Owner@example.com', password: PASSWORD };
    const none = await online({ ADMIN_SETUP_CODE: 'short' });
    assert.equal((await none.ask('POST', '/setup', { ...owner, code: 'short' })).status, 403);
    none.stop();
    const { ask, stop } = await online();
    assert.equal((await ask('POST', '/setup', { ...owner, code: 'wrong' })).status, 403);
    assert.equal((await ask('POST', '/setup', { ...owner, password: 'weak' })).status, 400);
    const results = await Promise.all([1, 2].map(() => ask('POST', '/setup', owner)));
    assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
    assert.equal((await ask('POST', '/setup', { ...owner, email: 'other@example.com' })).status, 409);

    const res = await ask('POST', '/login', { email: 'owner@example.com', password: PASSWORD });
    const cookie = res.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.equal((await ask('GET', '/orders', undefined, { cookie: cookie.split(';')[0] })).status, 200);
    assert.equal((await ask('GET', '/orders')).status, 401);
    const guesses = await Promise.all(Array.from({ length: 12 }, () => ask('POST', '/setup', { ...owner, code: 'guess' }, { ip: '203.0.113.9' })));
    assert.deepEqual(new Set(guesses.map(({ status }) => status)), new Set([403, 429]));
    stop();
});

test('online: only the site itself may write, and pictures live in the database', async () => {
    const { ask, stop } = await online();
    await db.saveAdmin({ name: 'Админ', email: 'admin@example.com', passwordHash: adminHash });
    const cookie = (await ask('POST', '/login', { email: 'admin@example.com', password: PASSWORD })).headers.get('set-cookie').split(';')[0];
    assert.equal((await ask('POST', '/food', food, { cookie, origin: 'https://evil.example' })).status, 403);
    assert.equal((await ask('POST', '/food', food, { cookie, origin: 'null' })).status, 403);
    const { insertId } = await (await ask('POST', '/food', { ...food, image: dataUrl(PNG) }, { cookie })).json();
    const [{ productImage }] = await (await ask('GET', `/read/${insertId}`)).json();
    const picture = await ask('GET', productImage);
    assert.deepEqual(Buffer.from(await picture.arrayBuffer()), PNG);
    assert.equal(picture.headers.get('content-type'), 'image/png');
    assert.match(picture.headers.get('cache-control'), /immutable/);
    assert.deepEqual(await readdir(uploadsDir), []);
    const big = Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]);
    assert.equal((await ask('POST', '/food', { ...food, image: dataUrl(big) }, { cookie })).status, 400);
    assert.equal((await ask('GET', '/uploads/none.png')).status, 404);
    assert.equal((await ask('GET', '/session')).headers.get('cache-control'), 'no-store');

    // Солигдсон зураг нэг цагийн дараа цэвэрлэгдэнэ
    await ask('PUT', `/update/${insertId}`, food, { cookie });
    assert.equal((await ask('GET', productImage)).status, 200);
    await raw('UPDATE images SET createdAt = 0');
    await ask('PUT', `/update/${insertId}`, food, { cookie });
    assert.equal((await ask('GET', productImage)).status, 404);
    stop();
});

test('a phone number needs at least eight digits', async () => {
    const order = { key: 'p'.repeat(32), name: 'Бат', note: '', table: '', payment: 'cash', items: [{ id: 1, count: 1 }], total: MENU[0].price };
    for (const phone of ['--------', '- - - - - -', '+976 99 11', '9911 22-3 ', ' ', '9'.repeat(21), '9911223a', 99112233]) {
        assert.equal((await guest('POST', '/orders', { ...order, phone })).status, 400, String(phone));
    }
    assert.equal((await guest('POST', '/orders', { ...order, phone: ' +976 9911-2233 ' })).status, 201);
});

test('the same order sent many times at once is still one order', async () => {
    const order = { key: 'q'.repeat(32), name: 'Бат', phone: '99112233', payment: 'cash', items: [{ id: 1, count: 2 }, { id: 2, count: 1 }], total: MENU[0].price * 2 + MENU[1].price };
    const answers = await Promise.all(Array.from({ length: 8 }, async () => {
        const res = await guest('POST', '/orders', order);
        return [res.status, (await res.json()).id];
    }));
    assert.equal(new Set(answers.map(String)).size, 1);
    const orders = await (await send('GET', '/orders')).json();
    assert.equal(orders.length, 1);
    assert.deepEqual(orders[0].items.map(({ count }) => count), [2, 1]);
});

test('an order keeps its prices when the dish is changed or deleted later', async () => {
    const order = { key: 'r'.repeat(32), name: 'Бат', phone: '99112233', payment: 'cash', items: [{ id: 1, count: 2 }], total: MENU[0].price * 2 };
    assert.equal((await guest('POST', '/orders', order)).status, 201);
    assert.equal((await send('PUT', '/update/1', { ...food, price: 1 })).status, 200);
    assert.equal((await send('DELETE', '/delete/1')).status, 200);
    const [saved] = await (await send('GET', '/orders')).json();
    assert.deepEqual([saved.total, saved.items], [order.total, [{ name: MENU[0].name, price: MENU[0].price, count: 2 }]]);
    // Хариу нь замдаа алдагдсан захиалгыг дахин илгээхэд цэс өөрчлөгдсөн ч анхныхыг нь буцаана
    assert.equal((await (await guest('POST', '/orders', order)).json()).id, saved.id);
});

// Унтарч, сэргэдэг сан
const stopping = (state) => (client) => {
    const run = (name) => async (...args) => {
        if (state.stopped) throw new Error('SECRET libsql://food.example refused');
        return client[name](...args);
    };
    return { execute: run('execute'), batch: run('batch'), close: () => client.close() };
};

test('online: a database that cannot be reached is not mistaken for a missing one, and recovers', async (t) => {
    const errors = t.mock.method(console, 'error', () => {});
    const state = { stopped: true };
    const { ask, stop } = await online({}, stopping(state));
    for (const url of ['/', '/session', '/orders']) {
        const res = await ask('GET', url);
        const text = await res.text();
        assert.equal(res.status, 503);
        assert.equal(JSON.parse(text).code, undefined); // 'no-database' бол сайт үзүүлэх хувилбар гэж андуурна
        assert.doesNotMatch(text, /SECRET|libsql/);
        assert.equal(res.headers.get('cache-control'), 'no-store');
    }
    assert.equal(errors.mock.callCount(), 3);
    state.stopped = false; // дахин Deploy хийхгүйгээр сэргэнэ
    const menu = await ask('GET', '/');
    assert.equal(menu.status, 200);
    assert.ok((await menu.json()).length > 0);
    stop();
});

test('online: when the database stops in the middle nothing leaks and nothing is half saved', async (t) => {
    t.mock.method(console, 'error', () => {});
    const state = { stopped: false };
    const { ask, stop } = await online({}, stopping(state));
    const [first] = await (await ask('GET', '/')).json();
    const order = { key: 's'.repeat(32), name: 'Бат', phone: '99112233', payment: 'cash', items: [{ id: first.id, count: 1 }], total: first.price };
    const owner = { code: CODE, name: 'Эзэн', email: 'owner@example.com', password: PASSWORD };
    state.stopped = true;
    for (const [method, url, body] of [['GET', '/'], ['GET', '/session'], ['GET', '/uploads/a.png'], ['POST', '/orders', order], ['POST', '/setup', owner], ['POST', '/login', owner]]) {
        const res = await ask(method, url, body, { cookie: 'food_session=x' });
        assert.equal(res.status, 500, url);
        assert.doesNotMatch(await res.text(), /SECRET|libsql/);
    }
    state.stopped = false;
    assert.equal((await ask('POST', '/setup', owner)).status, 201); // амжилтгүй оролдлого кодыг дуусгаагүй
    assert.equal((await ask('POST', '/orders', order)).status, 201);
    const cookie = (await ask('POST', '/login', owner)).headers.get('set-cookie').split(';')[0];
    assert.equal((await (await ask('GET', '/orders', undefined, { cookie })).json()).length, 1);
    stop();
});

test('online: without a set-up code nobody becomes admin, and guessing stops after ten tries', async () => {
    const owner = { name: 'Эзэн', email: 'owner@example.com', password: PASSWORD };
    for (const ADMIN_SETUP_CODE of [undefined, '', `short${' '.repeat(20)}`]) {
        const { ask, stop } = await online({ ADMIN_SETUP_CODE });
        assert.equal((await ask('POST', '/setup', { ...owner, code: ADMIN_SETUP_CODE || 'undefined' })).status, 403);
        stop();
    }
    const { ask, stop } = await online();
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await ask('POST', '/setup', { ...owner, code: `wrong-code-${i}` })).status);
    assert.deepEqual(statuses, [...Array(10).fill(403), 429]);
    // Нэг хаягийн буруу оролдлого эзнийг өөр хаягаас хаахгүй
    assert.equal((await ask('POST', '/setup', { ...owner, code: ` ${CODE} ` }, { ip: '203.0.113.2' })).status, 201);
    stop();
});

test('online: odd picture names give no picture and no server error, and guests add none', async () => {
    const { ask, stop } = await online();
    for (const name of ['', 'none.png', '..%2f..%2fapp.js', "a'%20OR%20'1'='1", '%E0%A4%A']) {
        const { status } = await ask('GET', `/uploads/${name}`);
        assert.ok([400, 404].includes(status), `${name}: ${status}`);
    }
    assert.equal((await ask('POST', '/food', { ...food, image: dataUrl(PNG) })).status, 401);
    stop();
});

// QPay-ийн заавар дахь хариунуудтай адил хуурамч сервер
const QPAY = { clientId: 'shop', clientSecret: randomBytes(8).toString('hex'), invoiceCode: 'SHOP_INVOICE', callbackBase: 'https://shop.example/api' };
function fakeQpay() {
    const state = { tokens: 0, invoices: [], calls: [], paid: {}, down: false, rejectTokens: 0, cancelled: [], expiresIn: 86400 };
    state.request = async (url, { method, headers, body }) => {
        const { origin, pathname } = new URL(url);
        assert.equal(origin, 'https://merchant-sandbox.qpay.mn');
        state.calls.push(`${method} ${pathname}`);
        if (state.down) throw new TypeError('fetch failed');
        const data = body && JSON.parse(body);
        if (pathname === '/v2/auth/token') {
            assert.equal(headers.Authorization, `Basic ${Buffer.from(`${QPAY.clientId}:${QPAY.clientSecret}`).toString('base64')}`);
            state.tokens += 1;
            return Response.json({ token_type: 'bearer', access_token: `token${state.tokens}`, expires_in: Math.floor(Date.now() / 1000) + state.expiresIn });
        }
        if (state.rejectTokens > 0 || headers.Authorization !== `Bearer token${state.tokens}`) {
            state.rejectTokens -= 1;
            return Response.json({ status_code: 401, error: 'UnauthorizedError', message: 'UNAUTHORIZED_ERROR' }, { status: 401 });
        }
        if (pathname === '/v2/invoice') {
            const invoice_id = `inv-${state.invoices.length + 1}`;
            state.invoices.push(data);
            return Response.json({
                invoice_id, qr_text: '0002', qr_image: PNG.toString('base64'), qPay_shortUrl: 'https://s.qpay.mn/x',
                urls: [
                    { name: 'Khan bank', description: 'Хаан банк', logo: 'https://qpay.mn/q/logo/khanbank.png', link: 'khanbank://q?qPay_QRcode=0002' },
                    { name: 'bad', description: 'bad', logo: 'javascript:1', link: 'javascript:alert(1)' },
                ],
            });
        }
        if (pathname === '/v2/payment/check') {
            assert.equal(data.object_type, 'INVOICE');
            const rows = state.paid[data.object_id];
            if (!rows) return Response.json({ status_code: 422, error: 'NotfoundError', message: 'PAYMENT_NOTFOUND' }, { status: 422 });
            return Response.json({ count: rows.length, rows });
        }
        if (method === 'DELETE') { state.cancelled.push(pathname.split('/').at(-1)); return new Response('', { status: 200 }); }
        return Response.json({}, { status: 404 });
    };
    handler = createApp(db, { uploadsDir, qpay: createQpay({ ...QPAY, request: state.request }) });
    return state;
}
const pays = (amount, status = 'PAID') => ({ payment_id: '1', payment_status: status, payment_amount: String(amount), payment_currency: 'MNT' });
const place = async (change) => { const body = order(change); assert.equal((await guest('POST', '/orders', body)).status, 201); return body.key; };
const pay = (key) => guest('POST', `/orders/track/${key}/qpay`);
const isPaid = async (key) => (await (await guest('POST', `/orders/track/${key}/paid`)).json()).paid;
const track = async (key) => (await guest('GET', `/orders/track/${key}`)).json();
const callbackPath = (qpay, n = 0) => new URL(qpay.invoices[n].callback_url).pathname.replace('/api', '');

test('qpay: without settings it is off, and payment stays with the staff', async () => {
    assert.deepEqual(await (await guest('GET', '/qpay')).json(), { mode: 'off' });
    assert.equal((await pay(await place())).status, 404);
    assert.equal(qpayFromEnv({ QPAY_CLIENT_ID: 'a', QPAY_CLIENT_SECRET: 'b' }), undefined);
});

test('qpay: an order gets one invoice with the amount of the menu, also when asked twice at once', async () => {
    const qpay = fakeQpay();
    assert.deepEqual(await (await guest('GET', '/qpay')).json(), { mode: 'test' });
    const key = await place();
    const answers = await Promise.all([pay(key), pay(key), pay(key)]);
    assert.ok(answers.some(({ status }) => status === 200));
    assert.ok(answers.every(({ status }) => status === 200 || status === 503));
    const res = await pay(key);
    assert.deepEqual(await res.json(), {
        paid: false, test: true, qrImage: PNG.toString('base64'),
        banks: [{ name: 'Хаан банк', logo: 'https://qpay.mn/q/logo/khanbank.png', link: 'khanbank://q?qPay_QRcode=0002' }],
    });
    assert.equal(qpay.invoices.length, 1);
    const [{ amount, invoice_code: code, sender_invoice_no: number, callback_url: callback }] = qpay.invoices;
    assert.equal(amount, 40000);
    assert.equal(code, 'SHOP_INVOICE');
    assert.match(number, /^[a-z0-9]+$/);
    assert.match(callback, /^https:\/\/shop\.example\/api\/qpay\/callback\/[0-9a-f]{48}$/);
    await pay(await place());
    assert.equal(qpay.tokens, 1); // token-ийг дахин ашиглана
    assert.notEqual(qpay.invoices[1].sender_invoice_no, number);
});

test('qpay: the callback alone proves nothing, only what QPay answers counts', async () => {
    const qpay = fakeQpay();
    const key = await place();
    await pay(key);
    assert.equal((await guest('POST', `/qpay/callback/${'0'.repeat(48)}`)).status, 404);
    assert.equal((await guest('POST', callbackPath(qpay), { payment_status: 'PAID' })).status, 202);
    for (const rows of [[pays(39999)], [pays(40000, 'FAILED')], [{ ...pays(40000), payment_currency: 'USD' }]]) {
        qpay.paid['inv-1'] = rows;
        assert.equal(await isPaid(key), false);
    }
    assert.equal((await track(key)).paid, 0);
    qpay.paid['inv-1'] = [pays(40000)];
    assert.equal((await guest('GET', callbackPath(qpay))).status, 200);
    const { paid, testPaid } = await track(key);
    assert.deepEqual({ paid, testPaid }, { paid: 1, testPaid: 1 });
    assert.deepEqual(await (await pay(key)).json(), { paid: true });
    const checks = qpay.calls.length;
    await guest('POST', callbackPath(qpay)); // давтсан мэдэгдэл
    assert.equal(qpay.calls.length, checks);
});

test('qpay: the guest can ask again when the callback did not arrive, but not without end', async () => {
    const qpay = fakeQpay();
    const key = await place();
    assert.equal(await isPaid(key), false);
    await pay(key);
    for (let i = 0; i < 20; i += 1) assert.equal(await isPaid(key), false);
    assert.equal((await guest('POST', `/orders/track/${key}/paid`)).status, 429);
    qpay.paid['inv-1'] = [pays(40000)];
    assert.equal((await guest('POST', callbackPath(qpay))).status, 200);
    assert.equal(await isPaid(key), true);
});

test('qpay: a token refused early is replaced once, an expired one is renewed', async () => {
    const qpay = fakeQpay();
    await pay(await place());
    qpay.rejectTokens = 1;
    assert.equal((await pay(await place())).status, 200);
    assert.equal(qpay.tokens, 2);
    qpay.expiresIn = 0;
    qpay.rejectTokens = 1;
    assert.equal((await pay(await place())).status, 200);
    assert.equal((await pay(await place())).status, 200);
    assert.equal(qpay.tokens, 4);
});

test('qpay: when it is down the order stays, and works again without leaking the secret', async (t) => {
    const logged = t.mock.method(console, 'error', () => {});
    const qpay = fakeQpay();
    qpay.down = true;
    const key = await place();
    const res = await pay(key);
    assert.equal(res.status, 502);
    assert.match((await res.json()).message, /QPay-тэй холбогдож чадсангүй/);
    qpay.down = false;
    qpay.rejectTokens = 2;
    assert.equal((await pay(key)).status, 502);
    qpay.rejectTokens = 0;
    assert.equal((await pay(key)).status, 200);
    const log = logged.mock.calls.map(({ arguments: args }) => args.map(String).join(' ')).join('\n');
    assert.ok(!log.includes(QPAY.clientSecret) && !log.includes('Basic '));
});

test('qpay: a cancelled order cannot be paid, a cash or tiny order gets no invoice', async () => {
    const qpay = fakeQpay();
    const key = await place();
    await pay(key);
    const { id } = await track(key);
    assert.equal((await send('PUT', `/orders/${id}`, { status: 'cancelled' })).status, 200);
    assert.deepEqual(qpay.cancelled, ['inv-1']);
    assert.equal((await pay(key)).status, 409);
    await send('PUT', `/orders/${id}`, { status: 'new' }); // буцааж нээвэл шинэ нэхэмжлэх гарна
    assert.equal((await pay(key)).status, 200);
    assert.equal(qpay.invoices.length, 2);
    assert.equal((await pay(await place({ payment: 'cash' }))).status, 404);
    await send('PUT', '/update/1', { ...food, name: 'Ус', price: 5 });
    assert.equal((await pay(await place({ items: [{ id: 1, count: 1 }], total: 5 }))).status, 409);
});

test('qpay: passwords go only to QPay itself', () => {
    assert.throws(() => createQpay({ ...QPAY, url: 'https://merchant.qpay.mn.evil.example' }));
    assert.equal(createQpay({ ...QPAY, url: 'https://merchant.qpay.mn' }).test, false);
    assert.equal(createQpay(QPAY).test, true);
});
