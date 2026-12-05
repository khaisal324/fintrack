# FinTrack — Finance Tracker dengan Preset Pengelolaan Uang

[![Live Demo](https://img.shields.io/badge/demo-live%20di%20GitHub%20Pages-178663)](https://khaisal324.github.io/fintrack/)
[![CI](https://github.com/khaisal324/fintrack/actions/workflows/ci.yml/badge.svg)](https://github.com/khaisal324/fintrack/actions/workflows/ci.yml)
[![Deploy](https://github.com/khaisal324/fintrack/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/khaisal324/fintrack/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-178663)](LICENSE)

Aplikasi pengelola keuangan pribadi (Bahasa Indonesia) yang tidak hanya **mencatat**,
tetapi juga **membimbing** cara mengalokasikan uang lewat preset pengelolaan uang
bawaan. Dibangun dengan React 19 + Vite + Tailwind CSS + Recharts.

**🔗 Coba langsung:** https://khaisal324.github.io/fintrack/

![Dashboard FinTrack](screenshots/dashboard.png)

---

## 🚀 Menjalankan Aplikasi

**Opsi 1 — Langsung coba di browser (tanpa install):**
👉 **https://khaisal324.github.io/fintrack/**

**Opsi 2 — Jalankan lokal:**

```bash
git clone https://github.com/khaisal324/fintrack.git
cd fintrack
npm install
npm run dev
```

Buka **http://localhost:5173** di browser.

Perintah lain:

| Perintah | Fungsi |
|----------|--------|
| `npm run dev` | Server pengembangan (hot reload) |
| `npm run build` | Build produksi ke folder `dist/` |
| `npm run preview` | Menjalankan hasil build produksi |
| `npm run lint` | Linter (oxlint) |
| `npm test` | 89 pemeriksaan logika inti (perhitungan budget, preset, format) |
| `npm run test:ui` | 31 pemeriksaan UI end-to-end (butuh `npx playwright install chromium` dulu) |

> Data disimpan di **LocalStorage** browser — tidak ada server, tidak ada akun.
> Gunakan **Export JSON** secara berkala sebagai cadangan.

---

## 💰 Preset Pengelolaan Uang (Built-in)

| Preset | Tipe | Cara Kerja |
|--------|------|------------|
| **50/30/20 Rule** | Proporsional | 50% kebutuhan · 30% keinginan · 20% tabungan & investasi. Metode paling populer. |
| **70/20/10 Rule** | Proporsional | 70% kebutuhan · 20% keinginan · 10% tabungan. Lebih longgar untuk pemula. |
| **Zero-Based Budgeting** | Alokasi Nol | Semua rupiah dialokasikan manual per kategori sampai sisa nol. |
| **Envelope Method** | Amplop Digital | Tiap kategori punya amplop (limit) sendiri; otomatis memperingatkan saat lewat. |
| **Pay Yourself First** | Tabung Duluan | Tabung lebih dulu di awal bulan; sisanya untuk operasional. Rasio tabungan bisa diatur. |
| **Preset Kustom** | Proporsional | Buat rasio sendiri (mis. 60/25/15) via tombol "+ Preset Kustom". |

### Cara kerja perhitungan

```
Pemasukan bulan berjalan
        │
        ├── [Preset proporsional]  → grup Kebutuhan / Keinginan / Tabungan
        │                            dibagi persentase (dapat diedit user)
        ├── [Envelope / Zero-Based] → limit diambil dari tab "Budget Kategori"
        └── [Pay Yourself First]    → tabungan % configurable, sisanya needs/wants
                │
                ▼
        Limit per kategori (dibagi rata, tanpa bocor pembulatan)
                │
                ▼
        Progress bar + peringatan (hijau <85% · amber ≥85% · merah over)
```

Limit manual yang kamu tetapkan di tab **Budget Kategori** selalu diprioritaskan; sisa
porsional dari preset dibagi ke kategori lain dalam grup yang sama.

---

## ✨ Fitur

- **Dashboard** — saldo, pemasukan/pengeluaran bulan ini, sisa budget, alokasi per pos, peringkat kategori, progres target tabungan
- **Transaksi** — tambah / edit / hapus, pencarian, filter tipe & kategori, dikelompokkan per tanggal
- **Preset Budget** — 5 preset bawaan + preset kustom, rasio bisa diedit (total selalu dijaga 100%)
- **Budget Kategori** — limit per kategori (amplop), progress bar, peringatan over-budget
- **Laporan** — tren arus kas 6 bulan (bar chart), komposisi pengeluaran (donut), pos budget, saldo bersih (line), export CSV/JSON, import JSON
- **Target Tabungan** — sinking fund dengan progres, deadline, dan catatan
- **Lain-lain** — dark mode, navigasi bulan, responsif mobile-first, shortcut `Ctrl+K`, data contoh 6 bulan

---

## 📁 Struktur Project

```
finance-tracker/
├── index.html
├── vite.config.js
├── tailwind.config.js
├── .github/workflows/
│   ├── ci.yml               # lint + test + build otomatis tiap push
│   └── deploy-pages.yml     # deploy otomatis ke GitHub Pages
├── scripts/
│   ├── audit-check.mjs      # 89 test logika inti
│   └── ui-test.mjs          # 31 test UI end-to-end
├── screenshots/
└── src/
    ├── main.jsx
    ├── App.jsx              # orchestrator tab + routing + ekspor/impor
    ├── index.css
    ├── hooks/
    │   └── useFinance.js    # state global, LocalStorage, tema
    ├── lib/
    │   ├── presets.js       # kategori + 5 preset bawaan
    │   ├── budget.js        # mesin perhitungan alokasi
    │   ├── format.js        # format Rupiah, tanggal, bulan
    │   ├── storage.js       # LocalStorage, export/import JSON
    │   └── seed.js          # data contoh 6 bulan
    └── components/
        ├── Layout.jsx       # sidebar, header, nav mobile
        ├── Dashboard.jsx
        ├── TransactionList.jsx
        ├── TransactionModal.jsx
        ├── PresetManager.jsx
        ├── BudgetPanel.jsx
        ├── Reports.jsx      # chart Recharts
        ├── Goals.jsx
        └── ui.jsx           # Card, Button, Modal, ProgressBar, dll.
```

---

## 🧮 Model Data (LocalStorage `ft_state_v1`)

```jsonc
{
  "transactions": [{ "id": "...", "type": "income|expense", "amount": 0,
                     "categoryId": "makanan", "date": "2026-12-05", "note": "..." }],
  "budgets":     { "makanan": 3000000 },        // limit per kategori
  "goals":       [{ "id": "...", "name": "...", "target": 0, "saved": 0, "deadline": "..." }],
  "customPresets": [{ "id": "...", "name": "...", "ratios": { "needs": 50, "wants": 30, "savings": 20 } }],
  "activePresetId": "rule-503020",
  "presetConfigs": { "rule-503020": { "needs": 44, "wants": 26, "savings": 30 } }
}
```

---

## ⚠️ Batasan yang Diketahui

- **Tanpa sinkronisasi** — data hanya ada di browser ini; jelaskan cookie/storage akan menghapus data.
- **Tanpa autentikasi** — aplikasi single-user, tidak ada multi-device.
- **Belum ada recurensi** — transaksi bulanan (sewa, langganan) harus dicatat manual.
- **Preset proporsional membagi rata** antar kategori dalam satu grup, kecuali kamu menetapkan limit manual.
- **Bundle ~770 KB** (gzip ~221 KB) karena Recharts; belum di-code-split.
- Input tanggal pada Target Tabungan masih memakai `date` native — perilaku berbeda per browser.

---

## 📜 Lisensi

MIT — lihat [LICENSE](LICENSE).

Dibuat oleh [Khaisal Pratama](https://github.com/khaisal324).
