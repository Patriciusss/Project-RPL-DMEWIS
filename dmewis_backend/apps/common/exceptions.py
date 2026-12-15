from django.db import IntegrityError
from django.db.models import ProtectedError
from rest_framework.response import Response
from rest_framework.views import exception_handler


def penangan_galat(exc, context):
    """Pesan galat berbahasa Indonesia untuk kasus basis data (NFR-10, NFR-11)."""
    if isinstance(exc, ProtectedError):
        return Response(
            {"detail": "Data tidak dapat dihapus karena masih dipakai oleh data lain "
                       "(misalnya kejadian atau peringatan)."},
            status=409)
    if isinstance(exc, IntegrityError):
        return Response(
            {"detail": "Data melanggar batasan basis data (duplikat atau relasi tidak valid)."},
            status=400)
    return exception_handler(exc, context)
