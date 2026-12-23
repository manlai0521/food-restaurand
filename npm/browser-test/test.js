// Сайтыг жинхэнэ Chrome дээр, жинхэнэ сервер, түр мэдээллийн сантай ажиллуулж шалгана. Зургууд shots/ хавтсанд гарна.
// Өмнө нь: cd ../foods && npx expo export:web
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createApp } from '../server/app.js';
import { hashPassword } from '../server/auth.js';
import { openDatabase } from '../server/db.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const build = path.join(here, '../foods/web-build');
const shots = path.join(here, 'shots');
const SITE = 'http://localhost:19006';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
mkdirSync(shots, { recursive: true });

const temp = mkdtempSync(path.join(tmpdir(), 'food-browser-'));
const db = openDatabase(path.join(temp, 'food.db'));
const password = `${randomBytes(12).toString('hex')}aA1`;
db.saveAdmin({ name: 'Эзэн', email: 'owner@example.com', passwordHash: await hashPassword(password) });
const api = createApp(db, { uploadsDir: path.join(temp, 'uploads') }).listen(8081, 'localhost');
const site = createServer((req, res) => {
    const file = path.join(build, path.normalize(new URL(req.url, SITE).pathname));
    const found = file.startsWith(build) && existsSync(file) && statSync(file).isFile() ? file : path.join(build, 'index.html');
    res.setHeader('Content-Type', TYPES[path.extname(found)] || 'application/octet-stream');
    createReadStream(found).pipe(res);
}).listen(19006, 'localhost');

const browser = await chromium.launch({ channel: 'chrome' });
const problems = [];

async function visit(name, options, steps) {
    const context = await browser.newContext({ locale: 'mn-MN', timezoneId: 'Asia/Ulaanbaatar', reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (err) => problems.push(`${name}: ${err.message}`));
    page.on('console', (message) => { if (message.type() === 'error') problems.push(`${name}: ${message.text()}`); });
    const shot = async (label, { full = false } = {}) => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (extra > 0) problems.push(`${name} ${label}: хуудас ${extra}px хажуу тийш гарсан`);
        await page.screenshot({ path: path.join(shots, `${name}-${label}.png`), fullPage: full });
    };
    try {
        await steps(page, shot);
    } catch (err) {
        problems.push(`${name}: ${err.message}`);
        await page.screenshot({ path: path.join(shots, `${name}-FAILED.png`) });
    }
    await context.close();
}

async function visitor(page, shot) {
    await page.goto(SITE);
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).waitFor();
    await shot('1-home');
    // Доошоо гүйлгэж, хожуу ачаалагддаг зургуудыг дуудна
    const cards = page.getByRole('article');
    for (let i = 0; i < await cards.count(); i += 2) await cards.nth(i).scrollIntoViewIfNeeded();
    await page.evaluate(() => { document.documentElement.scrollTop = 0; });
    await shot('2-menu', { full: true });
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).click();
    await page.getByRole('button', { name: 'Цуйван: нэгийг нэмэх' }).click();
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Americano', exact: true }).click();
    await shot('3-added');
    await page.getByRole('link', { name: 'Сагс, 3 хоол' }).click();
    await page.getByText('Нийт төлбөр: 54₮').waitFor();
    await shot('4-cart');
    await page.getByRole('link', { name: 'Захиалга баталгаажуулах' }).click();
    await page.getByLabel('Нэр').fill('Жишээ Зочин');
    await page.getByLabel('Утасны дугаар').fill('9900 0000');
    await page.getByLabel('Тэмдэглэл').fill('3-р ширээ');
    await shot('5-form', { full: true });
    await page.getByRole('button', { name: 'Үргэлжлүүлэх' }).click();
    await shot('6-qpay', { full: true });
    await page.getByRole('button', { name: 'Захиалга илгээх' }).click();
    await page.getByRole('heading', { name: 'Захиалга илгээгдлээ' }).waitFor();
    await shot('7-sent');
}

async function admin(page, shot) {
    await page.goto(`${SITE}/adminb`);
    await page.getByLabel('Имэйл').fill('owner@example.com');
    await page.getByLabel('Нууц үг', { exact: true }).fill(password);
    await page.locator('form').getByRole('button', { name: 'Нэвтрэх', exact: true }).click();
    await page.getByRole('heading', { name: 'Админ тойм' }).waitFor();
    await page.getByText('Жишээ Зочин').first().waitFor();
    await shot('1-overview');
    const tabs = page.getByRole('navigation', { name: 'Админ цэс' });
    await tabs.getByRole('link', { name: /Захиалгууд/ }).click();
    await page.getByRole('heading', { name: /^№/ }).first().waitFor();
    await shot('2-orders');
    await tabs.getByRole('link', { name: 'Анализ' }).click();
    await page.getByRole('heading', { name: 'Сүүлийн 7 хоног' }).waitFor();
    await shot('3-figures', { full: true });

    // Утасны том зураг: 5 МБ-аас том JPEG-ийг хөтөч багасгаж илгээх ёстой
    await page.goto(`${SITE}/create`);
    await page.getByLabel(/Хоолны нэр/).fill('Туршилтын бууз');
    await page.getByLabel(/Үнэ/).fill('12000');
    const big = Buffer.from(await page.evaluate(async () => {
        const canvas = Object.assign(document.createElement('canvas'), { width: 4000, height: 3000 });
        const pen = canvas.getContext('2d');
        const image = pen.createImageData(4000, 3000);
        for (let i = 0; i < image.data.length; i += 4) {
            image.data[i] = 120 + Math.random() * 120; image.data[i + 1] = Math.random() * 90; image.data[i + 2] = 40; image.data[i + 3] = 255;
        }
        pen.putImageData(image, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
    }), 'base64');
    assert.ok(big.length > 5 * 1024 * 1024, 'туршилтын зураг 5 МБ-аас том байх ёстой');
    await page.getByLabel('Хоолны зураг').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: big });
    await page.getByRole('button', { name: 'Зураг солих' }).waitFor();
    await shot('4-new-dish', { full: true });
    await page.locator('form').getByRole('button', { name: 'Хоол нэмэх' }).click();
    await page.getByText('«Туршилтын бууз» нэмэгдлээ').waitFor();
    await shot('5-dishes');
    const saved = page.getByRole('img', { name: 'Туршилтын бууз' });
    await saved.scrollIntoViewIfNeeded();
    await page.waitForFunction((img) => img.complete && img.naturalWidth > 0, await saved.elementHandle());
    assert.equal(await saved.evaluate((img) => img.naturalWidth), 1600);
}

const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1280, height: 800 } };
await visit('phone', phone, visitor);
await visit('desktop', desktop, visitor);
await visit('admin-phone', phone, admin);
await visit('admin-desktop', desktop, admin);

await browser.close();
api.closeAllConnections(); api.close();
site.closeAllConnections(); site.close();
db.close();
if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
} else {
    console.log('OK');
}
