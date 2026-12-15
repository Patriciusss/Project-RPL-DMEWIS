CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE pengguna (
    idPengguna BIGSERIAL PRIMARY KEY,
    namaPengguna VARCHAR(50) NOT NULL UNIQUE,
    kataSandi VARCHAR(255) NOT NULL,
    namaLengkap VARCHAR(100) NOT NULL,
    peran VARCHAR(20) NOT NULL CHECK (peran IN ('administrator', 'petugas')),
    statusAktif BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE jenisBencana (
    idJenisBencana BIGSERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL UNIQUE,
    deskripsi TEXT
);

CREATE TABLE tingkatKejadian (
    idTingkatKejadian BIGSERIAL PRIMARY KEY,
    nama VARCHAR(50) NOT NULL UNIQUE,
    urutan INTEGER NOT NULL UNIQUE,
    kodeWarna CHAR(7) NOT NULL CHECK (kodeWarna ~ '^#[0-9A-Fa-f]{6}$')
);

CREATE TABLE wilayah (
    idWilayah BIGSERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    jenisWilayah VARCHAR(20) NOT NULL CHECK (jenisWilayah IN ('provinsi', 'kabupaten_kota')),
    indukWilayahId BIGINT REFERENCES wilayah(idWilayah) ON DELETE RESTRICT,
    CHECK ( (jenisWilayah = 'provinsi' AND indukWilayahId IS NULL) OR (jenisWilayah = 'kabupaten_kota' AND indukWilayahId IS NOT NULL) )
);
CREATE UNIQUE INDEX uq_wilayah_nama_induk
    ON wilayah (LOWER(nama), COALESCE(indukWilayahId, 0));

CREATE TABLE kejadian (
    idKejadian BIGSERIAL PRIMARY KEY,
    jenisId BIGINT NOT NULL REFERENCES jenisBencana(idJenisBencana) ON DELETE RESTRICT,
    tingkatId BIGINT NOT NULL REFERENCES tingkatKejadian(idTingkatKejadian) ON DELETE RESTRICT,
    wilayahId BIGINT NOT NULL REFERENCES wilayah(idWilayah) ON DELETE RESTRICT,
    judul VARCHAR(200) NOT NULL,
    deskripsi TEXT,
    waktuKejadian TIMESTAMPTZ NOT NULL,
    lokasi GEOMETRY(Point, 4326) NOT NULL,
    sumber VARCHAR(200),
    statusVerifikasi VARCHAR(25) NOT NULL DEFAULT 'belum_diverifikasi' CHECK (statusVerifikasi IN ('belum_diverifikasi', 'terverifikasi')),
    dibuatOleh BIGINT NOT NULL REFERENCES pengguna(idPengguna) ON DELETE RESTRICT,
    diverifikasiOleh BIGINT REFERENCES pengguna(idPengguna) ON DELETE RESTRICT,
    dibuatPada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    dihapusPada TIMESTAMPTZ,
    CHECK (ST_X(lokasi) BETWEEN -180 AND 180 AND ST_Y(lokasi) BETWEEN -90 AND 90)
);
CREATE INDEX idx_kejadian_lokasi ON kejadian USING GIST (lokasi);
CREATE INDEX idx_kejadian_waktu ON kejadian (waktuKejadian DESC);
CREATE INDEX idx_kejadian_jenis ON kejadian (jenisId);
CREATE INDEX idx_kejadian_tingkat ON kejadian (tingkatId);
CREATE INDEX idx_kejadian_wilayah ON kejadian (wilayahId);
CREATE INDEX idx_kejadian_publik ON kejadian (waktuKejadian DESC)
    WHERE statusVerifikasi = 'terverifikasi' AND dihapusPada IS NULL;

CREATE TABLE peringatan (
    idPeringatan BIGSERIAL PRIMARY KEY,
    judul VARCHAR(200) NOT NULL,
    isi TEXT NOT NULL,
    tingkatId BIGINT NOT NULL REFERENCES tingkatKejadian(idTingkatKejadian) ON DELETE RESTRICT,
    kejadianId BIGINT REFERENCES kejadian(idKejadian) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'diterbitkan', 'dicabut', 'berakhir')),
    berlakuMulai TIMESTAMPTZ NOT NULL,
    berlakuSampai TIMESTAMPTZ NOT NULL,
    dibuatOleh BIGINT NOT NULL REFERENCES pengguna(idPengguna) ON DELETE RESTRICT,
    diterbitkanOleh BIGINT REFERENCES pengguna(idPengguna) ON DELETE RESTRICT,
    CHECK (berlakuSampai > berlakuMulai)
);
CREATE INDEX idx_peringatan_status ON peringatan (status, berlakuSampai);

CREATE TABLE peringatanWilayah (
    peringatanId BIGINT NOT NULL REFERENCES peringatan(idPeringatan) ON DELETE CASCADE,
    wilayahId BIGINT NOT NULL REFERENCES wilayah(idWilayah) ON DELETE RESTRICT,
    PRIMARY KEY (peringatanId, wilayahId)
);

CREATE TABLE logAktivitas (
    idLogAktivitas BIGSERIAL PRIMARY KEY,
    penggunaId BIGINT REFERENCES pengguna(idPengguna) ON DELETE SET NULL,
    aksi VARCHAR(30) NOT NULL,
    objek VARCHAR(100) NOT NULL,
    waktu TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    keterangan TEXT
);
CREATE INDEX idx_log_waktu ON logAktivitas (waktu DESC);
CREATE INDEX idx_log_pengguna ON logAktivitas (penggunaId);
