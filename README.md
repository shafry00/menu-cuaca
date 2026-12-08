# Menu Kedai Kopi Senja

Aplikasi web statis yang menampilkan **3 rekomendasi menu berdasarkan cuaca**.
Menu dan harga adalah data dummy (`src/menu.js`).

## Cara pakai
Buka `index.html` di browser, atau jalankan server lokal:

```bash
python3 -m http.server 8000
```

Lalu buka http://localhost:8000.

## Cara kerja
- Cuaca diambil dari [Open-Meteo](https://open-meteo.com/) (tanpa API key) memakai lokasi browser.
  Jika lokasi ditolak, dipakai Jakarta sebagai default.
- Cuaca dipetakan ke 6 kondisi: cerah, panas, berawan, hujan, badai, dingin.
- Setiap menu punya skor 0–5 per kondisi (`weather` di `src/menu.js`). Aplikasi mengambil
  3 skor tertinggi (maks. 2 per kategori) dengan sedikit variasi harian.
- Kamu juga bisa memilih cuaca manual lewat tombol.

## Struktur
- `index.html` — halaman
- `src/menu.js` — data menu dummy
- `src/app.js` — logika cuaca & rekomendasi
- `src/style.css` — tampilan

## Login (Cloudflare Workers + D1)
- `/login/` — form login; `/admin/` — dashboard yang hanya bisa dibuka setelah login.
- `worker/index.js` — API `/api/login`, `/api/logout`, `/api/me`. Password disimpan sebagai hash
  PBKDF2-SHA256 + salt, sesi disimpan di D1 (token di cookie HttpOnly), dan login dibatasi
  5 kali gagal per 15 menit.
- `migrations/` — skema tabel & user awal (`kopisenja`). Buat user baru:
  `node scripts/hash-password.mjs <username> <password>`.

Setup (belum dijalankan di Cloudflare):
```bash
npx wrangler d1 create kopi-senja-db          # salin database_id ke wrangler.jsonc
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```
Tes lokal: `npm install && npm run db:migrate:local && npm run dev`.
