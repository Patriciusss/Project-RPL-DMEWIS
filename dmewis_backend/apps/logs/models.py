from django.conf import settings
from django.db import models
from django.utils import timezone


class LogAktivitas(models.Model):
    id = models.BigAutoField(primary_key=True, db_column="idlogaktivitas")
    pengguna = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True,
                                 on_delete=models.SET_NULL, db_column="penggunaid",
                                 related_name="log_aktivitas")
    aksi = models.CharField(max_length=30)
    objek = models.CharField(max_length=100)
    waktu = models.DateTimeField(default=timezone.now)
    keterangan = models.TextField(null=True, blank=True)

    class Meta:
        db_table = "logaktivitas"
        managed = False
        ordering = ["-waktu"]
