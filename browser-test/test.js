// Сайтыг жинхэнэ хөтөч дээр (BROWSER=webkit бол iPhone-ы Safari-гийн хөдөлгүүр, үгүй бол Chrome), жинхэнэ сервер, түр мэдээллийн сантай ажиллуулж шалгана. Зургууд shots/ хавтсанд гарна.
// Өмнө нь: cd ../frontend && npx expo export:web
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { createRequire } from 'node:module';
import { networkInterfaces, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, webkit } from 'playwright-core';
import { createApp } from '../backend/app.js';
import { hashPassword } from '../backend/auth.js';
import { openDatabase } from '../backend/db.js';
import { createHandler } from '../backend/online.js';
import { createQpay } from '../backend/qpay.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const build = path.join(here, '../frontend/web-build');
const shots = path.join(here, 'shots');
const HOME = 'http://localhost:19006';
// Утасны туршилтыг жинхэнэ утас шиг Wi-Fi хаягаар оруулна (start:lan)
const wifi = Object.values(networkInterfaces()).flat().find(({ family, internal, address }) => family === 'IPv4' && !internal && /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(address));
assert.ok(wifi, 'дотоод сүлжээний хаяг олдсонгүй');
const WIFI = `http://${wifi.address}:19006`;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
mkdirSync(shots, { recursive: true });

const temp = mkdtempSync(path.join(tmpdir(), 'food-browser-'));
const db = openDatabase(path.join(temp, 'food.db'));
const password = `${randomBytes(12).toString('hex')}aA1`;
db.saveAdmin({ name: 'Эзэн', email: 'owner@example.com', passwordHash: await hashPassword(password) });
const api = createApp(db, { uploadsDir: path.join(temp, 'uploads'), lan: true }).listen(8081, '0.0.0.0');
// Онлайн хувилбар: Vercel-ийн функц, Turso-гийн клиент. Эхлээд сангүй, дараа нь холбогдсон үеийг шалгана.
const { createClient } = createRequire(new URL('../backend/package.json', import.meta.url))('@libsql/client');
const code = randomBytes(12).toString('hex');
const vercel = { TURSO_DATABASE_URL: '', ADMIN_SETUP_CODE: code };
let databaseDown = true;
const onlineApi = createHandler(vercel, { secureCookie: false, connect: () => {
    if (databaseDown) throw new Error('туршилт: сан унтраатай');
    return createClient({ url: `file:${path.join(temp, 'online.db')}` });
} });
const ONLINE = 'http://food.example:19006';
// QPay холбогдсон онлайн хувилбар. QPay-ийн оронд зааврынх нь хариуг буцаадаг хуурамч сервер: төлөгдмөгц callback дуудна.
const PAY = 'http://pay.example:19006';
const fakeQpay = { callback: '', paid: 0 };
const qpay = createQpay({ clientId: 'shop', clientSecret: 'test', invoiceCode: 'SHOP', callbackBase: `${PAY}/api`, request: async (url, { body }) => {
    const { pathname } = new URL(url);
    if (pathname === '/v2/auth/token') return Response.json({ access_token: 'token', expires_in: Date.now() / 1000 + 86400 });
    if (pathname === '/v2/payment/check') return Response.json({ count: 1, rows: fakeQpay.paid ? [{ payment_status: 'PAID', payment_amount: String(fakeQpay.paid), payment_currency: 'MNT' }] : [] });
    fakeQpay.callback = new URL(JSON.parse(body).callback_url).pathname;
    const banks = [['Хаан банк', 'khanbank'], ['Голомт банк', 'golombank'], ['Худалдаа хөгжлийн банк', 'tdbbank'], ['Төрийн банк', 'statebank']];
    return Response.json({
        invoice_id: 'inv-1', qr_text: '', qr_image: readFileSync(path.join(here, '../frontend/src/assets/products/khanbank.png')).toString('base64'),
        urls: banks.map(([description, scheme]) => ({ name: scheme, description, logo: '', link: `${scheme}://q?qPay_QRcode=1` })),
    });
} });
const payApi = createHandler({ TURSO_DATABASE_URL: 'libsql://connected' }, { secureCookie: false, qpay, connect: () => createClient({ url: `file:${path.join(temp, 'pay.db')}` }) });
const site = createServer((req, res) => {
    if (req.headers.host === new URL(ONLINE).host && req.url.startsWith('/api/')) return onlineApi(req, res);
    if (req.headers.host === new URL(PAY).host && req.url.startsWith('/api/')) return payApi(req, res);
    const file = path.join(build, path.normalize(new URL(req.url, HOME).pathname));
    const found = file.startsWith(build) && existsSync(file) && statSync(file).isFile() ? file : path.join(build, 'index.html');
    res.setHeader('Content-Type', TYPES[path.extname(found)] || 'application/octet-stream');
    createReadStream(found).pipe(res);
}).listen(19006, '0.0.0.0');

const isWebkit = process.env.BROWSER === 'webkit';
const browser = await (isWebkit ? webkit.launch() : chromium.launch({ channel: 'chrome', args: ['--host-resolver-rules=MAP *.example 127.0.0.1'] }));
const problems = [];

// Хуудсан дотор ажиллана: тасарсан бичиг, ирмэгээс гарсан элемент, эвдэрсэн зураг, хуруугаар дарахад жижиг товч.
function findLayoutProblems(isPhone) {
    const found = [];
    const width = document.documentElement.clientWidth;
    const visible = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 1;
    const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.alt || el.tagName).trim().slice(0, 40);
    const scrolls = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) return true; return false; };
    for (const el of document.querySelectorAll('h1, h2, h3, p, a, button, input, img')) {
        if (!visible(el)) continue;
        const box = el.getBoundingClientRect();
        if ((box.left < -1 || box.right > width + 1) && !scrolls(el)) found.push(`«${label(el)}» дэлгэцээс гарсан`);
        if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && !['INPUT', 'IMG'].includes(el.tagName) && getComputedStyle(el).display !== 'inline') found.push(`«${label(el)}» бичиг багтаагүй`);
        if (el.tagName === 'IMG' && el.complete && el.naturalWidth === 0) found.push(`«${label(el)}» зураг эвдэрсэн`);
        if (isPhone && el.tagName === 'BUTTON' && box.height < 30) found.push(`«${label(el)}» товч ${Math.round(box.height)}px өндөр`);
    }
    return found;
}

async function visit(name, { site: site_, expected, ...options }, steps) {
    const context = await browser.newContext({ locale: 'mn-MN', timezoneId: 'Asia/Ulaanbaatar', reducedMotion: 'reduce', ...options });
    // Туршилтаас жинхэнэ имэйл илгээхгүй
    await context.route('https://api.emailjs.com/**', (route) => route.fulfill({ status: 200, body: 'OK', headers: { 'Access-Control-Allow-Origin': '*' } }));
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.site = site_ ?? (options.isMobile ? WIFI : HOME);
    page.on('pageerror', (err) => problems.push(`${name}: ${err.message}`));
    page.on('console', (message) => { if (message.type() === 'error' && !expected?.test(message.text())) problems.push(`${name}: ${message.text()}`); });
    const shot = async (label, { full = false } = {}) => {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (extra > 0) problems.push(`${name} ${label}: хуудас ${extra}px хажуу тийш гарсан`);
        for (const found of await page.evaluate(findLayoutProblems, Boolean(options.isMobile))) problems.push(`${name} ${label}: ${found}`);
        await page.screenshot({ path: path.join(shots, `${name}-${label}.jpg`), type: 'jpeg', quality: 80, fullPage: full });
    };
    try {
        await steps(page, shot, name);
    } catch (err) {
        problems.push(`${name}: ${err.message}`);
        await page.screenshot({ path: path.join(shots, `${name}-FAILED.jpg`) });
    }
    await context.close();
}

async function visitor(page, shot) {
    const SITE = page.site;
    await page.goto(SITE);
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).waitFor();
    await shot('1-home');
    const firstDish = await page.getByRole('article').first().boundingBox();
    console.log(`эхний хоолны карт дээрээсээ ${Math.round(firstDish.y)}px, цонх ${page.viewportSize().height}px`);
    // Доошоо гүйлгэж, хожуу ачаалагддаг зургуудыг дуудна
    const cards = page.getByRole('article');
    for (let i = 0; i < await cards.count(); i += 2) await cards.nth(i).scrollIntoViewIfNeeded();
    await page.evaluate(() => { document.documentElement.scrollTop = 0; });
    await shot('2-menu', { full: true });
    // Хайгаад хоолны хуудсанд нь орж нэмнэ
    await page.getByLabel('Хоол хайх').fill('цуйв');
    assert.equal(await cards.count(), 1);
    await shot('2b-search');
    await cards.first().click({ position: { x: 40, y: 40 } }); // картын зураг дээр дарна
    await page.getByRole('heading', { level: 1, name: 'Цуйван' }).waitFor();
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).click();
    await page.getByRole('button', { name: 'Цуйван: нэгийг нэмэх' }).click();
    await shot('2c-dish', { full: true });
    await page.getByRole('link', { name: 'Хоолны цэс', exact: true }).last().click();
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Americano', exact: true }).click();
    await shot('3-added');
    await page.getByRole('link', { name: 'Сагс, 3 хоол' }).click();
    await page.getByText('Нийт төлбөр: 54₮').waitFor();
    await shot('4-cart');
    await page.getByRole('link', { name: 'Захиалга баталгаажуулах' }).click();
    await page.getByLabel('Нэр').fill('Жишээ Зочин');
    await page.getByLabel('Утасны дугаар').fill('9900 0000');
    await page.getByLabel('Тэмдэглэл').fill('Сонгиногүй');
    await page.getByLabel(/Ширээнд/).check();
    await page.getByLabel('Ширээний дугаар').fill('3');
    await shot('5-form', { full: true });
    await page.getByRole('button', { name: 'Үргэлжлүүлэх' }).click();
    await page.reload(); // банкны апп руу шилжээд буцаж ирсэн мэт
    await page.getByRole('button', { name: 'Захиалга илгээх' }).waitFor();
    await shot('6-qpay', { full: true });
    await page.getByRole('button', { name: 'Захиалга илгээх' }).click();
    await page.getByRole('heading', { name: 'Захиалга илгээгдлээ' }).waitFor();
    await shot('7-sent');
    await page.getByRole('link', { name: 'Төлөвийг харах' }).click();
    await page.getByText('Илгээгдсэн', { exact: true }).waitFor();
    await shot('8-status');
    await page.getByText('Ширээ: 3').waitFor();
    // Очиж аваад бэлнээр төлөх захиалга төлбөрийн хуудасгүй илгээгдэнэ
    await page.goto(SITE);
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Americano', exact: true }).click();
    await page.getByRole('link', { name: 'Сагс, 1 хоол' }).click();
    await page.getByRole('link', { name: 'Захиалга баталгаажуулах' }).click();
    await page.getByLabel(/Очиж авах/).check();
    await page.getByLabel(/Бэлнээр/).check();
    await shot('8b-cash', { full: true });
    await page.getByRole('button', { name: 'Захиалга илгээх' }).click();
    await page.getByRole('link', { name: 'Төлөвийг харах' }).click();
    await page.getByText(/бэлнээр төлнө/).waitFor();
    await page.goto(`${SITE}/feedback`);
    await page.getByLabel(/Нэр/).fill('Жишээ Зочин');
    await page.getByLabel(/Имэйл/).fill('guest@example.com');
    await page.getByLabel(/Гарчиг/).fill('Талархал');
    await page.getByLabel(/Санал хүсэлт/).fill('Хоол их амттай байлаа.');
    await page.getByRole('button', { name: 'Илгээх' }).click();
    await page.getByText('Таны санал илгээгдлээ').waitFor();
    await shot('9-feedback');
}

// QPay: захиалга илгээгээд нэхэмжлэхээ хараад, төлбөр ормогц хуудас өөрөө мэдэгдэнэ
async function qpayPayment(page, shot) {
    fakeQpay.paid = 0;
    await page.goto(page.site);
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).click();
    await page.goto(`${page.site}/option`);
    await page.getByLabel('Нэр').fill('Жишээ Зочин');
    await page.getByLabel('Утасны дугаар').fill('9900 0000');
    await page.getByRole('button', { name: 'Захиалаад төлөх' }).click();
    await page.getByRole('img', { name: 'QPay QR код' }).waitFor();
    await shot('1-invoice', { full: true });
    const bank = page.getByRole('link', { name: 'Хаан банк' });
    assert.equal(await bank.isVisible(), page.viewportSize().width < 900); // банкны апп зөвхөн утсанд
    await page.reload(); // банкны апп руу шилжээд буцаж ирсэн мэт
    await page.getByRole('button', { name: 'Төлбөр шалгах' }).click();
    await page.getByText(/Төлбөр хараахан ороогүй байна/).waitFor();
    await shot('2-unpaid', { full: true });
    fakeQpay.paid = 20;
    const status = await new Promise((resolve, reject) => {
        httpRequest({ port: 19006, path: fakeQpay.callback, method: 'POST', headers: { Host: new URL(PAY).host } }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject).end();
    });
    assert.equal(status, 200);
    await page.getByRole('heading', { name: 'Төлбөр төлөгдлөө' }).waitFor();
    await shot('3-paid');
    await page.getByRole('link', { name: 'Төлөвийг харах' }).click();
    await page.getByText(/төлөгдсөн/).waitFor();
}

async function admin(page, shot, name) {
    const SITE = page.site;
    const dish = `Туршилтын бууз ${name}`;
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
    // Нэг захиалгыг хүлээн авч, төлсөн гэж тэмдэглээд дуусгана
    const order = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: /^№/ }) }).first();
    await order.getByRole('button', { name: /^Хүлээн авах/ }).click();
    await order.getByText('Бэлтгэж байна').waitFor();
    await order.getByLabel(/^Төлбөр орсон/).click(); // сервер хариулсны дараа тэмдэглэгдэнэ
    await order.getByText('Төлбөр орсон', { exact: true }).waitFor();
    await shot('2b-accepted');
    await order.getByRole('button', { name: /^Дууссан/ }).click();
    await page.getByRole('button', { name: 'Бүгд' }).click();
    await page.getByRole('button', { name: /^Буцааж нээх/ }).first().waitFor();
    await tabs.getByRole('link', { name: /Санал/ }).click();
    await page.getByText('Хоол их амттай байлаа.').first().waitFor();
    await shot('2c-feedback');
    await tabs.getByRole('link', { name: 'Анализ' }).click();
    await page.getByRole('heading', { name: 'Сүүлийн 7 хоног' }).waitFor();
    await shot('3-figures', { full: true });

    // Утасны том зураг: 5 МБ-аас том JPEG-ийг хөтөч багасгаж илгээх ёстой
    await page.goto(`${SITE}/create`);
    await page.getByLabel(/Хоолны нэр/).fill(dish);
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
    await page.getByText(`«${dish}» нэмэгдлээ`).waitFor();
    await shot('5-dishes');
    const saved = page.getByRole('img', { name: dish });
    await saved.scrollIntoViewIfNeeded();
    await page.waitForFunction((img) => img.complete && img.naturalWidth > 0, await saved.elementHandle());
    assert.equal(await saved.evaluate((img) => img.naturalWidth), 1600);
}

// Утасны нүүрэнд апп шиг нэмэгдэх шаардлагыг Chrome өөрөө шалгана
async function installable(page) {
    await page.goto(page.site);
    const cdp = await page.context().newCDPSession(page);
    const { errors, url } = await cdp.send('Page.getAppManifest');
    assert.deepEqual(errors, []);
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    // Туршилтын цонх нууцлалтай горимд ажилладаг
    assert.deepEqual(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito'), []);
    const manifest = await (await page.request.get(url)).json();
    const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    const icons = [...manifest.icons, { src: touch, sizes: '180x180' }];
    for (const { src, sizes } of icons) {
        const width = await page.evaluate((address) => new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img.naturalWidth);
            img.onerror = () => reject(new Error(address));
            img.src = address;
        }), src);
        assert.equal(`${width}x${width}`, sizes);
    }
    assert.equal(await page.locator('meta[name="apple-mobile-web-app-title"]').getAttribute('content'), 'Хоол');
}

// Vercel дээрх шиг, мэдээллийн сан холбогдоогүй
async function online(page, shot) {
    await page.goto(page.site);
    await page.getByText(/Үзүүлэх хувилбар/).waitFor();
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).click();
    await shot('1-menu');
    await page.getByRole('link', { name: 'Сагс, 1 хоол' }).click();
    await page.getByRole('link', { name: 'Захиалга баталгаажуулах' }).click();
    await page.getByRole('heading', { name: 'Энэ хэсэг хараахан нээгдээгүй' }).waitFor();
    await shot('2-closed');
    for (const address of ['/qpay', '/login', '/adminb', '/feedback']) {
        await page.goto(page.site + address);
        await page.getByRole('heading', { name: 'Энэ хэсэг хараахан нээгдээгүй' }).waitFor();
    }
    await page.goto(`${page.site}/food/4`); // хуудасны хаягаар шууд орох
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.ok(await page.getByRole('button', { name: /^Сагсанд нэмэх|нэгийг нэмэх/ }).first().isVisible());
}

async function setup(page, shot) {
    await page.goto(`${page.site}/setup`);
    await page.getByLabel('Тохируулах код', { exact: true }).fill(code);
    await page.getByLabel('Нэр', { exact: true }).fill('Эзэн');
    await page.getByLabel('Имэйл').fill('owner@example.com');
    await page.getByLabel('Нууц үг', { exact: true }).fill(password);
    await shot('1-setup');
    await page.getByRole('button', { name: 'Админ үүсгэх' }).click();
    await page.getByRole('heading', { level: 1, name: 'Нэвтрэх' }).waitFor();
}

// Сан холбогдсон ч түр ажиллахгүй: жишээ үнийг бодит мэт харуулж, төлбөр авахгүй. Сэргэхэд хуудсыг дахин ачаалалгүй үргэлжилнэ.
async function onlineDown(page, shot) {
    await page.goto(page.site);
    await page.getByText(/Жишээ цэс, үнэ харагдаж байна/).waitFor();
    await page.getByRole('button', { name: 'Сагсанд нэмэх, Цуйван' }).click();
    await shot('1-menu');
    await page.getByRole('link', { name: 'Сагс, 1 хоол' }).click();
    await page.getByRole('link', { name: 'Захиалга баталгаажуулах' }).click();
    await page.getByText(/Төлбөр битгий шилжүүлээрэй/).waitFor();
    await shot('2-no-order');
    databaseDown = false;
    await page.getByRole('button', { name: 'Дахин оролдох' }).click();
    await page.getByRole('heading', { name: 'Захиалга баталгаажуулах' }).waitFor();
    await page.getByLabel('Утасны дугаар').waitFor();
}

// Хамгийн жижиг iPhone, урт нэр, том үнэ: хуудас бүр багтах ёстой
async function small(page, shot) {
    const SITE = page.site;
    const dish = 'Гурилтайшөлтэйхуурсанмахтайбуузнуудынбагц гэрийн аргаар хийсэн шинэ ногоотой том порц';
    await page.goto(`${SITE}/login`);
    await shot('login');
    await page.getByLabel('Имэйл').fill('owner@example.com');
    await page.getByLabel('Нууц үг', { exact: true }).fill(password);
    await page.locator('form').getByRole('button', { name: 'Нэвтрэх', exact: true }).click();
    await page.getByRole('heading', { name: 'Админ тойм' }).waitFor();
    await page.goto(`${SITE}/create`);
    await page.getByLabel(/Хоолны нэр/).fill(dish);
    await page.getByLabel(/Үнэ/).fill('1234567');
    await page.getByLabel(/Хоолны орц/).fill('Сонгино, үхрийн мах, халуун ногоо, гурил, өндөг, сармис, лууван');
    const picture = Buffer.from(await page.evaluate(() => Object.assign(document.createElement('canvas'), { width: 300, height: 200 }).toDataURL('image/png').split(',')[1]), 'base64');
    await page.getByLabel('Хоолны зураг').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: picture });
    await page.getByRole('button', { name: 'Зураг солих' }).waitFor();
    await page.locator('form').getByRole('button', { name: 'Хоол нэмэх' }).click();
    await page.getByText(/нэмэгдлээ/).waitFor();
    // Засахад зураг нь алга болохгүй
    await page.getByRole('link', { name: `Засах: ${dish}` }).click();
    await page.getByLabel(/Үнэ/).fill('7654321');
    await page.getByRole('button', { name: 'Хадгалах' }).click();
    await page.getByText(/хадгалагдлаа/).waitFor();
    const saved = page.getByRole('img', { name: dish });
    await saved.scrollIntoViewIfNeeded();
    await page.waitForFunction((img) => img.complete && img.naturalWidth === 300, await saved.elementHandle());
    await page.getByRole('link', { name: `Харах: ${dish}` }).click();
    await page.getByRole('heading', { level: 1, name: dish }).waitFor();
    const id = new URL(page.url()).pathname.split('/').pop();
    await shot('read', { full: true });

    // Зочин болж 99 ширхгийг захиална
    await page.goto(`${SITE}/food/${id}`);
    await page.getByRole('button', { name: `Сагсанд нэмэх, ${dish}` }).click();
    await page.getByLabel(`${dish}: тоо ширхэг`).fill('99');
    await page.getByLabel(`${dish}: тоо ширхэг`).press('Enter');
    await page.getByText('99 хоол, 757,777,779₮').waitFor();
    await shot('dish', { full: true });
    for (const address of ['', '/cart']) {
        await page.goto(SITE + address);
        await page.getByText(/757,777,779₮/).first().waitFor();
        await shot(address ? 'cart' : 'home', { full: true });
    }
    await page.getByRole('link', { name: 'Захиалга баталгаажуулах' }).click();
    await page.getByLabel(/Ширээнд/).check();
    await page.getByLabel(/Бэлнээр/).check();
    await page.getByRole('button', { name: 'Захиалга илгээх' }).click();
    await page.getByText('Утасны дугаараа 8 оронтой оруулна уу.').waitFor();
    await shot('form-errors', { full: true });
    await page.getByLabel('Ширээний дугаар').fill('12345678901234567890');
    await page.getByLabel('Нэр').fill('МашУртНэртэйЗочинМашУртНэртэйЗочинМашУртНэртэйЗочин');
    await page.getByLabel('Утасны дугаар').fill('+976 9911-2233');
    await page.getByRole('button', { name: 'Захиалга илгээх' }).click();
    await page.getByRole('heading', { name: 'Захиалга илгээгдлээ' }).waitFor();
    await shot('sent');
    for (const address of ['/my-orders', '/orders', '/adminb', '/piechart', '/form', '/messages', `/edit/${id}`, '/feedback', '/signup', '/setup', '/nothing']) {
        await page.goto(SITE + address);
        await page.getByRole('heading', { level: 1 }).waitFor();
        await page.getByRole('status').waitFor({ state: 'detached' });
        await shot(address.split('/')[1], { full: true });
    }
    await page.goto(`${SITE}/form`);
    await page.getByRole('button', { name: `Устгах: ${dish}` }).click();
    await page.getByRole('dialog').waitFor();
    await shot('delete');
    await page.getByRole('dialog').getByRole('button', { name: 'Устгах' }).click();
    await page.getByText(/устлаа/).waitFor();
    // Устсан хоолтой захиалга, анализ хэвээр
    await page.goto(`${SITE}/piechart`);
    await page.getByText(/99 ширхэг/).waitFor();
}

const iphone = { ...devices['iPhone 14'], defaultBrowserType: undefined };
const phone = isWebkit ? iphone : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const desktop = { viewport: { width: 1280, height: 800 } };
const prefix = isWebkit ? 'iphone' : 'phone';
await visit(prefix, phone, visitor);
if (!isWebkit) await visit('desktop', desktop, visitor);
await visit(`admin-${prefix}`, phone, admin);
if (!isWebkit) await visit('admin-desktop', desktop, admin);

await visit(`small-${prefix}`, { ...phone, ...(isWebkit && devices['iPhone SE']), viewport: { width: 320, height: 568 }, defaultBrowserType: undefined }, small);
if (!isWebkit) await visit('install', { ...phone, site: HOME }, installable);
if (!isWebkit) {
    await visit('online', { ...phone, site: ONLINE, expected: /503/ }, online);
    vercel.TURSO_DATABASE_URL = 'libsql://connected';
    // Сайт алдааг өөрөө бас бичдэг. Угсарсан кодод AxiosError нэр нь ганц үсэг болсон байдаг.
    await visit('qpay', { ...phone, site: PAY }, qpayPayment);
    await visit('qpay-desktop', { ...desktop, site: PAY }, qpayPayment);
    await visit('online-down', { ...phone, site: ONLINE, expected: /503|^\w{1,2}$/ }, onlineDown);
    await visit('online-setup', { ...phone, site: ONLINE }, setup);
    await visit('online-visitor', { ...phone, site: ONLINE }, visitor);
    await visit('online-admin', { ...phone, site: ONLINE }, admin);
}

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
