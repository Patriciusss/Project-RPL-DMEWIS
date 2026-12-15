from django.conf import settings
from django.db import models
from django.db.models import F, FloatField, Func
from django.utils import timezone

from apps.common.fields import PointField
from apps.master.models import JenisBencana, TingkatKejadian, Wilayah


class KejadianQuerySet(models.QuerySet):
    def aktif(self):
        """Belum dihapus secara logis (FR-10)."""
        return self.filter(dihapus_pada__isnull=True)

    def terverifikasi(self):
        return self.filter(status_verifikasi=Kejadian.TERVERIFIKASI)

    def koordinat(self):
        """Tambahkan anotasi `lon` dan `lat` (float) dari kolom geometri."""
        return self.annotate(
            lon=Func(F("lokasi"), function="ST_X", output_field=FloatField()),
            lat=Func(F("lokasi"), function="ST_Y", output_field=FloatField()))

    def dengan_koordinat(self):
        """Seperti koordinat() namun tidak memuat kolom geometri mentah."""
        return self.koordinat().defer("lokasi")


class Kejadian(models.Model):
    BELUM = "belum_diverifikasi"
    TERVERIFIKASI = "terverifikasi"

    id = models.BigAutoField(primary_key=True, db_column="idkejadian")
    jenis = models.ForeignKey(JenisBencana, on_delete=models.PROTECT, db_column="jenisid",
                              related_name="kejadian")
    tingkat = models.ForeignKey(TingkatKejadian, on_delete=models.PROTECT, db_column="tingkatid",
                                related_name="kejadian")
    wilayah = models.ForeignKey(Wilayah, on_delete=models.PROTECT, db_column="wilayahid",
                                related_name="kejadian")
    judul = models.CharField(max_length=200)
    deskripsi = models.TextField(null=True, blank=True)
    waktu_kejadian = models.DateTimeField(db_column="waktukejadian")
    lokasi = PointField()
    sumber = models.CharField(max_length=200, null=True, blank=True)
    status_verifikasi = models.CharField(max_length=25, default=BELUM, db_column="statusverifikasi")
    dibuat_oleh = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
                                    db_column="dibuatoleh", related_name="kejadian_dibuat")
    diverifikasi_oleh = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                          on_delete=models.PROTECT, db_column="diverifikasioleh",
                                          related_name="kejadian_diverifikasi")
    dibuat_pada = models.DateTimeField(default=timezone.now, db_column="dibuatpada")
    dihapus_pada = models.DateTimeField(null=True, blank=True, db_column="dihapuspada")

    objects = KejadianQuerySet.as_manager()

    class Meta:
        db_table = "kejadian"
        managed = False
        ordering = ["-waktu_kejadian"]

    def __str__(self):
        return self.judul
