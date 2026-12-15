from django.db.models import Q

from apps.common.dates import rentang_tanggal
from apps.master.models import Wilayah
from .models import Kejadian


def kejadian_terlihat(user):
    """FR-14 / aturan bisnis 6.3: publik hanya melihat yang Terverifikasi; yang dihapus tidak tampil."""
    qs = Kejadian.objects.aktif()
    if not (user and user.is_authenticated):
        qs = qs.terverifikasi()
    return qs


def terapkan_filter(qs, params):
    """Filter bersama (FR-11, FR-20, FR-25): jenis, tingkat, wilayah, rentang tanggal, q.

    `wilayah` yang berupa provinsi otomatis mencakup seluruh kabupaten/kotanya.
    """
    if params.get("jenis"):
        qs = qs.filter(jenis_id=params["jenis"])
    if params.get("tingkat"):
        qs = qs.filter(tingkat_id=params["tingkat"])
    if params.get("wilayah"):
        qs = qs.filter(Q(wilayah_id=params["wilayah"]) | Q(wilayah__induk_wilayah_id=params["wilayah"]))
    if params.get("q"):
        qs = qs.filter(Q(judul__icontains=params["q"]) | Q(deskripsi__icontains=params["q"]))
    mulai, sampai = rentang_tanggal(params)
    if mulai:
        qs = qs.filter(waktu_kejadian__gte=mulai)
    if sampai:
        qs = qs.filter(waktu_kejadian__lt=sampai)
    return qs
