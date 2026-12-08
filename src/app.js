(function () {
  "use strict";

  // Kondisi cuaca yang dikenali aplikasi.
  const CONDITIONS = {
    cerah:   { label: "Cerah",   icon: "☀️", mood: "yang segar",
               reason: "Langit cerah — menu dingin dan segar paling pas." },
    panas:   { label: "Panas",   icon: "🥵", mood: "yang dingin",
               reason: "Lagi terik banget. Yang dingin-dingin bikin adem." },
    berawan: { label: "Berawan", icon: "☁️", mood: "yang santai",
               reason: "Cuaca teduh — enak untuk menu apa saja, dari kopi sampai camilan." },
    hujan:   { label: "Hujan",   icon: "🌧️", mood: "yang hangat",
               reason: "Lagi hujan — yang hangat dan mengenyangkan paling cocok." },
    badai:   { label: "Badai",   icon: "⛈️", mood: "yang menghangatkan",
               reason: "Cuaca ekstrem. Berteduh dulu, pesan yang hangat." },
    dingin:  { label: "Dingin",  icon: "🥶", mood: "yang menghangatkan",
               reason: "Udara dingin — minuman dan makanan hangat jadi pilihan utama." }
  };

  const DINO_SAY = {"cerah": "Rawr! Cerah nih, es kopi enak banget!", "panas": "Panas banget! Aku mau yang dingin-dingin.", "berawan": "Teduh ya. Santai dulu sambil ngopi.", "hujan": "Hujan… aku mau yang hangat-hangat.", "badai": "Ada petir! Aku sembunyi dulu di sini.", "dingin": "Brrr dingin! Peluk aku pakai cokelat panas."};

  const rupiah = (n) => "Rp " + n.toLocaleString("id-ID");
  const $ = (id) => document.getElementById(id);

  // WMO weather code (Open-Meteo) + suhu -> kondisi aplikasi.
  function classify(code, temp) {
    if (code >= 95) return "badai";
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "hujan";
    if (temp >= 32) return "panas";
    if (temp <= 20) return "dingin";
    if (code === 0 || code === 1) return "cerah";
    return "berawan";
  }

  // Pilih 3 menu: urut skor, maksimal 2 per kategori.
  function recommend(cond) {
    const seed = new Date().toDateString(); // variasi harian yang stabil
    const jitter = (id) => {
      let h = 0; const s = seed + id;
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000;
      return h / 1000 * 0.9; // < 1 poin, hanya memecah skor seri
    };
    const ranked = window.MENU
      .map((m) => ({ m, score: m.weather[cond] + jitter(m.id) }))
      .sort((a, b) => b.score - a.score);

    const picks = [];
    const count = {};
    for (const { m } of ranked) {
      if ((count[m.kategori] || 0) >= 2) continue;
      picks.push(m); count[m.kategori] = (count[m.kategori] || 0) + 1;
      if (picks.length === 3) break;
    }
    return picks;
  }

  function cardHTML(m, rank) {
    return `<article class="card">
      ${rank ? `<span class="rank">${rank}</span>` : ""}
      <div class="emoji" aria-hidden="true">${m.emoji}</div>
      <h3>${m.nama}</h3>
      <p>${m.desk}</p>
      <span class="tag">${m.kategori}</span>
      <div class="price">${rupiah(m.harga)}</div>
    </article>`;
  }

  function render(cond, meta) {
    const c = CONDITIONS[cond];
    document.body.dataset.weather = cond;
    $("w-icon").textContent = c.icon;
    $("w-label").textContent = c.label;
    $("w-meta").textContent = meta || "Dipilih manual";
    $("headline-mood").textContent = c.mood + "?";
    $("rec-reason").textContent = c.reason;
    $("dino-say").textContent = DINO_SAY[cond];
    $("recommendations").innerHTML = recommend(cond).map((m, i) => cardHTML(m, i + 1)).join("");
    document.querySelectorAll("#picker-buttons .chip").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.cond === cond)));
  }

  // ---- Cuaca live (Open-Meteo, tanpa API key)
  async function fetchWeather(lat, lon) {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
      "&current=temperature_2m,weather_code&timezone=auto";
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const { current } = await res.json();
    return { temp: current.temperature_2m, code: current.weather_code };
  }

  async function useLocation(lat, lon, placeLabel) {
    $("w-label").textContent = "Mengecek cuaca…";
    try {
      const { temp, code } = await fetchWeather(lat, lon);
      render(classify(code, temp), Math.round(temp) + "°C · " + placeLabel);
    } catch (e) {
      render("berawan", "Gagal mengambil cuaca — pilih manual di bawah.");
    }
  }

  function locate() {
    if (!navigator.geolocation) {
      useLocation(-6.2088, 106.8456, "Jakarta (default)"); return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => useLocation(p.coords.latitude, p.coords.longitude, "lokasimu"),
      () => useLocation(-6.2088, 106.8456, "Jakarta (default, lokasi tidak diizinkan)"),
      { timeout: 8000 }
    );
  }

  // ---- Daftar semua menu + filter
  function renderAll(filter) {
    const list = window.MENU.filter((m) => filter === "Semua" || m.kategori === filter);
    $("all-menu").innerHTML = list.map((m) => cardHTML(m)).join("");
    document.querySelectorAll("#filters .chip").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.f === filter)));
  }

  function init() {
    $("picker-buttons").innerHTML = Object.keys(CONDITIONS).map((k) =>
      `<button type="button" class="chip" data-cond="${k}" aria-pressed="false">${CONDITIONS[k].icon} ${CONDITIONS[k].label}</button>`).join("");
    $("picker-buttons").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cond]"); if (b) render(b.dataset.cond);
    });

    const cats = ["Semua", ...new Set(window.MENU.map((m) => m.kategori))];
    $("filters").innerHTML = cats.map((c) =>
      `<button type="button" class="chip" data-f="${c}" aria-pressed="false">${c}</button>`).join("");
    $("filters").addEventListener("click", (e) => {
      const b = e.target.closest("[data-f]"); if (b) renderAll(b.dataset.f);
    });
    renderAll("Semua");

    $("btn-locate").addEventListener("click", locate);
    render("berawan", "Menunggu data cuaca…");
    locate();
  }

  init();
})();
