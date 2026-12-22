import express from 'express';
import cors from 'cors'
// import session from "express-session"
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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
    const { name, price, type, description } = body;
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

export function createApp(db, { uploadsDir = DEFAULT_UPLOADS_DIR, corsOrigins = DEFAULT_ORIGINS } = {}) {
const app = express();

app.use(cors({
    origin: corsOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}));
app.use(express.json({ limit: '8mb' }))
app.use(cookieParser());
app.use('/uploads', express.static(uploadsDir, {
    index: false,
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

const query = (sql, values) => new Promise((resolve, reject) => {
    db.query(sql, values, (err, result) => err ? reject(err) : resolve(result));
});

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
    handler(req).then((result) => res.json(result)).catch(next);
};

// app.use(session({
//     secret: 'secret',
//     resave: false,
//     saveUninitialized: false,
//     cookie: {
//         secure: false,
//         maxAge: 1000 * 60 * 60 *24
//     }
// }))

// app.get('/', (req, res)=>{
//     if (req.session.role){
//         return res.json({valid: true, role: req.session.role})

//     } else {
//         return res.json({valid: false })
//     }
// })

// app.post('/signup', (req, res) => {
//     const sql = "INSERT INTO login (`name`, `email`, `password`) VALUES (?)";
//     const values = [
//         req.body.name,
//         req.body.email,
//         req.body.password
//     ]
//     db.query(sql, [values], (err, data) => {
//         if(err) {
//             return res.json("Error");
//         }
//         return res.json(data);
//     } )
// } )



// app.get("/", (req, res)=> {
//     const sql = "SELECT  * FROM login";
//     db.query(sql, (err, result) =>{
//         if(err) return res.json({Message: "error inside"});
//         return res.json(result);     
//     })
// } )





// app.get('/logout', (req, res ) => {
//     req.session.destroy();
//     return res.json("success")
// })

//Хоол нэмэх хэсэг

app.get("/", route(() => query("SELECT * FROM food")));

app.get('/read/:id', route(async (req) => {
    return query("SELECT * FROM food WHERE ID = ?", [parseId(req.params.id)]);
}));

// The write routes below have no login check: do not expose this server publicly before adding one.
app.post('/food', route(async (req) => {
    const food = parseFood(req.body);
    const sql = "INSERT INTO food (`productName`,`price`,`description`,`productType`, `productImage`) VALUES (?)";
    return writeWithImage(req.body.image, (image) =>
        query(sql, [[food.name, food.price, food.description, food.type, image]]));
}));

app.put('/update/:id', route(async (req) => {
    const id = parseId(req.params.id);
    const food = parseFood(req.body);
    const sql = 'UPDATE food SET `productName`=?, `Price`=?, `productType`=?, `Description`=?, `productImage`=? WHERE ID=?';
    return writeWithImage(req.body.image, async (image) =>
        requireRow(await query(sql, [food.name, food.price, food.type, food.description, image, id])));
}));

app.delete('/delete/:id', route(async (req) => {
    return requireRow(await query("DELETE FROM food WHERE ID = ?", [parseId(req.params.id)]));
}));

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
