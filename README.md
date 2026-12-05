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

![Dashboard FinTrack saat masih kosong](screenshots/kosong.png)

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
| `npm test` | 106 pemeriksaan logika inti + 74 pemeriksaan sinkronisasi |
| `npm run test:logic` | 106 pemeriksaan logika inti (budget, preset, format, data awal) |
| `npm run test:sync` | 74 pemeriksaan merge, resolusi konflik, & akun baru |
| `npm run test:ui` | 55 pemeriksaan UI end-to-end (butuh `npx playwright install chromium` dulu) |
| `node scripts/account-e2e.mjs` | 21 pemeriksaan E2E akun sungguhan (butuh kredensial Supabase) |

> Data disimpan di **LocalStorage** browser — tidak ada server, tidak ada akun.
> Gunakan **Export JSON** secara berkala sebagai cadangan.

---

## 🔄 Sinkronisasi Lintas Perangkat

> **Status:** Siap diaktifkan — butuh setup Supabase ±5 menit (panduan: [`supabase/README.md`](supabase/README.md)).

Secara default FinTrack berjalan **mode lokal**: data tersimpan di browser dan **tidak**
berpindah ke perangkat lain. Dengan sinkronisasi aktif, **seluruh data** (transaksi,
budget per kategori, target tabungan, preset kustom, preset aktif) ikut tersinkron
otomatis antar perangkat.

**Arsitektur: Local-First.** Aplikasi **tetap berfungsi penuh tanpa internet dan tanpa
login** — sinkronisasi adalah lapisan tambahan, bukan prasyarat. Tidak ada "halaman putih"
kalau server mati.

### Cara menyelesaikan konflik

Sinkronisasi dilakukan **per-record**, bukan per-blob. Ini penting: kalau seluruh data
di-*overwrite*, transaksi yang kamu catat di HP saat PC sedang offline akan **hilang**.

| Mekanisme | Penjelasan |
|---|---|
| `updatedAt` | Setiap transaksi/target/preset punya timestamp; saat konflik, versi terbaru menang |
| Tombstone (`deletedAt`) | Penghapusan dicatat, bukan dihapus langsung — supaya delete tidak "di-resurrect" di perangkat lain |
| Merge per-key | Budget & konfigurasi preset digabung per kategori, bukan per dokumen |
| Push / Pull | Push debounce 1.5 dtk setelah perubahan lokal; pull saat focus, saat buka, polling 60 dtk, dan Realtime |
| Retry otomatis | Kalau gagal (offline), dikirim ulang otomatis begitu koneksi kembali |

### Mengaktifkan

```bash
# 1. Buat project di https://supabase.com/dashboard
# 2. Jalankan supabase/schema.sql di SQL Editor
# 3. Ambil URL + publishable key dari Dashboard → Connect, atau ⚙️ Settings → API Keys
# 4. Simpan sebagai GitHub Secret: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
git push origin main   # deploy otomatis
```

Untuk development lokal, buat `.env.local`:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

> **Key legacy** (`anon`, format `eyJ...`) juga didukung — pakai nama env var
> `VITE_SUPABASE_ANON_KEY` sebagai gantinya.

> 🔐 **Keamanan:** yang dipakai adalah **publishable** / **anon public** key — aman untuk
> app publik karena **Row Level Security** membatasi akses ke baris milik user sendiri.
> **Jangan pernah** menaruh `secret` / `service_role` key di frontend.

---

## 🧹 Data Awal Bersih & Manajemen Akun

### Aplikasi selalu mulai bersih

FinTrack **tidak pernah** memuat transaksi contoh secara otomatis. Instal baru
(atau akun baru) langsung menampilkan dashboard kosong dengan panel
**"Mulai dari nol"** — supaya data yang kamu lihat benar-benar data kamu.

Butuh data demo untuk bereksperimen? Klik **"Isi Data Contoh"** (di dashboard
kosong atau di **Pengaturan & Data**). Selama masih data contoh, muncul
peringatan kuning di dashboard.

> Akun yang sudah dibuat **sebelum** versi ini masih menyimpan data contoh lama
> di cloud. Klik **Pengaturan & Data → Hapus Semua Data** untuk mengosongkannya
> (sekarang ikut menghapus data di cloud, bukan hanya di perangkat).

### Menghapus akun

**Pengaturan & Data → Hapus Akun & Semua Data**, lalu:

1. **Tahap 1** — aplikasi menjelaskan 3 konsekuensi (data cloud, data lokal,
   akun dinonaktifkan).
2. **Tahap 2** — ketik **password akun** untuk konfirmasi. Password salah akan
   ditolak dan tidak ada yang terhapus.

Setelah berhasil: data di cloud dihapus, data di perangkat ini dihapus, akun
ditandai `deactivated_at` sehingga **login berikutnya ditolak**. Kamu bisa
mendaftar ulang dengan email yang sama untuk mulai dari nol.

> ⚠️ Baris akun di Supabase (`auth.users`) masih ada — menghapusnya sepenuhnya
> butuh service-role key yang memang tidak boleh ada di browser. Sisa akun bisa
> kamu hapus sendiri dari **Supabase Dashboard → Authentication → Users → Delete**.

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
├── supabase/
│   ├── schema.sql           # tabel profiles + RLS + realtime
│   └── README.md            # panduan setup sinkronisasi
├── scripts/
│   ├── audit-check.mjs      # 90 test logika inti
│   ├── sync-test.mjs        # 40 test merge & resolusi konflik
│   └── ui-test.mjs          # 40 test UI end-to-end
├── screenshots/
└── src/
    ├── main.jsx
    ├── App.jsx              # orchestrator tab + routing + ekspor/impor
    ├── index.css
    ├── hooks/
    │   ├── useFinance.js    # state global, LocalStorage, tema
    │   └── useSync.js       # mesin sinkronisasi (push/pull/realtime)
    ├── lib/
    │   ├── presets.js       # kategori + 5 preset bawaan
    │   ├── budget.js        # mesin perhitungan alokasi
    │   ├── merge.js         # resolusi konflik (merge per-record)
    │   ├── sync.js          # klien sinkronisasi Supabase
    │   ├── supabase.js      # inisialisasi klien + pesan error
    │   ├── selectors.js     # baca data dengan memperhitungkan tombstone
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
        ├── SyncBadge.jsx    # indikator status sinkron di header
        ├── SyncPanel.jsx    # panel login/sinkron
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

- **Sinkronisasi opsional** — aktif setelah setup Supabase (±5 menit, lihat `supabase/README.md`). Tanpa itu, data hanya ada di browser ini.
- **Project Supabase free tier bisa di-pause** setelah 7 hari tanpa aktivitas (app mengirim heartbeat harian untuk mencegahnya).
- **Belum ada backup otomatis di server** — Export JSON manual tetap jadi jaring pengaman.
- **Tanpa autentikasi** — aplikasi single-user, tidak ada multi-device.
- **Belum ada recurensi** — transaksi bulanan (sewa, langganan) harus dicatat manual.
- **Preset proporsional membagi rata** antar kategori dalam satu grup, kecuali kamu menetapkan limit manual.
- **Bundle ~770 KB** (gzip ~221 KB) karena Recharts; belum di-code-split.
- Input tanggal pada Target Tabungan masih memakai `date` native — perilaku berbeda per browser.

---

## 📜 Lisensi

MIT — lihat [LICENSE](LICENSE).

Dibuat oleh [Khaisal Pratama](https://github.com/khaisal324).
