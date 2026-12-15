from django.db import models


class JenisBencana(models.Model):
    id = models.BigAutoField(primary_key=True, db_column="idjenisbencana")
    nama = models.CharField(max_length=100, unique=True)
    deskripsi = models.TextField(null=True, blank=True)

    class Meta:
        db_table = "jenisbencana"
        managed = False
        ordering = ["nama"]

    def __str__(self):
        return self.nama


class TingkatKejadian(models.Model):
    id = models.BigAutoField(primary_key=True, db_column="idtingkatkejadian")
    nama = models.CharField(max_length=50, unique=True)
    urutan = models.IntegerField(unique=True)
    kode_warna = models.CharField(max_length=7, db_column="kodewarna")

    class Meta:
        db_table = "tingkatkejadian"
        managed = False
        ordering = ["urutan"]

    def __str__(self):
        return self.nama


class Wilayah(models.Model):
    PROVINSI = "provinsi"
    KABUPATEN_KOTA = "kabupaten_kota"

    id = models.BigAutoField(primary_key=True, db_column="idwilayah")
    nama = models.CharField(max_length=100)
    jenis_wilayah = models.CharField(max_length=20, db_column="jeniswilayah")
    induk_wilayah = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT,
                                      db_column="indukwilayahid", related_name="anak")

    class Meta:
        db_table = "wilayah"
        managed = False
        ordering = ["nama"]

    def __str__(self):
        return self.nama
