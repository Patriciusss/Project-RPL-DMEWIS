from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from apps.common.mixins import LogMixin
from apps.common.permissions import IsAdministrator
from .models import JenisBencana, TingkatKejadian, Wilayah
from .serializers import JenisBencanaSerializer, TingkatKejadianSerializer, WilayahSerializer


class MasterViewSet(LogMixin, viewsets.ModelViewSet):
    """Baca: publik (dibutuhkan filter & formulir). Tulis: administrator (FR-05, FR-06, FR-07)."""
    pagination_class = None

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [AllowAny()]
        return [IsAdministrator()]


class JenisBencanaViewSet(MasterViewSet):
    queryset = JenisBencana.objects.all()
    serializer_class = JenisBencanaSerializer
    log_tipe = "jenis_bencana"


class TingkatKejadianViewSet(MasterViewSet):
    queryset = TingkatKejadian.objects.all()
    serializer_class = TingkatKejadianSerializer
    log_tipe = "tingkat_kejadian"


class WilayahViewSet(MasterViewSet):
    """Filter: ?jenis_wilayah=provinsi|kabupaten_kota, ?induk=<id provinsi>"""
    serializer_class = WilayahSerializer
    log_tipe = "wilayah"

    def get_queryset(self):
        qs = Wilayah.objects.select_related("induk_wilayah")
        p = self.request.query_params
        if p.get("jenis_wilayah"):
            qs = qs.filter(jenis_wilayah=p["jenis_wilayah"])
        if p.get("induk"):
            qs = qs.filter(induk_wilayah_id=p["induk"])
        return qs
