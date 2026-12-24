import { after, afterEach, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { request as httpRequest } from 'node:http';
import { createApp } from './app.js';
import { hashPassword, hashToken } from './auth.js';
import { openDatabase } from './db.js';
import { MENU } from './menu.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('test')]);
const dataUrl = (bytes, type = 'png') => `data:image/${type};base64,${bytes.toString('base64')}`;
const food = { name: 'Цуйван', price: '12000', type: '2-р хоол', description: 'Амттай', image: '' };

let dir, dbFile, uploadsDir, server, base, db, handler, adminHash, admin;
// Тест бүр шинэ, жинхэнэ SQLite файл дээр ажиллана.
const app = (...args) => handler(...args);
const reopen = () => { db = openDatabase(dbFile); handler = createApp(db, { uploadsDir }); };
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
    reopen();
    db.saveAdmin({ name: 'Админ', email: 'admin@example.com', passwordHash: adminHash });
    admin = await login('admin@example.com');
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
    reopen();
    assert.deepEqual(await read(), [{ ...expected, productName: "Бууз'); DROP TABLE food;--", productType: '1-р хоол' }]);

    assert.equal((await send('DELETE', `/delete/${insertId}`)).status, 200);
    assert.deepEqual(await read(), []);
    assert.equal((await list()).length, MENU.length);
});

test('a menu that was emptied is not filled again', async () => {
    for (const { id } of await list()) await send('DELETE', `/delete/${id}`);
    db.close();
    reopen();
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
    const user = db.findUser('bat@example.com');
    assert.equal(user.role, 'visitor');
    assert.ok(!JSON.stringify(user).includes(PASSWORD));

    assert.equal((await guest('POST', '/signup', body)).status, 409);
    // Админы имэйлээр бүртгүүлж нууц үгийг нь солих боломжгүй
    assert.equal((await guest('POST', '/signup', { ...body, email: 'admin@example.com' })).status, 409);
    assert.equal(db.findUser('admin@example.com').passwordHash, adminHash);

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
    const user = db.findUser('admin@example.com');
    db.addSession(hashToken('old'), user.id, Date.now() - 1);
    assert.equal((await request('food_session=old')('DELETE', '/delete/1')).status, 401);

    db.saveAdmin({ name: 'x', email: 'admin@example.com', passwordHash: await hashPassword('Other1234') });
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
    items: [{ id: 1, count: 2 }, { id: 2, count: 1 }], total: 40, ...change
});

test('an order reaches the admin with the prices of the menu', async () => {
    const res = await guest('POST', '/orders', order());
    assert.equal(res.status, 201);
    const { id, total } = await res.json();
    assert.equal(total, 40);
    await send('DELETE', '/delete/1'); // цэснээс хассан ч захиалгад нэр, үнэ үлдэнэ
    db.close();
    reopen();
    const [{ createdAt, ...saved }] = await (await send('GET', '/orders')).json();
    assert.ok(Math.abs(Date.now() - createdAt) < 60000);
    assert.deepEqual(saved, {
        id, customerName: 'Бат', phone: '9911 2233', note: 'Сонгиногүй', tableName: '2', payment: 'qpay', total: 40, status: 'new', accepted: 0, paid: 0,
        items: [{ name: 'Будаатай шөл', price: 10, count: 2 }, { name: 'Банштай шөл', price: 20, count: 1 }]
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
        { items: [{ id: 1, count: 1 }, { id: 1, count: 1 }] }, { items: [{ id: '1', count: 1 }] }, { total: '40' }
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
    const { id } = await (await guest('POST', '/orders', order({ items: [{ id: 3, count: 9 }], total: 180 }))).json();
    await send('PUT', `/orders/${id}`, { status: 'cancelled' });
    assert.deepEqual(await stats(), {
        all: { orders: 1, revenue: 40 }, today: { orders: 1, revenue: 40 },
        top: [{ name: 'Будаатай шөл', count: 2, revenue: 20 }, { name: 'Банштай шөл', count: 1, revenue: 20 }]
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
    await send('PUT', '/update/1', { ...food, price: 10 }); // засахад төлөв хэвээр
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
    const place = (at, key) => {
        t.now = at;
        return db.createOrder({ key: key.repeat(16), name: 'Бат', phone: '99112233', note: '', tableName: '', payment: 'qpay', items: [{ id: 1, count: 1 }] }, () => {});
    };
    const realNow = Date.now;
    const t = { now: 0 };
    const now = new Date();
    const day = (ago, hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, hour).getTime();
    Date.now = () => t.now;
    try { place(day(7, 23), 'a'); place(day(6, 0), 'b'); place(day(1, 23), 'c'); place(day(0, 0), 'd'); } finally { Date.now = realNow; }
    const { days, all } = await (await send('GET', '/stats')).json();
    assert.deepEqual(days.map(({ orders }) => orders), [1, 0, 0, 0, 0, 1, 1]);
    assert.equal(all.orders, 4);
});

test('a database made before sold out dishes keeps its food', async () => {
    db.close();
    const old = new DatabaseSync(dbFile);
    old.exec('ALTER TABLE food DROP COLUMN available');
    old.close();
    reopen();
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
        id, total: 40, tableName: '2', payment: 'qpay', status: 'done', accepted: 0, paid: 0,
        items: [{ name: 'Будаатай шөл', price: 10, count: 2 }, { name: 'Банштай шөл', price: 20, count: 1 }]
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
    const old = new DatabaseSync(dbFile);
    old.exec('ALTER TABLE orders DROP COLUMN accepted; ALTER TABLE orders DROP COLUMN paid; ALTER TABLE orders DROP COLUMN tableName; DROP TABLE feedback;');
    old.close();
    reopen();
    const [{ accepted, paid, total, tableName }] = await (await send('GET', '/orders')).json();
    assert.deepEqual([accepted, paid, total, tableName], [0, 0, 40, null]);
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
