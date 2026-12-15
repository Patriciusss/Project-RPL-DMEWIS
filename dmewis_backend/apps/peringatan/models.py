from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.kejadian.models import Kejadian
from apps.master.models import TingkatKejadian, Wilayah


class PeringatanQuerySet(models.QuerySet):
    def aktif(self):
        """Diterbitkan dan masih dalam masa berlaku (aturan bisnis 6.3, FR-30)."""
        sekarang = timezone.now()
        return self.filter(status=Peringatan.DITERBITKAN,
                           berlaku_mulai__lte=sekarang, berlaku_sampai__gte=sekarang)


class Peringatan(models.Model):
    DRAF, DITERBITKAN, DICABUT, BERAKHIR = "draf", "diterbitkan", "dicabut", "berakhir"

    id = models.BigAutoField(primary_key=True, db_column="idperingatan")
    judul = models.CharField(max_length=200)
    isi = models.TextField()
    tingkat = models.ForeignKey(TingkatKejadian, on_delete=models.PROTECT, db_column="tingkatid",
                                related_name="peringatan")
    kejadian = models.ForeignKey(Kejadian, null=True, blank=True, on_delete=models.SET_NULL,
                                 db_column="kejadianid", related_name="peringatan")
    status = models.CharField(max_length=20, default=DRAF)
    berlaku_mulai = models.DateTimeField(db_column="berlakumulai")
    berlaku_sampai = models.DateTimeField(db_column="berlakusampai")
    dibuat_oleh = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
                                    db_column="dibuatoleh", related_name="peringatan_dibuat")
    diterbitkan_oleh = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                         on_delete=models.PROTECT, db_column="diterbitkanoleh",
                                         related_name="peringatan_diterbitkan")

    objects = PeringatanQuerySet.as_manager()

    class Meta:
        db_table = "peringatan"
        managed = False
        ordering = ["-berlaku_mulai"]

    def __str__(self):
        return self.judul


class PeringatanWilayah(models.Model):
    """Relasi banyak-ke-banyak peringatan <-> wilayah (kunci primer majemuk)."""
    pk = models.CompositePrimaryKey("peringatan_id", "wilayah_id")
    peringatan = models.ForeignKey(Peringatan, on_delete=models.CASCADE, db_column="peringatanid",
                                   related_name="wilayah_terdampak")
    wilayah = models.ForeignKey(Wilayah, on_delete=models.PROTECT, db_column="wilayahid",
                                related_name="peringatan_wilayah")

    class Meta:
        db_table = "peringatanwilayah"
        managed = False
