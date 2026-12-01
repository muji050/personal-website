# Mujibur Rohman — Personal Website

Website pribadi berisi profil, link, project, dan form kontak.
Frontend HTML/CSS/JS biasa, dilayani oleh server **Node.js + Express**.

## Struktur

```
public/          # file website (HTML, CSS, JS, foto)
server.js        # server Express + API form kontak
.env.example     # contoh konfigurasi (salin jadi .env)
data/            # pesan dari form tersimpan di sini (otomatis, tidak di-commit)
```

## Menjalankan secara lokal

Butuh Node.js 20.12 atau lebih baru.

```
npm install
npm run dev      # mode development (auto-restart saat file berubah)
npm start        # mode production
```

Buka http://localhost:3000

## Form kontak

Form mengirim ke `POST /api/contact`. Server akan:

1. memvalidasi input (nama, email, pesan minimal 10 karakter),
2. menolak spam lewat honeypot dan membatasi 5 pesan per 15 menit per IP,
3. menyimpan pesan ke `data/messages.json`,
4. mengirim email notifikasi kalau SMTP diatur di `.env` (opsional).

Untuk mengaktifkan email, salin `.env.example` menjadi `.env` lalu isi `SMTP_*`.

Kalau website dibuka tanpa server (misalnya sebagai file statis), form otomatis
membuka aplikasi email pengunjung (mailto).

## Deploy

Butuh hosting yang mendukung Node.js (misalnya Hostinger paket Business/Cloud,
Render, Railway, atau VPS). Perintah start: `npm start`. Atur variabel dari
`.env.example` di panel environment hosting.
