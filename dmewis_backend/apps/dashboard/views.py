from django.db.models import Count
from django.db.models.functions import Coalesce, TruncMonth, TruncYear
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.kejadian.models import Kejadian
from apps.kejadian.services import terapkan_filter
from apps.master.models import JenisBencana, TingkatKejadian
from apps.peringatan.models import Peringatan
from apps.peringatan.services import sinkronkan_kedaluwarsa


class DashboardView(APIView):
    """
    FR-21..FR-25 dalam satu permintaan (NFR-05). Menghitung kejadian TERVERIFIKASI saja.
    Parameter: tanggal_mulai, tanggal_akhir (periode), jenis, tingkat, wilayah (opsional).
    """
    permission_classes = [AllowAny]

    def get(self, request):
        sinkronkan_kedaluwarsa()
        qs = terapkan_filter(Kejadian.objects.aktif().terverifikasi(), request.query_params)

        def hitung(kolom):
            return dict(qs.values_list(kolom).annotate(n=Count("id")).order_by())

        per_tingkat_n, per_jenis_n = hitung("tingkat_id"), hitung("jenis_id")
        per_tingkat = [{"id": t.id, "nama": t.nama, "warna": t.kode_warna,
                        "jumlah": per_tingkat_n.get(t.id, 0)} for t in TingkatKejadian.objects.all()]
        per_jenis = [{"id": j.id, "nama": j.nama, "jumlah": per_jenis_n.get(j.id, 0)}
                     for j in JenisBencana.objects.all()]

        per_wilayah = list(
            qs.values("wilayah_id", "wilayah__nama", "wilayah__induk_wilayah__nama")
            .annotate(jumlah=Count("id")).order_by("-jumlah", "wilayah__nama"))
        per_wilayah = [{"id": w["wilayah_id"], "nama": w["wilayah__nama"],
                        "provinsi": w["wilayah__induk_wilayah__nama"] or w["wilayah__nama"],
                        "jumlah": w["jumlah"]} for w in per_wilayah]
        per_provinsi = list(
            qs.annotate(prov=Coalesce("wilayah__induk_wilayah__nama", "wilayah__nama"))
            .values("prov").annotate(jumlah=Count("id")).order_by("-jumlah", "prov"))

        bulanan = (qs.annotate(p=TruncMonth("waktu_kejadian")).values("p")
                   .annotate(jumlah=Count("id")).order_by("p"))
        tahunan = (qs.annotate(p=TruncYear("waktu_kejadian")).values("p")
                   .annotate(jumlah=Count("id")).order_by("p"))

        return Response({
            "total_kejadian": qs.count(),
            "peringatan_aktif": Peringatan.objects.aktif().count(),
            "per_tingkat": per_tingkat,
            "per_jenis": per_jenis,
            "per_wilayah": per_wilayah,
            "per_provinsi": [{"provinsi": x["prov"], "jumlah": x["jumlah"]} for x in per_provinsi],
            "tren_bulanan": [{"periode": x["p"].strftime("%Y-%m"), "jumlah": x["jumlah"]} for x in bulanan],
            "tren_tahunan": [{"periode": x["p"].strftime("%Y"), "jumlah": x["jumlah"]} for x in tahunan],
        })
