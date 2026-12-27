// Админ бүртгэл үүсгэх, эсвэл нууц үгийг нь солих: npm run create-admin
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { checkEmail, checkPassword, hashPassword, normalizeEmail } from './auth.js';
import { DB_FILE, openDatabase } from './db.js';

if (!process.stdin.isTTY) {
    console.error("Энэ командыг терминалд гараар ажиллуулна уу.");
    process.exit(1);
}

let hidden = false;
const output = new Writable({
    write(chunk, encoding, done) {
        if (!hidden) process.stdout.write(chunk, encoding);
        done();
    }
});
const rl = createInterface({ input: process.stdin, output, terminal: true });
rl.on('SIGINT', () => { console.log("\nБолиулсан."); process.exit(130); });

const ask = (question, { secret = false } = {}) => new Promise((resolve) => {
    rl.question(question, (answer) => {
        hidden = false;
        if (secret) process.stdout.write('\n');
        resolve(answer);
    });
    hidden = secret; // асуулт хэвлэгдсэний дараа бичсэнийг нууна
});

async function askValid(question, check, options) {
    for (;;) {
        const answer = await ask(question, options);
        const problem = check(answer);
        if (!problem) return answer;
        console.log(problem);
    }
}

const db = openDatabase(DB_FILE);
await db.start();
const email = normalizeEmail(await askValid("Админы имэйл: ", checkEmail));
const existing = await db.findUser(email);
if (existing) console.log("Энэ имэйл бүртгэлтэй байна. Үргэлжлүүлбэл админ болж, нууц үг нь солигдоно.");
const name = existing?.name
    ?? (await askValid("Нэр: ", (value) => (value.trim() && value.length <= 100 ? null : "Нэрээ оруулна уу"))).trim();

let password;
for (;;) {
    password = await askValid("Нууц үг (бичихэд харагдахгүй): ", checkPassword, { secret: true });
    if (await ask("Нууц үгээ давтана уу: ", { secret: true }) === password) break;
    console.log("Хоёр нууц үг таарсангүй, дахин оруулна уу.");
}
rl.close();
await db.saveAdmin({ name, email, passwordHash: await hashPassword(password) });
db.close();
console.log(`Бэлэн. ${email} хаягаар сайт руу нэвтэрнэ үү.`);
