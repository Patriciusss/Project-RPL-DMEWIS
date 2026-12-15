# DMEWIS Backend

Backend **Disaster Monitoring and Early Warning Information System** (Kelompok 12, RPL 2026).
Django 5.2 + Django REST Framework + PostgreSQL/PostGIS. Penanggung jawab: Anggota C.

## Prasyarat
- Python 3.10+
- PostgreSQL 14+ dengan **PostGIS** (pada Windows: pasang lewat Stack Builder -> *Spatial Extensions*)
- Pengguna basis data yang boleh menjalankan `CREATE EXTENSION postgis` (mis. `postgres`)

Tidak memerlukan GDAL/GeoDjango: kolom geometri ditangani langsung dengan fungsi SQL PostGIS.

## Instalasi
```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env               # lalu isi DB_USER, DB_PASSWORD, dll.
createdb dmewis                    # atau lewat pgAdmin

python manage.py migrate           # memuat database/schema.sql + tabel sesi Django
psql -U postgres -d dmewis -f database/seed.sql   # data simulasi (opsional)
python manage.py runserver
```
Skema tabel **tidak dibuat oleh Django** melainkan dimuat dari `database/schema.sql` (milik Anggota B);
model Django bersifat `managed = False` agar selalu sama dengan ERD. Jika skema sudah dimuat manual
lewat `psql`, `migrate` akan melewati langkah itu. **Perubahan skema harus dikabarkan ke seluruh anggota.**

API tersedia di `http://127.0.0.1:8000/api/` (halaman telusur DRF aktif saat `DJANGO_DEBUG=1`).
Dokumentasi endpoint: [`docs/API.md`](docs/API.md).

## Akun demo (dari seed.sql)
| Pengguna | Kata sandi | Peran |
|---|---|---|
| admin | admin12345 | administrator |
| petugas1, petugas2 | petugas12345 | petugas |

## Struktur modul
```
config/            settings, urls
apps/common/       izin (RBAC), pagination, penangan galat, field PostGIS, mixin log
apps/accounts/     FR-01..04  login, logout, pengelolaan akun
apps/master/       FR-05..07  jenis bencana, tingkat kejadian, wilayah
apps/kejadian/     FR-08..16, 17..20, 32  kejadian, verifikasi, impor CSV, peta (GeoJSON), riwayat
apps/peringatan/   FR-26..31  draf, terbit, cabut, kedaluwarsa otomatis
apps/dashboard/    FR-21..25  statistik & tren
apps/laporan/      FR-33..35  laporan + PDF/Excel
apps/logs/         FR-36..37  log aktivitas
database/          schema.sql, seed.sql, contoh_impor_kejadian.csv
tests/             tes otomatis (dipetakan ke TC-xx)
```

## Menjalankan tes
```bash
python manage.py test tests
```
Django membuat basis data `test_<DB_NAME>` sementara (butuh hak membuat DB & ekstensi). Nama tiap tes memuat
nomor TC pada dokumen test case, sehingga hasilnya dapat dijadikan bukti pada test report.

## Perintah tambahan
```bash
python manage.py buat_data_uji --jumlah 1000   # 1.000 kejadian untuk NFR-05/06/07/08
python manage.py buat_data_uji --hapus         # bersihkan data uji tersebut
python manage.py kedaluwarsa_peringatan        # opsional (status juga diperbarui otomatis saat dibaca)
```

## Pencadangan dan pemulihan (NFR-12)
```bash
pg_dump -U postgres -d dmewis -f cadangan.sql
dropdb dmewis && createdb dmewis
psql -U postgres -d dmewis -f cadangan.sql
```

## Catatan keamanan (NFR-01..04)
- Kata sandi: hash PBKDF2-SHA256 Django. Sesi: kedaluwarsa 30 menit tanpa aktivitas.
- RBAC diperiksa di server pada setiap endpoint (`apps/common/permissions.py`).
- SQL injection: seluruh kueri lewat ORM berparameter. CSRF: header `X-CSRFToken` wajib pada POST/PUT/PATCH/DELETE.
- XSS: API mengembalikan teks apa adanya; **frontend wajib melakukan escape** (gunakan `textContent`,
  jangan `innerHTML`, termasuk pada popup Leaflet).
- Produksi: set `DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY` acak, `DJANGO_ALLOWED_HOSTS`, dan pasang HTTPS.
