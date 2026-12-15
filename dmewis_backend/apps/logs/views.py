from django.db.models import Q
from rest_framework import viewsets

from apps.common.dates import rentang_tanggal
from apps.common.permissions import IsAdministrator
from .models import LogAktivitas
from .serializers import LogAktivitasSerializer


class LogAktivitasViewSet(viewsets.ReadOnlyModelViewSet):
    """FR-37: hanya administrator. Filter: pengguna, aksi, objek, q, tanggal_mulai, tanggal_akhir."""
    serializer_class = LogAktivitasSerializer
    permission_classes = [IsAdministrator]

    def get_queryset(self):
        p = self.request.query_params
        qs = LogAktivitas.objects.select_related("pengguna")
        if p.get("pengguna"):
            qs = qs.filter(pengguna_id=p["pengguna"])
        if p.get("aksi"):
            qs = qs.filter(aksi=p["aksi"])
        if p.get("objek"):
            qs = qs.filter(objek__istartswith=p["objek"])
        if p.get("q"):
            qs = qs.filter(Q(keterangan__icontains=p["q"]) | Q(objek__icontains=p["q"]))
        mulai, sampai = rentang_tanggal(p)
        if mulai:
            qs = qs.filter(waktu__gte=mulai)
        if sampai:
            qs = qs.filter(waktu__lt=sampai)
        return qs
