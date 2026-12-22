import mysql from 'mysql'
import { createApp } from './app.js';

const {
    DB_HOST = "localhost",
    DB_USER = "root",
    DB_PASSWORD = "",
    DB_NAME = "signup",
    HOST = "127.0.0.1",
    PORT = 8081,
    CORS_ORIGIN
} = process.env;

// A pool reconnects by itself when MySQL starts late or restarts
const db = mysql.createPool({
    host: DB_HOST,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME
})

const corsOrigins = CORS_ORIGIN
    ? CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
    : undefined;

createApp(db, { corsOrigins }).listen(PORT, HOST, () => {
    console.log(`Server: http://${HOST}:${PORT}`)
})
