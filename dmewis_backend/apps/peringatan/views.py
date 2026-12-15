from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.common.mixins import LogMixin
from apps.common.permissions import IsAdministrator, IsPetugasAtauAdministrator
from apps.logs.services import catat
from .models import Peringatan
from .serializers import PeringatanSerializer
from .services import sinkronkan_kedaluwarsa

_REL = ("tingkat", "kejadian", "dibuat_oleh")


class PeringatanViewSet(LogMixin, mixins.CreateModelMixin, mixins.RetrieveModelMixin,
                        mixins.UpdateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    Publik: hanya peringatan aktif (diterbitkan & masih berlaku) - FR-30.
    Petugas/Admin: seluruh riwayat dengan semua status - FR-31 (filter ?status=, ?tingkat=).
    Buat/ubah draf: petugas & admin (FR-26, FR-27). Terbitkan/cabut: admin (FR-28, FR-29).
    """
    serializer_class = PeringatanSerializer
    log_tipe = "peringatan"

    def get_queryset(self):
        sinkronkan_kedaluwarsa()
        qs = (Peringatan.objects.select_related(*_REL)
              .prefetch_related("wilayah_terdampak__wilayah"))
        u = self.request.user
        if not u.is_authenticated:
            return qs.aktif()
        p = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("tingkat"):
            qs = qs.filter(tingkat_id=p["tingkat"])
        return qs

    def get_permissions(self):
        if self.action in ("list", "retrieve", "aktif"):
            return [AllowAny()]
        if self.action in ("terbitkan", "cabut"):
            return [IsAdministrator()]
        return [IsPetugasAtauAdministrator()]

    @action(detail=False, methods=["get"], url_path="aktif", pagination_class=None)
    def aktif(self, request):
        """Notifikasi simulasi untuk beranda & dashboard (FR-30)."""
        sinkronkan_kedaluwarsa()
        qs = (Peringatan.objects.aktif().select_related(*_REL)
              .prefetch_related("wilayah_terdampak__wilayah").order_by("-tingkat__urutan", "-berlaku_mulai"))
        return Response(self.get_serializer(qs, many=True).data)

    @action(detail=True, methods=["post"], url_path="terbitkan")
    def terbitkan(self, request, pk=None):
        p = self.get_object()
        if p.status != Peringatan.DRAF:
            return Response({"detail": "Hanya peringatan berstatus Draf yang dapat diterbitkan."}, status=409)
        if p.berlaku_sampai <= timezone.now():
            return Response({"detail": "Waktu berakhir sudah lewat; ubah masa berlaku sebelum menerbitkan."},
                            status=400)
        p.status, p.diterbitkan_oleh = Peringatan.DITERBITKAN, request.user
        p.save(update_fields=["status", "diterbitkan_oleh"])
        catat(request.user, "terbit", self._objek(p), f"Peringatan diterbitkan: {p.judul}")
        return Response(self.get_serializer(p).data)

    @action(detail=True, methods=["post"], url_path="cabut")
    def cabut(self, request, pk=None):
        p = self.get_object()
        if p.status != Peringatan.DITERBITKAN:
            return Response({"detail": "Hanya peringatan yang sedang diterbitkan yang dapat dicabut."}, status=409)
        p.status = Peringatan.DICABUT
        p.save(update_fields=["status"])
        catat(request.user, "cabut", self._objek(p), f"Peringatan dicabut: {p.judul}")
        return Response(self.get_serializer(p).data)
