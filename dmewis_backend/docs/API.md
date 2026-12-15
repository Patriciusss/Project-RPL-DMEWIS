# Dokumentasi API DMEWIS

Basis URL: `/api/` - format JSON (UTF-8). Waktu memakai ISO 8601 (`2026-12-08T07:00:00+07:00`;
tanpa zona dianggap WIB). Pesan galat berbahasa Indonesia.

## 1. Konvensi

### Autentikasi dan CSRF (sesi cookie)
1. `GET /api/auth/csrf/` -> cookie `csrftoken` + `{"csrfToken": "..."}`.
2. `POST /api/auth/login/` dengan header `X-CSRFToken: <token>`. Cookie `sessionid` dipasang peramban.
3. Setiap `POST/PUT/PATCH/DELETE` wajib menyertakan header `X-CSRFToken` (nilainya dari cookie `csrftoken`;
   **token baru dikembalikan oleh login**, baca ulang cookie setelah login).
4. Frontend sebaiknya satu origin dengan backend. Bila beda origin, isi `CSRF_TRUSTED_ORIGINS` dan gunakan `credentials: "include"`.

```js
await fetch("/api/auth/csrf/");
const csrf = () => document.cookie.match(/csrftoken=([^;]+)/)[1];
await fetch("/api/auth/login/", {method:"POST", credentials:"include",
  headers:{"Content-Type":"application/json","X-CSRFToken":csrf()},
  body: JSON.stringify({nama_pengguna:"admin", kata_sandi:"admin12345"})});
```

### Status HTTP
| Kode | Arti |
|---|---|
| 200/201/204 | Berhasil / dibuat / dihapus |
| 400 | Validasi gagal. Isi: `{"nama_isian": ["pesan", ...]}` atau `{"detail": "..."}` |
| 401 | Belum login / sesi habis -> arahkan ke halaman login |
| 403 | Login tetapi peran tidak berhak, atau token CSRF salah |
| 404 | Tidak ada / tidak boleh dilihat (mis. kejadian belum terverifikasi bagi publik) |
| 409 | Konflik aturan bisnis (hapus data yang dipakai, status tidak sesuai alur) |

### Paginasi
Endpoint daftar berhalaman: `?page=2&ukuran=20` (maks 100) -> `{"count","next","previous","results":[...]}`.
Daftar data master, peta, dan `peringatan/aktif` tidak berhalaman.

### Hak akses
| Pengguna | Dapat |
|---|---|
| Publik | Baca kejadian terverifikasi, peta, dashboard, riwayat, peringatan aktif, data master |
| Petugas | + kelola/verifikasi/impor kejadian, buat & ubah draf peringatan, laporan |
| Administrator | + hapus kejadian, terbit/cabut peringatan, data master, akun, log |

## 2. Autentikasi dan pengguna
| Metode & URL | Akses | Keterangan |
|---|---|---|
| GET `/auth/csrf/` | semua | Pasang cookie CSRF |
| POST `/auth/login/` | semua | `{nama_pengguna, kata_sandi}` -> `{id, nama_pengguna, nama_lengkap, peran, csrfToken}`; salah/nonaktif -> 401 |
| POST `/auth/logout/` | semua | Akhiri sesi |
| GET `/auth/me/` | login | Data pengguna aktif (401 bila belum login) |
| GET/POST `/pengguna/`, GET/PUT/PATCH `/pengguna/{id}/` | admin | Field: `nama_pengguna, kata_sandi (tulis saja, min 8), nama_lengkap, peran (administrator/petugas), status_aktif`. Tidak ada DELETE: nonaktifkan dengan `status_aktif:false` |

## 3. Data master (baca: semua; tulis: admin)
`/jenis-bencana/` `{id, nama, deskripsi}` | `/tingkat-kejadian/` `{id, nama, urutan, kode_warna "#RRGGBB"}` |
`/wilayah/` `{id, nama, jenis_wilayah "provinsi"|"kabupaten_kota", induk_wilayah, induk_nama}`
(filter `?jenis_wilayah=`, `?induk=`). Metode: GET list, POST, GET/PUT/PATCH/DELETE `/{id}/`.
Hapus data yang dipakai -> **409** `{"detail": "Data tidak dapat dihapus karena masih dipakai..."}`.

## 4. Kejadian
`/kejadian/` - GET list (semua), POST (petugas/admin), GET/PUT/PATCH `/{id}/`, DELETE `/{id}/` (admin, **hapus logis**).

Body tulis:
```json
{"jenis": 1, "tingkat": 3, "wilayah": 11, "judul": "Banjir ...", "deskripsi": "...",
 "waktu_kejadian": "2026-12-08T07:00:00+07:00", "lintang": -5.15, "bujur": 119.43, "sumber": "BPBD"}
```
Wajib: jenis, tingkat, wilayah, judul, deskripsi, waktu_kejadian, lintang (-90..90), bujur (-180..180).
Waktu tidak boleh di masa depan. `sumber` opsional. Kejadian baru berstatus `belum_diverifikasi`.

Respons menambahkan: `jenis_nama, tingkat_nama, tingkat_warna, wilayah_nama, provinsi_nama, status_verifikasi,
dibuat_oleh(_nama), diverifikasi_oleh, dibuat_pada`.

Filter list: `jenis, tingkat, wilayah (provinsi mencakup kab/kota-nya), tanggal_mulai, tanggal_akhir (YYYY-MM-DD, inklusif),
q (judul/deskripsi), status_verifikasi (hanya berpengaruh bila login)`. Urutan: terbaru dahulu.

| URL | Akses | Keterangan |
|---|---|---|
| POST `/kejadian/{id}/verifikasi/` | petugas/admin | `belum_diverifikasi` -> `terverifikasi`; sudah terverifikasi -> 409 |
| POST `/kejadian/impor-csv/` | petugas/admin | multipart, field `berkas` (CSV UTF-8, maks 5 MB / 5.000 baris) |
| GET `/kejadian/templat-csv/` | petugas/admin | Unduh templat CSV |
| GET `/riwayat/` | semua | Kejadian **terverifikasi**, berhalaman, filter sama (FR-32) |
| GET `/peta/` | semua | GeoJSON `FeatureCollection` terverifikasi, tanpa paginasi (FR-17..20). Filter: jenis, tingkat, wilayah, tanggal_mulai, tanggal_akhir. `properties`: `id, judul, jenis, tingkat, warna, wilayah, waktu_kejadian, detail_url`. Koordinat GeoJSON = `[bujur, lintang]` |

Kolom CSV: `judul,jenis,tingkat,wilayah,waktu_kejadian,lintang,bujur,deskripsi[,sumber]` (jenis/tingkat/wilayah ditulis
**berdasarkan nama**, tidak peka huruf besar). Contoh: `database/contoh_impor_kejadian.csv`. Respons:
```json
{"total_baris": 10, "berhasil": 8, "gagal": 2,
 "kesalahan": [{"baris": 10, "alasan": "lintang: Lintang harus antara -90 dan 90."}]}
```
`baris` = nomor baris pada berkas (header = baris 1). Baris valid tetap tersimpan walau baris lain gagal.

## 5. Peringatan
`/peringatan/` - status: `draf -> diterbitkan -> dicabut | berakhir`.
Publik hanya melihat yang **aktif**; petugas/admin melihat semua (filter `?status=`, `?tingkat=`).

Body tulis:
```json
{"judul": "...", "isi": "...", "tingkat": 3, "wilayah": [11, 12], "kejadian": null,
 "berlaku_mulai": "2026-12-12T08:00:00+07:00", "berlaku_sampai": "2026-12-15T08:00:00+07:00"}
```
`wilayah` = daftar id (min. 1), `kejadian` opsional, `berlaku_sampai` harus setelah `berlaku_mulai`.
Respons memuat `wilayah_terdampak: [{id, nama}]`.

| URL | Akses | Keterangan |
|---|---|---|
| GET/POST `/peringatan/`, GET/PUT/PATCH `/peringatan/{id}/` | publik baca; petugas/admin tulis | Ubah hanya saat `draf` (selain itu 400) |
| GET `/peringatan/aktif/` | semua | Notifikasi beranda/dashboard (FR-30), terurut tingkat tertinggi |
| POST `/peringatan/{id}/terbitkan/` | admin | Hanya dari `draf` (409 bila bukan); 400 bila masa berlaku sudah lewat |
| POST `/peringatan/{id}/cabut/` | admin | Hanya dari `diterbitkan` (409 bila bukan) |

Peringatan terbit yang melewati `berlaku_sampai` otomatis menjadi `berakhir` saat data dibaca.

## 6. Dashboard
`GET /dashboard/` (semua) - hanya kejadian terverifikasi. Parameter opsional: `tanggal_mulai, tanggal_akhir, jenis, tingkat, wilayah`.
```json
{"total_kejadian": 41, "peringatan_aktif": 2,
 "per_tingkat": [{"id":1,"nama":"Rendah","warna":"#4CAF50","jumlah":6}],
 "per_jenis": [{"id":1,"nama":"Gempa Bumi","jumlah":9}],
 "per_wilayah": [{"id":11,"nama":"Kota Makassar","provinsi":"Sulawesi Selatan","jumlah":3}],
 "per_provinsi": [{"provinsi":"Sulawesi Selatan","jumlah":12}],
 "tren_bulanan": [{"periode":"2024-01","jumlah":1}],
 "tren_tahunan": [{"periode":"2024","jumlah":11}]}
```
`per_tingkat` dan `per_jenis` memuat semua master (jumlah 0 bila kosong). Bulan tanpa kejadian tidak muncul di tren (isi 0 di frontend bila perlu).

## 7. Laporan (petugas/admin)
Parameter: `tanggal_mulai*`, `tanggal_akhir*`, `wilayah` (id; kosong = semua; provinsi mencakup kab/kota-nya). Hanya kejadian terverifikasi.
- `GET /laporan/` -> pratinjau JSON `{wilayah, tanggal_mulai, tanggal_akhir, total, pesan, per_jenis, per_tingkat, daftar[], dibuat_pada}`.
  Tanpa data: 200 dengan `total: 0` dan `pesan`. Periode terbalik/kosong: 400.
- `GET /laporan/pdf/` (FR-34) dan `GET /laporan/excel/` (FR-35) -> berkas unduhan; tanpa data: 404 `{"detail": "..."}`.

## 8. Log aktivitas (admin)
`GET /log/` berhalaman. Filter: `pengguna (id), aksi, objek (awalan, mis. "kejadian"), q, tanggal_mulai, tanggal_akhir`.
Aksi: `tambah, ubah, hapus, verifikasi, terbit, cabut, impor`. `objek` berformat `tipe#id` (mis. `kejadian#12`).
