import express from 'express';
import cors from 'cors'
import cookieParser from 'cookie-parser';
import { randomBytes, randomUUID } from 'node:crypto';
import { isIPv4 } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    MIN_SETUP_CODE, SESSION_COOKIE, SESSION_MS, checkEmail, checkPassword, hashPassword, hashToken, newToken,
    normalizeEmail, sameCode, verifyPassword
} from './auth.js';
import { diskImages } from './images.js';
import { MIN_AMOUNT } from './qpay.js';

const TYPES = ["1-р хоол", "2-р хоол", "Уух зүйлс"];
const DEFAULT_UPLOADS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'uploads');
const DEFAULT_ORIGINS = ["http://localhost:19006", "http://localhost:3000"];

const IMAGE_CHECKS = {
    png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    jpeg: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
    webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
};

// Error whose message may be shown to the client
function httpError(status, message) {
    return Object.assign(new Error(message), { status, publicMessage: message });
}

function parseId(value) {
    const id = Number(value);
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) {
        throw httpError(400, "ID буруу байна");
    }
    return id;
}

function parseFood(body) {
    const { name, price, type, description } = body ?? {};
    if (typeof name !== 'string' || !name.trim()) throw httpError(400, "Нэр оруулна уу");
    // The form sends the price as text
    const isNumeric = typeof price === 'number' || (typeof price === 'string' && price.trim() !== '');
    const priceNumber = Number(price);
    if (!isNumeric || !Number.isFinite(priceNumber) || priceNumber < 0) {
        throw httpError(400, "Үнэ 0 эсвэл түүнээс их тоо байх ёстой");
    }
    if (!TYPES.includes(type)) throw httpError(400, "Төрөл буруу байна");
    if (typeof description !== 'string') throw httpError(400, "Тайлбар текст байх ёстой");
    return { name: name.trim(), price: priceNumber, type, description };
}

const PAYMENTS = ["qpay", "card", "cash"];
const STATUSES = ["new", "done", "cancelled"];

function parseOrder(body) {
    const { key, name, phone, note = '', table = '', payment, items, total } = body ?? {};
    if (typeof key !== 'string' || !/^[\w-]{32,64}$/.test(key)) throw httpError(400, "Хүсэлт буруу байна");
    if (typeof name !== 'string' || !name.trim() || name.length > 100) throw httpError(400, "Нэрээ оруулна уу");
    if (typeof phone !== 'string' || !/^\+?[\d\s-]{8,20}$/.test(phone.trim()) || phone.replace(/\D/g, '').length < 8) throw httpError(400, "Утасны дугаараа зөв оруулна уу");
    if (typeof note !== 'string' || note.length > 500) throw httpError(400, "Тэмдэглэл 500 тэмдэгтээс хэтрэхгүй");
    // Хоосон бол зочин өөрөө очиж авна
    if (typeof table !== 'string' || table.length > 20) throw httpError(400, "Ширээний дугаар буруу байна");
    if (!PAYMENTS.includes(payment)) throw httpError(400, "Төлбөрийн төрлөө сонгоно уу");
    if (!Array.isArray(items) || items.length === 0 || items.length > 100) throw httpError(400, "Сагс хоосон байна");
    const ids = new Set();
    for (const item of items) {
        const valid = Number.isSafeInteger(item?.id) && item.id > 0
            && Number.isInteger(item.count) && item.count >= 1 && item.count <= 99 && !ids.has(item.id);
        if (!valid) throw httpError(400, "Захиалгын хоол, тоо буруу байна");
        ids.add(item.id);
    }
    if (typeof total !== 'number') throw httpError(400, "Нийт дүн буруу байна");
    return {
        total,
        order: {
            key, name: name.trim(), phone: phone.trim(), note: note.trim(), tableName: table.trim(), payment,
            items: items.map(({ id, count }) => ({ id, count }))
        }
    };
}

// Returns the value for productImage and, for a new upload, the name it was saved under
async function saveImage(image, images) {
    if (image === undefined || image === null) return { url: '' };
    if (typeof image !== 'string') throw httpError(400, "Зураг буруу байна");
    if (!/^data:/i.test(image)) {
        if (image.length > 255) throw httpError(400, "Зургийн хаяг хэт урт байна");
        return { url: image };
    }

    const comma = image.indexOf(',');
    const header = /^data:image\/(png|jpeg|webp);base64$/.exec(image.slice(0, comma));
    if (!header) throw httpError(400, "Зөвхөн PNG, JPEG, WEBP зураг оруулна уу");
    const type = header[1];
    const bytes = Buffer.from(image.slice(comma + 1), 'base64');
    if (bytes.length > images.maxMegabytes * 1024 * 1024) throw httpError(400, `Зураг ${images.maxMegabytes} MB-аас их байна`);
    if (!IMAGE_CHECKS[type](bytes)) throw httpError(400, "Зургийн файл буруу байна");

    const name = `${randomUUID()}.${type === 'jpeg' ? 'jpg' : type}`;
    await images.save(name, `image/${type}`, bytes);
    return { url: `/uploads/${name}`, name };
}

// Сайт, сервер хоёр нэг компьютер дээр ажиллахад утаснаас орсон хаяг: http://192.168.1.5:19006
function isSameComputer(origin, host) {
    try {
        const site = new URL(origin);
        const local = /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d{1,3}){2,3}$/.test(site.hostname) && isIPv4(site.hostname);
        return local && site.protocol === 'http:' && ['19006', '3000'].includes(site.port)
            && site.hostname === new URL(`http://${host}`).hostname;
    } catch {
        return false;
    }
}

function hasHost(origin, host) {
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

// qpay: createQpay-ийн буцаасан зүйл. Байхгүй бол зочин тогтмол QR уншуулж, ажилтан төлбөрийг гараар шалгана.
// sameSite: сайт, сервер хоёр нэг хаягтай (онлайн). setupCode: эхний админыг сайтаас үүсгэх код (онлайн).
export function createApp(db, {
    uploadsDir = DEFAULT_UPLOADS_DIR, images = diskImages(uploadsDir), corsOrigins = DEFAULT_ORIGINS,
    secureCookie = false, trustProxy = false, lan = false, sameSite = false, setupCode = '', qpay
} = {}) {
const app = express();
// Прокси ард ажиллахад оролдлогын хязгаарыг зочин бүрийн хаягаар тоолно
app.set('trust proxy', trustProxy);

const isKnown = (origin, req) => (sameSite
    ? hasHost(origin, req.headers.host)
    : corsOrigins.includes(origin) || (lan && isSameComputer(origin, req.headers.host)));

app.use(cors((req, done) => done(null, {
    origin: Boolean(req.headers.origin) && isKnown(req.headers.origin, req),
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
})));
app.use(cookieParser());
// Өөр сайтаас хэрэглэгчийн нэвтрэлтийг ашиглан өөрчлөлт хийлгэхгүй
app.use((req, res, next) => {
    const { origin } = req.headers;
    if (!['GET', 'HEAD'].includes(req.method) && origin && !isKnown(origin, req)) {
        return next(httpError(403, "Энэ хаягаас хүсэлт илгээх боломжгүй"));
    }
    next();
});
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
});
app.use('/uploads', images.serve);
// Захиалга, хувийн мэдээллийг хөтөч, дундын сервер хадгалахгүй
app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});

// Runs a write; if it fails or matches no row, the image just saved for it is removed
async function writeWithImage(image, write) {
    const saved = await saveImage(image, images);
    let result;
    try {
        result = await write(saved.url);
    } catch (err) {
        if (saved.name) await images.remove(saved.name).catch((e) => console.error(e));
        throw err;
    }
    await images.tidy().catch((e) => console.error(e));
    return result;
}

function requireRow(result) {
    if (result.affectedRows === 0) throw httpError(404, "Хоол олдсонгүй");
    return result;
}

// Express 4 does not catch rejected promises by itself
const route = (handler) => (req, res, next) => {
    handler(req, res).then((result) => res.json(result)).catch(next);
};

const smallJson = express.json({ limit: '10kb' });
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: secureCookie, path: '/' };

const currentUser = async (req) => {
    const token = req.cookies[SESSION_COOKIE];
    return typeof token === 'string' ? db.sessionUser(hashToken(token)) : undefined;
};

// Админ биш бол хүсэлтийн биеийг ч уншихгүй буцаана
const requireAdmin = async (req, res, next) => {
    try {
        const user = await currentUser(req);
        if (!user) throw httpError(401, "Админ эрхээр нэвтэрнэ үү");
        if (user.role !== 'admin') throw httpError(403, "Зөвхөн админ энэ үйлдлийг хийнэ");
        next();
    } catch (err) {
        next(err);
    }
};

// Нууц үг таах оролдлогыг хязгаарлана
const MINUTE = 60 * 1000;
const limiter = (name, max, windowMs) => {
    // Санд хаяг, имэйлийг ил бичихгүй
    const id = (key) => hashToken(`${name} ${key}`);
    return {
        use: async (key) => { if (!await db.attempt(id(key), max, windowMs)) throw httpError(429, TOO_MANY); },
        clear: (key) => db.clearAttempts(id(key)),
    };
};
const loginByAccount = limiter('login', 10, 15 * MINUTE);
const loginByIp = limiter('login-ip', 50, 15 * MINUTE);
const signupByIp = limiter('signup', 20, 60 * MINUTE);
const TOO_MANY = "Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу";

app.get('/session', route(async (req) => {
    const user = await currentUser(req);
    return user ? { valid: true, name: user.name, email: user.email, role: user.role } : { valid: false };
}));

app.post('/signup', smallJson, route(async (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim() || name.length > 100) throw httpError(400, "Нэрээ оруулна уу");
    const problem = checkEmail(email) || checkPassword(password);
    if (problem) throw httpError(400, problem);
    await signupByIp.use(req.ip);
    // Хүсэлтэд role ирсэн ч тоохгүй: сайтаас бүртгүүлсэн хүн үргэлж 'visitor'
    const added = await db.addVisitor({
        name: name.trim(), email: normalizeEmail(email), passwordHash: await hashPassword(password)
    });
    if (!added) throw httpError(409, "Энэ имэйл бүртгэлтэй байна");
    res.status(201);
    return { created: true };
}));

app.post('/login', smallJson, route(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password
        || email.length > 254 || password.length > 128) {
        throw httpError(400, "Имэйл, нууц үгээ оруулна уу");
    }
    const account = `${req.ip} ${normalizeEmail(email)}`;
    // Шалгахаас өмнө тоолно: зэрэг илгээсэн олон хүсэлт хязгаарыг давахгүй
    await loginByIp.use(req.ip);
    await loginByAccount.use(account);
    const user = await db.findUser(normalizeEmail(email));
    if (!await verifyPassword(password, user?.passwordHash)) throw httpError(401, "Имэйл эсвэл нууц үг буруу байна");
    await loginByAccount.clear(account);

    const token = newToken();
    await db.addSession(hashToken(token), user.id, Date.now() + SESSION_MS);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS });
    return { valid: true, name: user.name, email: user.email, role: user.role };
}));

app.post('/logout', route(async (req, res) => {
    const token = req.cookies[SESSION_COOKIE];
    if (typeof token === 'string') await db.dropSession(hashToken(token));
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    return { valid: false };
}));

// Онлайн: эзэн Vercel-ийн тохиргоонд өөрөө бичсэн кодоороо админаа үүсгэнэ. Нэг код нэг удаа ажиллана.
const setupByIp = limiter('setup-ip', 10, 60 * MINUTE);
const setupByAll = limiter('setup', 60, 60 * MINUTE);

app.post('/setup', smallJson, route(async (req, res) => {
    if (setupCode.length < MIN_SETUP_CODE) throw httpError(403, `Vercel дээр ADMIN_SETUP_CODE-г ${MIN_SETUP_CODE}-оос дээш тэмдэгтээр тохируулаад дахин Deploy хийнэ үү`);
    const { code, name, email, password } = req.body ?? {};
    if (typeof code !== 'string' || !code.trim() || code.length > 200) throw httpError(400, "Тохируулах кодоо оруулна уу");
    if (typeof name !== 'string' || !name.trim() || name.length > 100) throw httpError(400, "Нэрээ оруулна уу");
    const problem = checkEmail(email) || checkPassword(password);
    if (problem) throw httpError(400, problem);
    await setupByIp.use(req.ip);
    await setupByAll.use('');
    if (!sameCode(code.trim(), setupCode)) throw httpError(403, "Код буруу байна");
    const user = { name: name.trim(), email: normalizeEmail(email), passwordHash: await hashPassword(password) };
    if (!await db.saveFirstAdmin(user, hashToken(setupCode))) {
        throw httpError(409, "Энэ код ашиглагдсан. Vercel дээр шинэ код тохируулаад дахин Deploy хийнэ үү");
    }
    res.status(201);
    return { created: true };
}));

//Хоол нэмэх хэсэг. Унших нь нээлттэй, өөрчлөх нь зөвхөн админд.
const adminWrite = [requireAdmin, express.json({ limit: '8mb' })];

app.get("/", route(async () => db.list()));

app.get('/read/:id', route(async (req) => db.get(parseId(req.params.id))));

app.post('/food', adminWrite, route(async (req) => {
    const food = parseFood(req.body);
    return writeWithImage(req.body?.image, (image) => db.create({ ...food, image }));
}));

app.put('/update/:id', adminWrite, route(async (req) => {
    const id = parseId(req.params.id);
    const food = parseFood(req.body);
    return writeWithImage(req.body?.image, (image) => db.update(id, { ...food, image }).then(requireRow));
}));

app.put('/available/:id', requireAdmin, smallJson, route(async (req) => {
    const id = parseId(req.params.id);
    if (typeof req.body?.available !== 'boolean') throw httpError(400, "Төлөв буруу байна");
    return requireRow(await db.setAvailable(id, req.body.available));
}));

app.delete('/delete/:id', requireAdmin, route(async (req) => {
    const result = requireRow(await db.remove(parseId(req.params.id)));
    await images.tidy().catch((e) => console.error(e));
    return result;
}));

//Захиалга. Илгээх нь нээлттэй, харах, төлөв солих нь зөвхөн админд.
const orderByIp = limiter('order', 30, 15 * MINUTE);

app.post('/orders', smallJson, route(async (req, res) => {
    const { order, total: shownTotal } = parseOrder(req.body);
    await orderByIp.use(req.ip);
    const saved = await db.createOrder(order, (total, foods) => {
        if (foods.some(({ food }) => !food?.available) || Math.abs(total - shownTotal) > 0.005) {
            throw httpError(409, "Цэс өөрчлөгдсөн байна. Сагсаа шалгаад дахин илгээнэ үү");
        }
    });
    res.status(201);
    return saved;
}));

// Түлхүүрийг зөвхөн захиалга илгээсэн хөтөч мэднэ
app.get('/orders/track/:key', route(async (req) => {
    const order = await db.trackOrder(req.params.key);
    if (!order) throw httpError(404, "Захиалга олдсонгүй");
    return order;
}));

//QPay. Нэхэмжлэх, төлбөрийг зөвхөн захиалгын түлхүүртэй хөтөч үзнэ.
const invoiceByOrder = limiter('qpay-invoice', 20, 15 * MINUTE);
const checkByOrder = limiter('qpay-check', 20, 15 * MINUTE);
const STUCK_MS = 60 * 1000;

app.get('/qpay', route(async () => ({ mode: !qpay ? 'off' : qpay.test ? 'test' : 'live' })));

async function qpayOrder(key) {
    if (!qpay) throw httpError(404, "QPay холбогдоогүй байна");
    const order = await db.trackOrder(key);
    if (!order || order.payment !== 'qpay') throw httpError(404, "Захиалга олдсонгүй");
    return order;
}

const askQpay = async (action) => {
    try {
        return await action();
    } catch (err) {
        console.error(err);
        throw httpError(502, "QPay-тэй холбогдож чадсангүй. Түр хүлээгээд дахин оролдоно уу");
    }
};

// Callback, хөтчийн мэдээллийг төлбөрийн баталгаа гэж үзэхгүй: үргэлж QPay-ээс өөрөөс нь асууна
async function checkPayment({ orderId, invoiceId, paidAt }, total) {
    if (paidAt) return true;
    if (!invoiceId || await askQpay(() => qpay.paidAmount(invoiceId)) < total) return false;
    await db.markQpayPaid(orderId);
    return true;
}

const shownInvoice = ({ qrImage, banks, test }) => ({ paid: false, qrImage, banks: JSON.parse(banks), test: Boolean(test) });

app.post('/orders/track/:key/qpay', route(async (req) => {
    const order = await qpayOrder(req.params.key);
    if (order.paid) return { paid: true };
    if (order.status === 'cancelled') throw httpError(409, "Захиалга цуцлагдсан тул төлөх шаардлагагүй");
    if (order.total < MIN_AMOUNT) throw httpError(409, `QPay ${MIN_AMOUNT}₮-өөс бага дүн авдаггүй. Ажилтанд төлнө үү`);
    const saved = await db.qpayInvoice(order.id);
    if (saved?.invoiceId) return shownInvoice(saved);

    await invoiceByOrder.use(order.id);
    const secret = randomBytes(24).toString('hex');
    const number = `${order.id}x${randomBytes(8).toString('hex')}`; // тусгай тэмдэгтгүй, давтагдахгүй
    const now = Date.now();
    const mine = await db.startQpayInvoice({
        orderId: order.id, number, secretHash: hashToken(secret), startedAt: now, minStart: now - STUCK_MS, test: Number(qpay.test)
    });
    if (!mine) {
        const other = await db.qpayInvoice(order.id);
        if (other?.invoiceId) return shownInvoice(other);
        throw httpError(503, "QR код бэлдэж байна. Түр хүлээгээд дахин оролдоно уу");
    }
    let invoice;
    try {
        invoice = await askQpay(() => qpay.createInvoice({ number, orderId: order.id, amount: order.total, secret }));
    } catch (err) {
        await db.dropQpayInvoice(number).catch((e) => console.error(e));
        throw err;
    }
    if (!await db.saveQpayInvoice({ number, ...invoice })) throw httpError(503, "QR код бэлдэж байна. Түр хүлээгээд дахин оролдоно уу");
    return shownInvoice({ ...invoice, banks: JSON.stringify(invoice.banks), test: qpay.test });
}));

// Зочин «Төлбөр шалгах» дарахад. QPay байнга асуухыг хориглодог тул сайт өөрөө давтаж дууддаггүй.
app.post('/orders/track/:key/paid', route(async (req) => {
    const order = await qpayOrder(req.params.key);
    if (order.paid) return { paid: true };
    const invoice = await db.qpayInvoice(order.id);
    if (!invoice) return { paid: false };
    await checkByOrder.use(order.id);
    return { paid: await checkPayment(invoice, order.total) };
}));

// Төлөгдмөгц QPay дуудна. Заавар нь POST, зарим хувилбар нь GET илгээдэг.
app.all('/qpay/callback/:secret', route(async (req, res) => {
    const invoice = qpay && await db.qpayInvoiceBySecret(hashToken(req.params.secret));
    if (!invoice) throw httpError(404, "Нэхэмжлэх олдсонгүй");
    await checkByOrder.use(`callback ${invoice.orderId}`);
    const paid = await checkPayment(invoice, await db.orderTotal(invoice.orderId));
    if (!paid) res.status(202);
    return { paid };
}));

app.get('/orders', requireAdmin, route(async () => db.orders()));

app.get('/orders/waiting', requireAdmin, route(async () => db.waiting()));

app.put('/orders/:id', requireAdmin, smallJson, route(async (req) => {
    const id = parseId(req.params.id);
    const { status, accepted, paid } = req.body ?? {};
    const optionalFlag = (value) => value === undefined || typeof value === 'boolean';
    const valid = (status === undefined || STATUSES.includes(status)) && optionalFlag(accepted) && optionalFlag(paid)
        && [status, accepted, paid].some((value) => value !== undefined);
    if (!valid) throw httpError(400, "Төлөв буруу байна");
    const result = await db.updateOrder(id, { status, accepted, paid });
    if (result.affectedRows === 0) throw httpError(404, "Захиалга олдсонгүй");
    if (status === 'cancelled') await dropInvoice(id);
    return result;
}));

// Цуцалсан захиалгын QR-аар мөнгө төлүүлэхгүй. Амжилтгүй бол нэхэмжлэх үлдэж, төлбөр орвол захиалга дээр харагдана.
async function dropInvoice(orderId) {
    try {
        const invoice = qpay && await db.qpayInvoice(orderId);
        if (!invoice?.invoiceId || invoice.paidAt) return;
        await qpay.cancelInvoice(invoice.invoiceId);
        await db.dropQpayInvoice(invoice.number);
    } catch (err) {
        console.error(err);
    }
}

//Санал хүсэлт. Илгээх нь нээлттэй, унших нь зөвхөн админд.
const feedbackByIp = limiter('feedback', 10, 60 * MINUTE);
const LONGEST = { name: 100, subject: 200, message: 5000 };

app.post('/feedback', express.json({ limit: '30kb' }), route(async (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    const problem = checkEmail(email);
    if (problem) throw httpError(400, problem);
    const texts = Object.fromEntries(Object.entries({ name, subject, message }).map(([key, value]) => {
        if (typeof value !== 'string' || !value.trim()) throw httpError(400, "Бүх талбарыг бөглөнө үү");
        if (value.length > LONGEST[key]) throw httpError(400, "Бичвэр хэт урт байна");
        return [key, value.trim()];
    }));
    await feedbackByIp.use(req.ip);
    await db.addFeedback({ ...texts, email: email.trim() });
    res.status(201);
    return { created: true };
}));

app.get('/feedback', requireAdmin, route(async () => db.feedback()));

app.put('/feedback/:id', requireAdmin, smallJson, route(async (req) => {
    const id = parseId(req.params.id);
    if (typeof req.body?.seen !== 'boolean') throw httpError(400, "Төлөв буруу байна");
    const result = await db.setSeen(id, req.body.seen);
    if (result.affectedRows === 0) throw httpError(404, "Санал олдсонгүй");
    return result;
}));

app.get('/stats', requireAdmin, route(async (req) => {
    // Онлайн сервер UTC цагаар ажилладаг тул өдрийн эхлэлийг админы хөтчийн цагаар тооцно
    const { offset = String(new Date().getTimezoneOffset()) } = req.query;
    if (typeof offset !== 'string' || !/^-?\d{1,3}$/.test(offset)) throw httpError(400, "Цагийн бүс буруу байна");
    const shift = Number(offset) * MINUTE;
    const day = 24 * 60 * MINUTE;
    const today = Math.floor((Date.now() - shift) / day) * day + shift;
    return db.stats([6, 5, 4, 3, 2, 1, 0].map((ago) => today - ago * day));
}));

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.publicMessage) return res.status(err.status).json({ message: err.publicMessage });
    if (err.type === 'entity.too.large') return res.status(413).json({ message: "Илгээсэн өгөгдөл хэт том байна" });
    const status = err.status ?? err.statusCode;
    if (status >= 400 && status < 500) return res.status(status).json({ message: "Хүсэлт буруу байна" });
    console.error(err);
    res.status(500).json({ message: "Серверийн алдаа гарлаа" });
});

return app;
}
