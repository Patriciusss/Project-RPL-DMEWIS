BEGIN;

INSERT INTO pengguna (namaPengguna, kataSandi, namaLengkap, peran, statusAktif) VALUES
('admin', 'pbkdf2_sha256$600000$dmewisAdm1nSalt$wg8/pPOZVAcIOCdQY7C5yF61F3UOX6975IErUjkCyyM=', 'Administrator Demo', 'administrator', TRUE),
('petugas1', 'pbkdf2_sha256$600000$dmewisPtgSalt2$L6OemLE0QcktCApmjVOgKKHB+Nbzqn3Tyt2vvs0bYeo=', 'Petugas Demo Satu', 'petugas', TRUE),
('petugas2', 'pbkdf2_sha256$600000$dmewisPtgSalt2$L6OemLE0QcktCApmjVOgKKHB+Nbzqn3Tyt2vvs0bYeo=', 'Petugas Demo Dua', 'petugas', TRUE);

INSERT INTO jenisBencana (nama, deskripsi) VALUES
('Gempa Bumi', 'Getaran tanah akibat pelepasan energi di dalam kerak bumi.'),
('Banjir', 'Genangan atau luapan air yang merendam wilayah daratan.'),
('Tanah Longsor', 'Pergerakan massa tanah atau batuan menuruni lereng.'),
('Letusan Gunung Api', 'Keluarnya material vulkanik dari gunung api.'),
('Tsunami', 'Gelombang laut besar akibat gempa, longsor, atau letusan di dasar laut.'),
('Kebakaran Hutan dan Lahan', 'Terbakarnya hutan atau lahan, termasuk lahan gambut.'),
('Angin Puting Beliung', 'Angin kencang berputar dalam area sempit dan berlangsung singkat.'),
('Kekeringan', 'Kekurangan pasokan air dalam jangka waktu lama.');

INSERT INTO tingkatKejadian (nama, urutan, kodeWarna) VALUES
('Rendah', 1, '#4CAF50'),
('Sedang', 2, '#FFC107'),
('Tinggi', 3, '#FF9800'),
('Kritis', 4, '#F44336');

INSERT INTO wilayah (nama, jenisWilayah, indukWilayahId) VALUES
('Sulawesi Selatan', 'provinsi', NULL),
('Sulawesi Tengah', 'provinsi', NULL),
('Sulawesi Barat', 'provinsi', NULL),
('Jawa Barat', 'provinsi', NULL),
('Jawa Tengah', 'provinsi', NULL),
('Jawa Timur', 'provinsi', NULL),
('Sumatera Barat', 'provinsi', NULL),
('Nusa Tenggara Barat', 'provinsi', NULL),
('Riau', 'provinsi', NULL);

INSERT INTO wilayah (nama, jenisWilayah, indukWilayahId)
SELECT v.nama, 'kabupaten_kota', p.idWilayah
FROM (VALUES
 ('Kota Makassar', 'Sulawesi Selatan'),
 ('Kabupaten Gowa', 'Sulawesi Selatan'),
 ('Kabupaten Maros', 'Sulawesi Selatan'),
 ('Kabupaten Bone', 'Sulawesi Selatan'),
 ('Kabupaten Luwu Utara', 'Sulawesi Selatan'),
 ('Kota Palu', 'Sulawesi Tengah'),
 ('Kabupaten Donggala', 'Sulawesi Tengah'),
 ('Kabupaten Sigi', 'Sulawesi Tengah'),
 ('Kabupaten Mamuju', 'Sulawesi Barat'),
 ('Kabupaten Majene', 'Sulawesi Barat'),
 ('Kota Bandung', 'Jawa Barat'),
 ('Kabupaten Garut', 'Jawa Barat'),
 ('Kabupaten Cianjur', 'Jawa Barat'),
 ('Kota Semarang', 'Jawa Tengah'),
 ('Kabupaten Banjarnegara', 'Jawa Tengah'),
 ('Kabupaten Magelang', 'Jawa Tengah'),
 ('Kota Malang', 'Jawa Timur'),
 ('Kabupaten Lumajang', 'Jawa Timur'),
 ('Kota Padang', 'Sumatera Barat'),
 ('Kabupaten Agam', 'Sumatera Barat'),
 ('Kota Mataram', 'Nusa Tenggara Barat'),
 ('Kabupaten Lombok Utara', 'Nusa Tenggara Barat'),
 ('Kota Pekanbaru', 'Riau'),
 ('Kabupaten Kampar', 'Riau')
) AS v(nama, provinsi)
JOIN wilayah p ON p.nama = v.provinsi AND p.jenisWilayah = 'provinsi';

INSERT INTO kejadian
 (jenisId, tingkatId, wilayahId, judul, deskripsi, waktuKejadian,
 lokasi, sumber, statusVerifikasi, dibuatOleh, diverifikasiOleh)
SELECT j.idJenisBencana, t.idTingkatKejadian, w.idWilayah, v.judul,
 v.jenis || ' di ' || v.wilayah || ' (data simulasi).',
 v.waktu::timestamptz,
 ST_SetSRID(ST_MakePoint(v.lon::double precision, v.lat::double precision), 4326),
 'Data simulasi Kelompok 12',
 v.status,
 (SELECT idPengguna FROM pengguna WHERE namaPengguna = v.pembuat),
 CASE WHEN v.status = 'terverifikasi'
 THEN (SELECT idPengguna FROM pengguna WHERE namaPengguna = 'admin') END
FROM (VALUES

 ('Gempa bumi M5,2 mengguncang Donggala', 'Gempa Bumi', 'Sedang', 'Kabupaten Donggala', '2024-01-14 03:20+07', 119.74, -0.68, 'terverifikasi', 'petugas1'),
 ('Banjir genangan di Kota Makassar', 'Banjir', 'Tinggi', 'Kota Makassar', '2024-02-06 06:30+07', 119.43, -5.15, 'terverifikasi', 'petugas2'),
 ('Longsor menutup jalan di Kabupaten Garut', 'Tanah Longsor', 'Tinggi', 'Kabupaten Garut', '2024-02-19 15:10+07', 107.90, -7.21, 'terverifikasi', 'petugas1'),
 ('Banjir bandang di Kabupaten Luwu Utara', 'Banjir', 'Kritis', 'Kabupaten Luwu Utara', '2024-03-11 22:45+07', 120.33, -2.55, 'terverifikasi', 'petugas2'),
 ('Angin puting beliung di Kabupaten Gowa', 'Angin Puting Beliung', 'Rendah', 'Kabupaten Gowa', '2024-04-03 14:05+07', 119.74, -5.31, 'terverifikasi', 'petugas1'),
 ('Letusan Gunung Semeru', 'Letusan Gunung Api', 'Tinggi', 'Kabupaten Lumajang', '2024-05-20 09:15+07', 112.92, -8.11, 'terverifikasi', 'petugas2'),
 ('Kebakaran lahan gambut di Kabupaten Kampar', 'Kebakaran Hutan dan Lahan', 'Tinggi', 'Kabupaten Kampar', '2024-07-28 13:00+07', 101.00, 0.33, 'terverifikasi', 'petugas1'),
 ('Kekeringan melanda Kabupaten Bone', 'Kekeringan', 'Sedang', 'Kabupaten Bone', '2024-09-05 08:00+07', 120.33, -4.54, 'terverifikasi', 'petugas2'),
 ('Gempa bumi M6,0 di Kabupaten Majene', 'Gempa Bumi', 'Tinggi', 'Kabupaten Majene', '2024-10-17 01:50+07', 118.97, -3.54, 'terverifikasi', 'petugas1'),
 ('Banjir luapan sungai di Kabupaten Cianjur', 'Banjir', 'Sedang', 'Kabupaten Cianjur', '2024-11-22 17:20+07', 107.14, -6.82, 'terverifikasi', 'petugas2'),
 ('Longsor besar di Kabupaten Banjarnegara', 'Tanah Longsor', 'Kritis', 'Kabupaten Banjarnegara', '2024-12-09 04:40+07', 109.69, -7.40, 'terverifikasi', 'petugas1'),

 ('Gempa bumi M5,0 di Kota Mataram', 'Gempa Bumi', 'Sedang', 'Kota Mataram', '2025-01-12 19:35+07', 116.12, -8.58, 'terverifikasi', 'petugas2'),
 ('Banjir rob di Kota Semarang', 'Banjir', 'Tinggi', 'Kota Semarang', '2025-02-08 05:50+07', 110.42, -7.00, 'terverifikasi', 'petugas1'),
 ('Puting beliung merusak rumah di Kabupaten Maros', 'Angin Puting Beliung', 'Rendah', 'Kabupaten Maros', '2025-02-25 16:30+07', 119.57, -4.99, 'terverifikasi', 'petugas2'),
 ('Longsor susulan di Kabupaten Sigi', 'Tanah Longsor', 'Sedang', 'Kabupaten Sigi', '2025-03-15 10:10+07', 119.98, -1.38, 'terverifikasi', 'petugas1'),
 ('Gempa bumi M6,3 di Kota Padang', 'Gempa Bumi', 'Tinggi', 'Kota Padang', '2025-04-02 23:15+07', 100.35, -0.95, 'terverifikasi', 'petugas2'),
 ('Banjir bandang di Kabupaten Agam', 'Banjir', 'Tinggi', 'Kabupaten Agam', '2025-05-14 20:00+07', 100.17, -0.25, 'terverifikasi', 'petugas1'),
 ('Kebakaran hutan dan lahan di Kota Pekanbaru', 'Kebakaran Hutan dan Lahan', 'Sedang', 'Kota Pekanbaru', '2025-07-19 12:25+07', 101.45, 0.53, 'terverifikasi', 'petugas2'),
 ('Kekeringan di Kabupaten Magelang', 'Kekeringan', 'Rendah', 'Kabupaten Magelang', '2025-08-30 08:30+07', 110.22, -7.48, 'terverifikasi', 'petugas1'),
 ('Erupsi besar Gunung Semeru', 'Letusan Gunung Api', 'Kritis', 'Kabupaten Lumajang', '2025-09-23 06:10+07', 112.92, -8.11, 'terverifikasi', 'petugas2'),
 ('Gempa bumi M6,1 di Kabupaten Lombok Utara', 'Gempa Bumi', 'Tinggi', 'Kabupaten Lombok Utara', '2025-10-07 02:40+07', 116.28, -8.35, 'terverifikasi', 'petugas1'),
 ('Banjir cileuncang di Kota Bandung', 'Banjir', 'Sedang', 'Kota Bandung', '2025-11-18 15:45+07', 107.61, -6.91, 'terverifikasi', 'petugas2'),
 ('Tsunami kecil di pesisir Kabupaten Mamuju', 'Tsunami', 'Tinggi', 'Kabupaten Mamuju', '2025-12-04 07:20+07', 118.89, -2.68, 'terverifikasi', 'petugas1'),

 ('Gempa bumi M5,1 di Kota Palu', 'Gempa Bumi', 'Sedang', 'Kota Palu', '2026-01-09 21:05+07', 119.87, -0.90, 'terverifikasi', 'petugas2'),
 ('Banjir kiriman di Kota Makassar', 'Banjir', 'Sedang', 'Kota Makassar', '2026-01-27 05:40+07', 119.45, -5.13, 'terverifikasi', 'petugas1'),
 ('Tanah longsor di Kabupaten Cianjur', 'Tanah Longsor', 'Tinggi', 'Kabupaten Cianjur', '2026-02-13 18:50+07', 107.05, -6.88, 'terverifikasi', 'petugas2'),
 ('Angin puting beliung di Kota Malang', 'Angin Puting Beliung', 'Rendah', 'Kota Malang', '2026-03-05 15:20+07', 112.63, -7.98, 'terverifikasi', 'petugas1'),
 ('Gempa bumi M5,4 di Kabupaten Garut', 'Gempa Bumi', 'Sedang', 'Kabupaten Garut', '2026-03-29 11:55+07', 107.78, -7.35, 'terverifikasi', 'petugas2'),
 ('Banjir merendam permukiman di Kabupaten Bone','Banjir', 'Tinggi', 'Kabupaten Bone', '2026-04-16 03:30+07', 120.25, -4.60, 'terverifikasi', 'petugas1'),
 ('Longsor di Kabupaten Luwu Utara', 'Tanah Longsor', 'Tinggi', 'Kabupaten Luwu Utara', '2026-05-08 13:15+07', 120.00, -2.60, 'terverifikasi', 'petugas2'),
 ('Kebakaran lahan di Kabupaten Kampar', 'Kebakaran Hutan dan Lahan', 'Tinggi', 'Kabupaten Kampar', '2026-06-21 14:40+07', 101.10, 0.40, 'terverifikasi', 'petugas1'),
 ('Kekeringan di Kabupaten Gowa', 'Kekeringan', 'Sedang', 'Kabupaten Gowa', '2026-08-12 09:00+07', 119.60, -5.35, 'terverifikasi', 'petugas2'),
 ('Gempa bumi M4,6 di Kabupaten Majene', 'Gempa Bumi', 'Rendah', 'Kabupaten Majene', '2026-09-03 00:25+07', 118.90, -3.50, 'terverifikasi', 'petugas1'),
 ('Banjir di Kota Padang', 'Banjir', 'Sedang', 'Kota Padang', '2026-10-11 19:10+07', 100.40, -0.90, 'terverifikasi', 'petugas2'),
 ('Gempa bumi M6,2 di Kabupaten Donggala', 'Gempa Bumi', 'Tinggi', 'Kabupaten Donggala', '2026-10-30 04:15+07', 119.70, -0.70, 'terverifikasi', 'petugas1'),
 ('Longsor di Kabupaten Banjarnegara', 'Tanah Longsor', 'Sedang', 'Kabupaten Banjarnegara', '2026-11-14 16:00+07', 109.60, -7.35, 'terverifikasi', 'petugas2'),
 ('Banjir rob parah di Kota Semarang', 'Banjir', 'Tinggi', 'Kota Semarang', '2026-11-26 06:20+07', 110.45, -6.98, 'terverifikasi', 'petugas1'),
 ('Angin puting beliung di Kota Mataram', 'Angin Puting Beliung', 'Rendah', 'Kota Mataram', '2026-12-02 15:50+07', 116.10, -8.60, 'terverifikasi', 'petugas2'),

 ('Genangan banjir di Kota Makassar', 'Banjir', 'Sedang', 'Kota Makassar', '2026-12-08 07:00+07', 119.40, -5.17, 'belum_diverifikasi', 'petugas1'),
 ('Gempa bumi M4,4 di Kabupaten Mamuju', 'Gempa Bumi', 'Rendah', 'Kabupaten Mamuju', '2026-12-10 22:30+07', 118.85, -2.70, 'belum_diverifikasi', 'petugas2'),
 ('Longsor di Kabupaten Sigi', 'Tanah Longsor', 'Tinggi', 'Kabupaten Sigi', '2026-12-11 14:10+07', 119.95, -1.40, 'belum_diverifikasi', 'petugas2'),

 ('Entri ganda banjir di Kota Makassar', 'Banjir', 'Sedang', 'Kota Makassar', '2026-12-08 07:00+07', 119.40, -5.17, 'belum_diverifikasi', 'petugas1')
) AS v(judul, jenis, tingkat, wilayah, waktu, lon, lat, status, pembuat)
JOIN jenisBencana j ON j.nama = v.jenis
JOIN tingkatKejadian t ON t.nama = v.tingkat
JOIN wilayah w ON w.nama = v.wilayah;

UPDATE kejadian
 SET dihapusPada = NOW()
 WHERE judul = 'Entri ganda banjir di Kota Makassar';

INSERT INTO peringatan
 (judul, isi, tingkatId, kejadianId, status, berlakuMulai, berlakuSampai,
 dibuatOleh, diterbitkanOleh)
SELECT v.judul, v.isi, t.idTingkatKejadian, k.idKejadian, v.status, v.mulai, v.sampai,
 (SELECT idPengguna FROM pengguna WHERE namaPengguna = v.pembuat),
 (SELECT idPengguna FROM pengguna WHERE namaPengguna = v.penerbit)
FROM (VALUES
 ('Waspada Banjir dan Cuaca Ekstrem Wilayah Makassar Raya',
 'Hujan lebat berpotensi menimbulkan genangan di Makassar, Gowa, dan Maros. Warga diminta waspada dan menjauhi bantaran sungai. (Simulasi)',
 'Tinggi', NULL::text, 'diterbitkan',
 NOW() - INTERVAL '2 hours', NOW() + INTERVAL '3 days', 'petugas1', 'admin'),
 ('Waspada Longsor di Kabupaten Sigi',
 'Curah hujan tinggi meningkatkan risiko longsor di lereng Kabupaten Sigi. Hindari area lereng curam. (Simulasi)',
 'Tinggi', NULL, 'diterbitkan',
 NOW() - INTERVAL '1 hour', NOW() + INTERVAL '2 days', 'petugas2', 'admin'),
 ('Peringatan Banjir Rob Kota Semarang',
 'Air pasang menggenangi kawasan pesisir Kota Semarang. Periode peringatan telah berakhir. (Simulasi)',
 'Tinggi', 'Banjir rob parah di Kota Semarang', 'berakhir',
 '2026-11-26 07:00+07'::timestamptz, '2026-11-29 07:00+07'::timestamptz, 'petugas1', 'admin'),
 ('Peringatan Gempa Susulan Donggala',
 'Potensi gempa susulan setelah gempa M6,2. Peringatan dicabut setelah aktivitas kegempaan menurun. (Simulasi)',
 'Sedang', 'Gempa bumi M6,2 di Kabupaten Donggala', 'dicabut',
 '2026-10-30 06:00+07'::timestamptz, '2026-11-02 06:00+07'::timestamptz, 'petugas2', 'admin'),
 ('Potensi Hujan Lebat di Kota Bandung',
 'Draf peringatan potensi hujan lebat di Kota Bandung. Belum diterbitkan. (Simulasi)',
 'Sedang', NULL, 'draf',
 NOW() + INTERVAL '1 day', NOW() + INTERVAL '3 days', 'petugas1', NULL)
) AS v(judul, isi, tingkat, kejadian_judul, status, mulai, sampai, pembuat, penerbit)
JOIN tingkatKejadian t ON t.nama = v.tingkat
LEFT JOIN kejadian k ON k.judul = v.kejadian_judul;

INSERT INTO peringatanWilayah (peringatanId, wilayahId)
SELECT p.idPeringatan, w.idWilayah
FROM (VALUES
 ('Waspada Banjir dan Cuaca Ekstrem Wilayah Makassar Raya', 'Kota Makassar'),
 ('Waspada Banjir dan Cuaca Ekstrem Wilayah Makassar Raya', 'Kabupaten Gowa'),
 ('Waspada Banjir dan Cuaca Ekstrem Wilayah Makassar Raya', 'Kabupaten Maros'),
 ('Waspada Longsor di Kabupaten Sigi', 'Kabupaten Sigi'),
 ('Peringatan Banjir Rob Kota Semarang', 'Kota Semarang'),
 ('Peringatan Gempa Susulan Donggala', 'Kabupaten Donggala'),
 ('Potensi Hujan Lebat di Kota Bandung', 'Kota Bandung')
) AS v(peringatan, wilayah)
JOIN peringatan p ON p.judul = v.peringatan
JOIN wilayah w ON w.nama = v.wilayah;

INSERT INTO logAktivitas (penggunaId, aksi, objek, waktu, keterangan)
SELECT (SELECT idPengguna FROM pengguna WHERE namaPengguna = v.pelaku),
 v.aksi,
 v.tipe || '#' || COALESCE(
 CASE v.tipe
 WHEN 'kejadian' THEN (SELECT idKejadian::text FROM kejadian WHERE judul = v.judul)
 WHEN 'peringatan' THEN (SELECT idPeringatan::text FROM peringatan WHERE judul = v.judul)
 END, '0'),
 v.waktu::timestamptz,
 v.keterangan
FROM (VALUES
 ('petugas1', 'tambah', 'kejadian', 'Genangan banjir di Kota Makassar', '2026-12-08 07:30+07', 'Menambah kejadian baru (Belum Diverifikasi).'),
 ('petugas1', 'tambah', 'kejadian', 'Entri ganda banjir di Kota Makassar', '2026-12-08 07:35+07', 'Entri ganda tidak sengaja.'),
 ('admin', 'hapus', 'kejadian', 'Entri ganda banjir di Kota Makassar', '2026-12-08 08:00+07', 'Penghapusan logis entri ganda.'),
 ('admin', 'verifikasi', 'kejadian', 'Banjir rob parah di Kota Semarang', '2026-11-26 09:00+07', 'Status diubah menjadi Terverifikasi.'),
 ('petugas1', 'tambah', 'peringatan', 'Peringatan Banjir Rob Kota Semarang', '2026-11-26 08:00+07', 'Membuat draf peringatan.'),
 ('admin', 'terbit', 'peringatan', 'Peringatan Banjir Rob Kota Semarang', '2026-11-26 09:10+07', 'Peringatan diterbitkan.'),
 ('admin', 'cabut', 'peringatan', 'Peringatan Gempa Susulan Donggala', '2026-11-01 10:00+07', 'Peringatan dicabut.')
) AS v(pelaku, aksi, tipe, judul, waktu, keterangan);

COMMIT;
