import re

from django.http import HttpResponse
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsPetugasAtauAdministrator
from .berkas import buat_excel, buat_pdf
from .services import susun_laporan


class LaporanView(APIView):
    """FR-33 pratinjau. Parameter: tanggal_mulai*, tanggal_akhir*, wilayah (id, opsional)."""
    permission_classes = [IsPetugasAtauAdministrator]

    def get(self, request):
        return Response(susun_laporan(request.query_params))


class _UnduhView(APIView):
    permission_classes = [IsPetugasAtauAdministrator]
    ekstensi = mime = None

    def buat(self, lap):
        raise NotImplementedError

    def get(self, request):
        lap = susun_laporan(request.query_params)
        if lap["total"] == 0:
            return Response({"detail": lap["pesan"]}, status=404)
        nama = re.sub(r"[^A-Za-z0-9]+", "_", lap["wilayah"]).strip("_").lower()
        r = HttpResponse(self.buat(lap), content_type=self.mime)
        r["Content-Disposition"] = (
            f'attachment; filename="laporan_{nama}_{lap["tanggal_mulai"]}_{lap["tanggal_akhir"]}.{self.ekstensi}"')
        return r


class LaporanPdfView(_UnduhView):
    """FR-34."""
    ekstensi, mime = "pdf", "application/pdf"

    def buat(self, lap):
        return buat_pdf(lap)


class LaporanExcelView(_UnduhView):
    """FR-35."""
    ekstensi, mime = "xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    def buat(self, lap):
        return buat_excel(lap)
