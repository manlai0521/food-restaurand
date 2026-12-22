import express from 'express';
import cors from 'cors'
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    SESSION_COOKIE, SESSION_MS, checkEmail, checkPassword, createLimiter, hashPassword, hashToken, newToken,
    normalizeEmail, verifyPassword
} from './auth.js';

const TYPES = ["1-р хоол", "2-р хоол", "Уух зүйлс"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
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

// Returns the value for productImage and, for a new upload, the file it was saved to
async function saveImage(image, uploadsDir) {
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
    if (bytes.length > MAX_IMAGE_BYTES) throw httpError(400, "Зураг 5 MB-аас их байна");
    if (!IMAGE_CHECKS[type](bytes)) throw httpError(400, "Зургийн файл буруу байна");

    const name = `${randomUUID()}.${type === 'jpeg' ? 'jpg' : type}`;
    const file = path.join(uploadsDir, name);
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(file, bytes, { flag: 'wx' });
    return { url: `/uploads/${name}`, file };
}

export function createApp(db, { uploadsDir = DEFAULT_UPLOADS_DIR, corsOrigins = DEFAULT_ORIGINS, secureCookie = false } = {}) {
const app = express();

app.use(cors({
    origin: corsOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));
app.use(cookieParser());
// Өөр сайтаас хэрэглэгчийн нэвтрэлтийг ашиглан өөрчлөлт хийлгэхгүй
app.use((req, res, next) => {
    const { origin } = req.headers;
    if (!['GET', 'HEAD'].includes(req.method) && origin && !corsOrigins.includes(origin)) {
        return next(httpError(403, "Энэ хаягаас хүсэлт илгээх боломжгүй"));
    }
    next();
});
app.use('/uploads', express.static(uploadsDir, {
    index: false,
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

// Runs a write; if it fails or matches no row, the image just saved for it is removed
async function writeWithImage(image, write) {
    const saved = await saveImage(image, uploadsDir);
    try {
        return await write(saved.url);
    } catch (err) {
        if (saved.file) await unlink(saved.file).catch((e) => console.error(e));
        throw err;
    }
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

const currentUser = (req) => {
    const token = req.cookies[SESSION_COOKIE];
    return typeof token === 'string' ? db.sessionUser(hashToken(token)) : undefined;
};

// Админ биш бол хүсэлтийн биеийг ч уншихгүй буцаана
const requireAdmin = (req, res, next) => {
    try {
        const user = currentUser(req);
        if (!user) throw httpError(401, "Админ эрхээр нэвтэрнэ үү");
        if (user.role !== 'admin') throw httpError(403, "Зөвхөн админ энэ үйлдлийг хийнэ");
        next();
    } catch (err) {
        next(err);
    }
};

// Нууц үг таах оролдлогыг хязгаарлана
const MINUTE = 60 * 1000;
const loginByAccount = createLimiter(10, 15 * MINUTE);
const loginByIp = createLimiter(50, 15 * MINUTE);
const signupByIp = createLimiter(20, 60 * MINUTE);
const TOO_MANY = "Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу";

app.get('/session', route(async (req) => {
    const user = currentUser(req);
    return user ? { valid: true, name: user.name, email: user.email, role: user.role } : { valid: false };
}));

app.post('/signup', smallJson, route(async (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim() || name.length > 100) throw httpError(400, "Нэрээ оруулна уу");
    const problem = checkEmail(email) || checkPassword(password);
    if (problem) throw httpError(400, problem);
    if (signupByIp.blocked(req.ip)) throw httpError(429, TOO_MANY);
    signupByIp.add(req.ip);
    // Хүсэлтэд role ирсэн ч тоохгүй: сайтаас бүртгүүлсэн хүн үргэлж 'visitor'
    const added = db.addVisitor({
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
    if (loginByAccount.blocked(account) || loginByIp.blocked(req.ip)) throw httpError(429, TOO_MANY);
    // Шалгахаас өмнө тоолно: зэрэг илгээсэн олон хүсэлт хязгаарыг давахгүй
    loginByAccount.add(account);
    loginByIp.add(req.ip);
    const user = db.findUser(normalizeEmail(email));
    if (!await verifyPassword(password, user?.passwordHash)) throw httpError(401, "Имэйл эсвэл нууц үг буруу байна");
    loginByAccount.clear(account);

    const token = newToken();
    db.addSession(hashToken(token), user.id, Date.now() + SESSION_MS);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS });
    return { valid: true, name: user.name, email: user.email, role: user.role };
}));

app.post('/logout', route(async (req, res) => {
    const token = req.cookies[SESSION_COOKIE];
    if (typeof token === 'string') db.dropSession(hashToken(token));
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    return { valid: false };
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
    return writeWithImage(req.body?.image, (image) => requireRow(db.update(id, { ...food, image })));
}));

app.delete('/delete/:id', requireAdmin, route(async (req) => requireRow(db.remove(parseId(req.params.id)))));

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.publicMessage) return res.status(err.status).json({ message: err.publicMessage });
    if (err.type === 'entity.too.large') return res.status(413).json({ message: "Илгээсэн өгөгдөл хэт том байна" });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ message: "Хүсэлт буруу байна" });
    console.error(err);
    res.status(500).json({ message: "Серверийн алдаа гарлаа" });
});

return app;
}
