from django.utils import timezone

from .models import Peringatan


def sinkronkan_kedaluwarsa():
    """FR-29: peringatan Diterbitkan yang lewat waktu berakhir otomatis menjadi Berakhir.
    Dipanggil di setiap pembacaan peringatan/dashboard (tanpa perlu cron)."""
    return Peringatan.objects.filter(
        status=Peringatan.DITERBITKAN, berlaku_sampai__lt=timezone.now()
    ).update(status=Peringatan.BERAKHIR)
