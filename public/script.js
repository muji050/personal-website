// ============ KONFIGURASI ============
// Form dikirim ke server Node.js (server.js). Kalau server tidak ada
// (misalnya website dibuka sebagai file statis), form membuka aplikasi email (mailto).
const API_URL = "/api/contact";
const MY_EMAIL = "burrohman@gmail.com";
// ====================================

// Tahun di footer
document.getElementById("year").textContent = new Date().getFullYear();

// Tema terang/gelap (disimpan di localStorage)
const root = document.documentElement;
const savedTheme = localStorage.getItem("theme") ||
  (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
root.dataset.theme = savedTheme;
document.querySelector(".theme-toggle").addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
});

// Menu mobile
const toggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
toggle.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
});
navLinks.querySelectorAll("a").forEach(a =>
  a.addEventListener("click", () => {
    navLinks.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  })
);

// Highlight menu aktif saat scroll
const sections = document.querySelectorAll("main section");
const menuLinks = document.querySelectorAll(".nav-links a");
const sectionObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      menuLinks.forEach(l =>
        l.classList.toggle("active", l.getAttribute("href") === "#" + entry.target.id)
      );
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
sections.forEach(s => sectionObserver.observe(s));

// Animasi muncul saat scroll
const revealEls = document.querySelectorAll(".section-title, .link-card, .project-card, .contact-wrap");
revealEls.forEach(el => el.classList.add("reveal"));
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });
revealEls.forEach(el => revealObserver.observe(el));

// Filter project
const filterButtons = document.querySelectorAll(".filter");
const projects = document.querySelectorAll(".project-card");
filterButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    filterButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const f = btn.dataset.filter;
    projects.forEach(p =>
      p.classList.toggle("hidden", f !== "all" && p.dataset.category !== f)
    );
  });
});

// Contact form
const form = document.getElementById("contact-form");
const statusEl = form.querySelector(".form-status");

function setError(input, msg) {
  const field = input.closest(".field");
  field.classList.toggle("invalid", !!msg);
  field.querySelector(".error").textContent = msg || "";
  return !msg;
}

function validate() {
  const { name, email, message } = form.elements;
  let ok = true;
  ok = setError(name, name.value.trim() ? "" : "Nama wajib diisi.") && ok;
  ok = setError(email,
    !email.value.trim() ? "Email wajib diisi." :
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value) ? "Format email tidak valid." : ""
  ) && ok;
  ok = setError(message,
    message.value.trim().length < 10 ? "Pesan minimal 10 karakter." : ""
  ) && ok;
  return ok;
}

form.addEventListener("input", e => {
  if (e.target.closest(".field.invalid")) validate();
});

form.addEventListener("submit", async e => {
  e.preventDefault();
  statusEl.className = "form-status";
  statusEl.textContent = "";
  if (!validate()) return;

  const data = Object.fromEntries(new FormData(form));
  const btn = form.querySelector("button[type=submit]");

  const openMailto = () => {
    const subject = encodeURIComponent(data.subject || `Pesan dari ${data.name}`);
    const body = encodeURIComponent(`${data.message}\n\n— ${data.name} (${data.email})`);
    window.location.href = `mailto:${MY_EMAIL}?subject=${subject}&body=${body}`;
    statusEl.textContent = "Membuka aplikasi email kamu...";
    statusEl.classList.add("success");
  };

  btn.disabled = true;
  btn.textContent = "Mengirim...";
  try {
    let res;
    try {
      res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
    } catch {
      return openMailto(); // tidak ada server sama sekali
    }
    // Hosting statis (tanpa Node.js) biasanya membalas 404/405
    if (res.status === 404 || res.status === 405) return openMailto();

    const result = await res.json().catch(() => ({}));
    if (res.ok && result.ok) {
      form.reset();
      statusEl.textContent = "Terima kasih! Pesanmu sudah terkirim. ✅";
      statusEl.classList.add("success");
    } else if (result.errors) {
      for (const [field, msg] of Object.entries(result.errors)) {
        if (form.elements[field]) setError(form.elements[field], msg);
      }
    } else {
      statusEl.textContent = result.error || "Gagal mengirim. Coba lagi atau email saya langsung.";
      statusEl.classList.add("fail");
    }
  } finally {
    btn.disabled = false;
    btn.textContent = "Kirim Pesan";
  }
});
