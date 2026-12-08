// Membuat SQL INSERT user dengan password ter-hash (PBKDF2-SHA256, sama dengan worker).
// Pakai: node scripts/hash-password.mjs <username> <password> > migrations/0002_seed_user.sql
import { webcrypto as crypto } from "node:crypto";
const [username, password] = process.argv.slice(2);
if (!username || !password) { console.error("Pemakaian: node scripts/hash-password.mjs <username> <password>"); process.exit(1); }
const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const hash = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 }, key, 256));
const b64 = (u) => Buffer.from(u).toString("base64");
console.log(`INSERT INTO users (username, password_salt, password_hash) VALUES ('${username.replace(/'/g, "''")}', '${b64(salt)}', '${b64(hash)}');`);
