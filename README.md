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

## Video promo
Video promo 19 detik dibuat dengan [givemotion](https://github.com/givemotion/givemotion).
- Sumber: `video/promo.html` (blok kursor di `video/blocks/`)
- Hasil render: `video/out/promo.mp4` (1920×1080, 30 fps)
- Render ulang: `npx givemotion render video/promo.html -o video/out/promo.mp4 --motion-blur auto`
