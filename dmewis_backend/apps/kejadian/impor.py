"""Impor kejadian dari CSV (FR-15)."""
import csv
import io

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.master.models import JenisBencana, TingkatKejadian, Wilayah
from .serializers import KejadianSerializer

KOLOM_WAJIB = ["judul", "jenis", "tingkat", "wilayah", "waktu_kejadian", "lintang", "bujur", "deskripsi"]
KOLOM_OPSIONAL = ["sumber"]
UKURAN_MAKS = 5 * 1024 * 1024
BARIS_MAKS = 5000

TEMPLAT = (",".join(KOLOM_WAJIB + KOLOM_OPSIONAL) + "\n"
           "Banjir di Kota Makassar,Banjir,Sedang,Kota Makassar,2026-12-01 08:00,-5.15,119.43,"
           "Genangan setinggi 40 cm,Data simulasi\n")


def _peta(model):
    d = {}
    for o in model.objects.all():
        d.setdefault(o.nama.strip().lower(), []).append(o)
    return d


def _cari(peta, nilai, label):
    hasil = peta.get((nilai or "").strip().lower(), [])
    if not hasil:
        raise ValueError(f"{label} '{nilai}' tidak ditemukan pada data master.")
    if len(hasil) > 1:
        raise ValueError(f"{label} '{nilai}' ambigu (ada lebih dari satu).")
    return hasil[0].pk


def _galat_teks(err):
    bagian = []
    for kolom, pesan in err.items():
        pesan = "; ".join(str(m) for m in (pesan if isinstance(pesan, list) else [pesan]))
        bagian.append(f"{kolom}: {pesan}")
    return " | ".join(bagian)


def impor_csv(berkas, request):
    if berkas.size > UKURAN_MAKS:
        raise ValidationError({"berkas": "Ukuran berkas maksimal 5 MB."})
    try:
        teks = berkas.read().decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValidationError({"berkas": "Berkas harus berenkode UTF-8."})
    pembaca = csv.DictReader(io.StringIO(teks))
    header = [(h or "").strip().lower() for h in (pembaca.fieldnames or [])]
    kurang = [k for k in KOLOM_WAJIB if k not in header]
    if kurang:
        raise ValidationError({"berkas": f"Kolom wajib tidak ada: {', '.join(kurang)}."})
    pembaca.fieldnames = header

    jenis, tingkat, wilayah = _peta(JenisBencana), _peta(TingkatKejadian), _peta(Wilayah)
    berhasil, kesalahan, total = 0, [], 0
    for no, baris in enumerate(pembaca, start=2):  # baris 1 = header
        total += 1
        if total > BARIS_MAKS:
            raise ValidationError({"berkas": f"Jumlah baris melebihi batas {BARIS_MAKS}."})
        if not any((v or "").strip() for v in baris.values() if isinstance(v, str)):
            total -= 1
            continue
        try:
            data = {
                "judul": (baris.get("judul") or "").strip(),
                "deskripsi": (baris.get("deskripsi") or "").strip(),
                "sumber": (baris.get("sumber") or "").strip() or None,
                "waktu_kejadian": (baris.get("waktu_kejadian") or "").strip(),
                "lintang": (baris.get("lintang") or "").strip().replace(",", "."),
                "bujur": (baris.get("bujur") or "").strip().replace(",", "."),
                "jenis": _cari(jenis, baris.get("jenis"), "Jenis"),
                "tingkat": _cari(tingkat, baris.get("tingkat"), "Tingkat"),
                "wilayah": _cari(wilayah, baris.get("wilayah"), "Wilayah"),
            }
        except ValueError as e:
            kesalahan.append({"baris": no, "alasan": str(e)})
            continue
        s = KejadianSerializer(data=data, context={"request": request})
        if not s.is_valid():
            kesalahan.append({"baris": no, "alasan": _galat_teks(s.errors)})
            continue
        with transaction.atomic():
            s.save()
        berhasil += 1
    return {"total_baris": total, "berhasil": berhasil, "gagal": len(kesalahan),
            "kesalahan": kesalahan}
