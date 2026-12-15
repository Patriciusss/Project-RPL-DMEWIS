from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models


class PenggunaManager(BaseUserManager):
    def create_pengguna(self, nama_pengguna, kata_sandi, **extra):
        pengguna = self.model(nama_pengguna=nama_pengguna, **extra)
        pengguna.set_password(kata_sandi)  # NFR-01: disimpan sebagai hash
        pengguna.save(using=self._db)
        return pengguna


class Pengguna(AbstractBaseUser):
    PERAN_ADMIN = "administrator"
    PERAN_PETUGAS = "petugas"

    id = models.BigAutoField(primary_key=True, db_column="idpengguna")
    nama_pengguna = models.CharField(max_length=50, unique=True, db_column="namapengguna")
    password = models.CharField(max_length=255, db_column="katasandi")
    nama_lengkap = models.CharField(max_length=100, db_column="namalengkap")
    peran = models.CharField(max_length=20)
    status_aktif = models.BooleanField(default=True, db_column="statusaktif")
    last_login = None  # tabel tidak punya kolom ini

    USERNAME_FIELD = "nama_pengguna"
    REQUIRED_FIELDS = ["nama_lengkap", "peran"]
    objects = PenggunaManager()

    class Meta:
        db_table = "pengguna"
        managed = False

    @property
    def is_active(self):
        return self.status_aktif

    @property
    def is_administrator(self):
        return self.peran == self.PERAN_ADMIN

    def __str__(self):
        return self.nama_pengguna
