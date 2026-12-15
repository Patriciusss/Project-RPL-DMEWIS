"""Pembantu rentang tanggal untuk filter, dashboard, dan laporan."""
from datetime import datetime, time, timedelta

from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.exceptions import ValidationError


def _tgl(nilai, nama):
    d = parse_date(nilai)
    if d is None:
        raise ValidationError({nama: "Format tanggal harus YYYY-MM-DD."})
    return d


def _awal(d):
    return timezone.make_aware(datetime.combine(d, time.min))


def rentang_tanggal(params, wajib=False):
    """Kembalikan (mulai, sampai_eksklusif) sebagai datetime aware, atau None.

    Tanggal akhir bersifat inklusif (sampai_eksklusif = akhir + 1 hari 00:00).
    """
    s_mulai, s_akhir = params.get("tanggal_mulai"), params.get("tanggal_akhir")
    if wajib:
        galat = {}
        if not s_mulai:
            galat["tanggal_mulai"] = "Tanggal mulai wajib diisi."
        if not s_akhir:
            galat["tanggal_akhir"] = "Tanggal akhir wajib diisi."
        if galat:
            raise ValidationError(galat)
    d_mulai = _tgl(s_mulai, "tanggal_mulai") if s_mulai else None
    d_akhir = _tgl(s_akhir, "tanggal_akhir") if s_akhir else None
    if d_mulai and d_akhir and d_akhir < d_mulai:
        raise ValidationError(
            {"tanggal_akhir": "Tanggal akhir tidak boleh lebih awal dari tanggal mulai."})
    return (_awal(d_mulai) if d_mulai else None,
            _awal(d_akhir + timedelta(days=1)) if d_akhir else None)
