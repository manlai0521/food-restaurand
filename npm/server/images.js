import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';

// PC дээр: uploads хавтас
export function diskImages(dir) {
    return {
        maxMegabytes: 5,
        save: async (name, type, bytes) => {
            await mkdir(dir, { recursive: true });
            await writeFile(path.join(dir, name), bytes, { flag: 'wx' });
        },
        remove: (name) => unlink(path.join(dir, name)),
        tidy: async () => {},
        serve: express.static(dir, { index: false }),
    };
}

// Онлайнд: мэдээллийн сан
export function databaseImages(db) {
    return {
        maxMegabytes: 3, // Vercel нэг хүсэлтэд 4.5 MB хүртэл авна, base64 нь гуравны нэгээр том
        save: (name, type, bytes) => db.saveImage({ name, type, bytes }),
        remove: (name) => db.removeImage(name),
        tidy: () => db.dropUnusedImages(),
        serve: async (req, res, next) => {
            try {
                const image = ['GET', 'HEAD'].includes(req.method) && await db.image(req.path.slice(1));
                if (!image) return next();
                // Нэр нь давтагдашгүй тул зураг хэзээ ч өөрчлөгдөхгүй: Vercel-ийн CDN-д үлдэж, санг дахин уншихгүй
                res.set({ 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable' });
                res.end(Buffer.from(image.bytes));
            } catch (err) {
                next(err);
            }
        },
    };
}
