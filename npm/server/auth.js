import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_BYTES = 64;

export const SESSION_COOKIE = 'food_session';
export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

// Нууц үгийг хэзээ ч ил хадгалахгүй: зөвхөн давс ба scrypt-ийн үр дүн хадгалагдана.
export async function hashPassword(password) {
    const salt = randomBytes(16);
    const key = await scryptAsync(password.normalize('NFKC'), salt, KEY_BYTES, COST);
    return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

// Бүртгэлгүй имэйл дээр ч адил хугацаа зарцуулж, имэйл байгаа эсэхийг хугацаагаар мэдэгдэхгүй.
const DUMMY_HASH = `scrypt$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(KEY_BYTES).toString('base64')}`;

export async function verifyPassword(password, stored) {
    const [, salt, key] = (stored || DUMMY_HASH).split('$');
    const expected = Buffer.from(key, 'base64');
    const actual = await scryptAsync(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length, COST);
    return timingSafeEqual(actual, expected) && Boolean(stored);
}

export const newToken = () => randomBytes(32).toString('base64url');
// Санд токены хэш л байна: файл алдагдсан ч нээлттэй нэвтрэлтийг ашиглах боломжгүй.
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

// Алдааны мессеж, эсвэл null буцаана.
export function checkEmail(email) {
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return "Имэйл хаягаа зөв оруулна уу";
    }
    return null;
}
export function checkPassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 128
        || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
        return "Нууц үг 8-128 тэмдэгттэй, том, жижиг латин үсэг, тоотой байх ёстой";
    }
    return null;
}
export const normalizeEmail = (email) => email.trim().toLowerCase();

// Нэг түлхүүр дээр windowMs хугацаанд max удаа зөвшөөрнө. Сервер дахин асахад тэглэгдэнэ.
export function createLimiter(max, windowMs) {
    const hits = new Map();
    return {
        blocked: (key) => {
            const entry = hits.get(key);
            return Boolean(entry) && entry.until > Date.now() && entry.count >= max;
        },
        add: (key) => {
            const now = Date.now();
            if (hits.size > 10000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k);
            const entry = hits.get(key);
            if (entry && entry.until > now) entry.count += 1;
            else hits.set(key, { count: 1, until: now + windowMs });
        },
        clear: (key) => hits.delete(key),
    };
}
