# DMEWIS Frontend

Antarmuka web **Disaster Monitoring and Early Warning Information System (DMEWIS)** — Kelompok 12, RPL 2026.  
Penanggung jawab: **Anggota D (Pengembang Frontend dan UI/UX)**.

## Teknologi
- HTML5 + CSS3 responsif (komputer & ponsel, NFR-09)
- Vanilla JavaScript ES Modules (`frontend/js/`) tanpa langkah build tambahan
- **Leaflet 1.9.4** + OpenStreetMap untuk peta digital interaktif & pemilih koordinat
- **Chart.js 4.4.7** untuk visualisasi grafik dashboard

## Struktur Modul
```text
frontend/
├── index.html                  # Shell SPA & pustaka Leaflet / Chart.js
├── css/
│   └── styles.css              # Tata letak responsif, tema, komponen UI
└── js/
    ├── app.js                  # Registrasi rute, navigasi per peran, bootstrap sesi
    ├── api.js                  # Klien HTTP (CSRF token, cookie sesi, 401, unduh berkas)
    ├── router.js               # Router hash dengan penjaga akses RBAC (FR-04)
    ├── state.js                # State sesi pengguna, cache master, peringatan aktif
    ├── utils.js                # Pembuat DOM aman anti-XSS (textContent), format WIB, modal
    ├── components/
    │   └── ui.js               # Banner peringatan aktif, dropdown wilayah/master, field form
    └── pages/
        ├── beranda.js          # Beranda publik & notifikasi peringatan aktif (FR-30)
        ├── login.js            # Halaman masuk (FR-01)
        ├── dashboard.js        # Dashboard statistik & grafik Chart.js (FR-21..25)
        ├── peta.js             # Peta digital Leaflet & filter (FR-17..20)
        ├── kejadian.js         # Daftar, detail, tambah/ubah, verifikasi, hapus, impor CSV
        ├── riwayat.js          # Riwayat kejadian terverifikasi berhalaman (FR-32)
        ├── peringatan.js       # Pengelolaan draf, penerbitan, pencabutan, riwayat (FR-26..31)
        ├── laporan.js          # Pratinjau laporan & unduhan PDF/Excel (FR-33..35)
        ├── pengguna.js         # Pengelolaan akun pengguna (FR-03, Admin)
        ├── master.js           # Pengelolaan jenis bencana, tingkat, wilayah (FR-05..07, Admin)
        └── log.js              # Audit log aktivitas (FR-36..37, Admin)
```

## Cara Menjalankan
Frontend dilayani langsung oleh server Django pada origin yang sama (`http://127.0.0.1:8000/`):

```bash
python manage.py runserver
```

Lalu buka `http://127.0.0.1:8000/` di peramban (Chrome, Firefox, atau Edge).

## Catatan Keamanan (NFR-03)
- Seluruh teks dari API dirender menggunakan `textContent` (melalui utilitas `el()`), termasuk isi popup Leaflet, untuk mencegah serangan XSS.
- Setiap permintaan ubah/tambah/hapus menyertakan header `X-CSRFToken` dan cookie sesi `HttpOnly`/`SameSite=Lax`.
- Penjaga rute di frontend (`router.js`) memblokir halaman terproteksi saat belum masuk atau saat peran tidak sesuai, melengkapi validasi RBAC di sisi server.
