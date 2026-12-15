from .models import LogAktivitas


def catat(pengguna, aksi, objek, keterangan=""):
    """Tambahkan satu baris log aktivitas. `objek` berformat 'tipe#id' (mis. 'kejadian#12')."""
    if pengguna is not None and not getattr(pengguna, "is_authenticated", False):
        pengguna = None
    return LogAktivitas.objects.create(
        pengguna=pengguna, aksi=aksi, objek=str(objek)[:100], keterangan=keterangan)
