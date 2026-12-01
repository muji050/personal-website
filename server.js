import express from "express";
import nodemailer from "nodemailer";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Baca variabel dari file .env (kalau ada). Fitur bawaan Node.js >= 20.12.
try { process.loadEnvFile(); } catch { /* .env tidak wajib */ }

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "messages.json");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // agar req.ip benar di belakang proxy hosting (Hostinger, dll.)
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(__dirname, "public")));

// ---------- Email (opsional) ----------
const mailer = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 465,
      secure: (Number(process.env.SMTP_PORT) || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

// ---------- Rate limit sederhana: maks 5 pesan / 15 menit per IP ----------
const WINDOW_MS = 15 * 60 * 1000;
const MAX_HITS = 5;
const hits = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const recent = (hits.get(req.ip) || []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    return res.status(429).json({ ok: false, error: "Terlalu banyak pesan. Coba lagi nanti." });
  }
  recent.push(now);
  hits.set(req.ip, recent);
  next();
}

// ---------- Validasi ----------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function validate(body) {
  const str = v => (typeof v === "string" ? v.trim() : "");
  const data = {
    name: str(body.name).slice(0, 100),
    email: str(body.email).slice(0, 200),
    subject: str(body.subject).slice(0, 200),
    message: str(body.message).slice(0, 5000),
  };
  const errors = {};
  if (!data.name) errors.name = "Nama wajib diisi.";
  if (!data.email) errors.email = "Email wajib diisi.";
  else if (!EMAIL_RE.test(data.email)) errors.email = "Format email tidak valid.";
  if (data.message.length < 10) errors.message = "Pesan minimal 10 karakter.";
  return { data, errors };
}

// ---------- Simpan pesan ke data/messages.json (antre agar tidak bentrok) ----------
let writeQueue = Promise.resolve();
function saveMessage(entry) {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    let list = [];
    try { list = JSON.parse(await fs.readFile(DATA_FILE, "utf8")); } catch { /* file belum ada */ }
    list.push(entry);
    await fs.writeFile(DATA_FILE, JSON.stringify(list, null, 2));
  });
  return writeQueue;
}

// ---------- Routes ----------
app.get("/api/health", (req, res) => res.json({ ok: true }));

app.post("/api/contact", rateLimit, async (req, res) => {
  const body = req.body || {};

  // Honeypot: field tersembunyi yang hanya diisi bot
  if (body.website) return res.json({ ok: true });

  const { data, errors } = validate(body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ ok: false, errors });
  }

  const entry = { ...data, ip: req.ip, receivedAt: new Date().toISOString() };

  try {
    await saveMessage(entry);
  } catch (err) {
    console.error("Gagal menyimpan pesan:", err);
    return res.status(500).json({ ok: false, error: "Server sedang bermasalah. Coba lagi nanti." });
  }

  if (mailer) {
    try {
      await mailer.sendMail({
        from: `"Website" <${process.env.SMTP_USER}>`,
        to: process.env.CONTACT_TO || process.env.SMTP_USER,
        replyTo: `"${data.name.replace(/"/g, "")}" <${data.email}>`,
        subject: `[Website] ${data.subject || `Pesan dari ${data.name}`}`,
        text: `${data.message}\n\n— ${data.name} (${data.email})`,
      });
    } catch (err) {
      // Pesan sudah tersimpan, jadi tetap balas sukses; catat errornya saja.
      console.error("Gagal mengirim email:", err.message);
    }
  }

  res.json({ ok: true });
});

app.use("/api", (req, res) => res.status(404).json({ ok: false, error: "Not found" }));

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
  console.log(mailer ? "Email notifikasi: aktif" : "Email notifikasi: nonaktif (SMTP belum diatur di .env)");
});
