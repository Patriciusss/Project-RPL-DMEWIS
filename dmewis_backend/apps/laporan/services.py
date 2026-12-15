from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.dates import rentang_tanggal
from apps.kejadian.models import Kejadian
from apps.master.models import TingkatKejadian, Wilayah


def susun_laporan(params):
    """FR-33: ringkasan per jenis & per tingkat serta daftar kejadian terverifikasi
    pada wilayah (opsional; provinsi mencakup kab/kota-nya) dan periode (wajib)."""
    mulai, sampai = rentang_tanggal(params, wajib=True)
    qs = Kejadian.objects.aktif().terverifikasi().filter(
        waktu_kejadian__gte=mulai, waktu_kejadian__lt=sampai)
    wilayah = None
    if params.get("wilayah"):
        try:
            wilayah = Wilayah.objects.get(pk=params["wilayah"])
        except (Wilayah.DoesNotExist, ValueError):
            raise ValidationError({"wilayah": "Wilayah tidak ditemukan."})
        qs = qs.filter(Q(wilayah=wilayah) | Q(wilayah__induk_wilayah=wilayah))

    per_jenis = list(qs.values("jenis__nama").annotate(jumlah=Count("id")).order_by("-jumlah", "jenis__nama"))
    n_tingkat = dict(qs.values_list("tingkat__nama").annotate(n=Count("id")).order_by())
    daftar = list(qs.koordinat().order_by("-waktu_kejadian").values(
        "id", "judul", "jenis__nama", "tingkat__nama", "wilayah__nama",
        "waktu_kejadian", "lat", "lon", "sumber"))
    tz = timezone.get_current_timezone()
    return {
        "wilayah": wilayah.nama if wilayah else "Semua wilayah",
        "tanggal_mulai": params["tanggal_mulai"], "tanggal_akhir": params["tanggal_akhir"],
        "total": len(daftar),
        "pesan": None if daftar else "Data kejadian tidak ditemukan pada wilayah dan periode tersebut.",
        "per_jenis": [{"jenis": x["jenis__nama"], "jumlah": x["jumlah"]} for x in per_jenis],
        "per_tingkat": [{"tingkat": t.nama, "jumlah": n_tingkat.get(t.nama, 0)}
                        for t in TingkatKejadian.objects.all()],
        "daftar": [{"id": d["id"], "judul": d["judul"], "jenis": d["jenis__nama"],
                    "tingkat": d["tingkat__nama"], "wilayah": d["wilayah__nama"],
                    "waktu_kejadian": d["waktu_kejadian"].astimezone(tz).strftime("%Y-%m-%d %H:%M"),
                    "lintang": round(d["lat"], 5), "bujur": round(d["lon"], 5),
                    "sumber": d["sumber"] or ""} for d in daftar],
        "dibuat_pada": timezone.now().astimezone(tz).strftime("%Y-%m-%d %H:%M"),
    }
