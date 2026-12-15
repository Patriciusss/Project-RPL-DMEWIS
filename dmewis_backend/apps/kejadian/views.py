from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ParseError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.mixins import LogMixin
from apps.common.permissions import IsAdministrator, IsPetugasAtauAdministrator
from apps.logs.services import catat
from .impor import TEMPLAT, impor_csv
from .models import Kejadian
from .serializers import KejadianSerializer
from .services import kejadian_terlihat, terapkan_filter

_REL = ("jenis", "tingkat", "wilayah__induk_wilayah", "dibuat_oleh")


class KejadianViewSet(LogMixin, viewsets.ModelViewSet):
    """
    Daftar/detail: semua pengguna (publik hanya yang terverifikasi) - FR-11, FR-14.
    Tambah/ubah/verifikasi/impor: petugas & administrator. Hapus (logis): administrator.
    Filter: jenis, tingkat, wilayah, tanggal_mulai, tanggal_akhir, q, status_verifikasi (khusus login).
    """
    serializer_class = KejadianSerializer
    log_tipe = "kejadian"
    parser_classes = [JSONParser, FormParser, MultiPartParser]

    def get_queryset(self):
        qs = kejadian_terlihat(self.request.user).dengan_koordinat().select_related(*_REL)
        qs = terapkan_filter(qs, self.request.query_params)
        sv = self.request.query_params.get("status_verifikasi")
        if sv and self.request.user.is_authenticated:
            qs = qs.filter(status_verifikasi=sv)
        return qs

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "destroy":
            return [IsAdministrator()]
        return [IsPetugasAtauAdministrator()]

    def perform_destroy(self, instance):  # FR-10: penghapusan logis
        instance.dihapus_pada = timezone.now()
        instance.save(update_fields=["dihapus_pada"])
        catat(self.request.user, "hapus", self._objek(instance),
              f"Penghapusan logis kejadian: {instance.judul}")

    @action(detail=True, methods=["post"], url_path="verifikasi")
    def verifikasi(self, request, pk=None):
        """FR-13: Belum Diverifikasi -> Terverifikasi."""
        k = self.get_object()
        if k.status_verifikasi == Kejadian.TERVERIFIKASI:
            return Response({"detail": "Kejadian sudah berstatus Terverifikasi."}, status=409)
        k.status_verifikasi = Kejadian.TERVERIFIKASI
        k.diverifikasi_oleh = request.user
        k.save(update_fields=["status_verifikasi", "diverifikasi_oleh"])
        catat(request.user, "verifikasi", self._objek(k), "Status diubah menjadi Terverifikasi.")
        return Response(self.get_serializer(k).data)

    @action(detail=False, methods=["post"], url_path="impor-csv",
            parser_classes=[MultiPartParser])
    def impor(self, request):
        """FR-15: unggah CSV pada field multipart `berkas`."""
        berkas = request.FILES.get("berkas")
        if berkas is None:
            raise ParseError("Sertakan berkas CSV pada field 'berkas'.")
        hasil = impor_csv(berkas, request)
        catat(request.user, "impor", "kejadian#impor",
              f"Impor CSV: {hasil['berhasil']} berhasil, {hasil['gagal']} gagal.")
        return Response(hasil)

    @action(detail=False, methods=["get"], url_path="templat-csv")
    def templat(self, request):
        r = HttpResponse(TEMPLAT, content_type="text/csv; charset=utf-8")
        r["Content-Disposition"] = 'attachment; filename="templat_impor_kejadian.csv"'
        return r


class RiwayatView(generics.ListAPIView):
    """FR-32: riwayat kejadian TERVERIFIKASI, terbaru dahulu, berhalaman, dengan filter."""
    serializer_class = KejadianSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = (Kejadian.objects.aktif().terverifikasi().dengan_koordinat().select_related(*_REL))
        return terapkan_filter(qs, self.request.query_params).order_by("-waktu_kejadian")


class PetaView(APIView):
    """FR-17..FR-20: GeoJSON FeatureCollection kejadian terverifikasi (tanpa paginasi).
    Filter: jenis, tingkat, wilayah, tanggal_mulai, tanggal_akhir."""
    permission_classes = [AllowAny]

    def get(self, request):
        qs = Kejadian.objects.aktif().terverifikasi().koordinat()
        qs = terapkan_filter(qs, request.query_params)
        baris = qs.order_by("-waktu_kejadian").values(
            "id", "judul", "jenis__nama", "tingkat__nama", "tingkat__kode_warna",
            "wilayah__nama", "waktu_kejadian", "lon", "lat")
        fitur = [{
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [b["lon"], b["lat"]]},
            "properties": {
                "id": b["id"], "judul": b["judul"], "jenis": b["jenis__nama"],
                "tingkat": b["tingkat__nama"], "warna": b["tingkat__kode_warna"],
                "wilayah": b["wilayah__nama"], "waktu_kejadian": b["waktu_kejadian"],
                "detail_url": f"/api/kejadian/{b['id']}/"}} for b in baris]
        return Response({"type": "FeatureCollection", "features": fitur})
