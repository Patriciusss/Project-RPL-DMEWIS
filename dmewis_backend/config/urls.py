from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts import views as akun
from apps.dashboard.views import DashboardView
from apps.kejadian.views import KejadianViewSet, PetaView, RiwayatView
from apps.laporan.views import LaporanExcelView, LaporanPdfView, LaporanView
from apps.logs.views import LogAktivitasViewSet
from apps.master import views as master
from apps.peringatan.views import PeringatanViewSet

router = DefaultRouter()
router.register("pengguna", akun.PenggunaViewSet, basename="pengguna")
router.register("jenis-bencana", master.JenisBencanaViewSet, basename="jenis-bencana")
router.register("tingkat-kejadian", master.TingkatKejadianViewSet, basename="tingkat-kejadian")
router.register("wilayah", master.WilayahViewSet, basename="wilayah")
router.register("kejadian", KejadianViewSet, basename="kejadian")
router.register("peringatan", PeringatanViewSet, basename="peringatan")
router.register("log", LogAktivitasViewSet, basename="log")

urlpatterns = [
    path("api/auth/csrf/", akun.CsrfView.as_view()),
    path("api/auth/login/", akun.LoginView.as_view()),
    path("api/auth/logout/", akun.LogoutView.as_view()),
    path("api/auth/me/", akun.MeView.as_view()),
    path("api/riwayat/", RiwayatView.as_view()),
    path("api/peta/", PetaView.as_view()),
    path("api/dashboard/", DashboardView.as_view()),
    path("api/laporan/", LaporanView.as_view()),
    path("api/laporan/pdf/", LaporanPdfView.as_view()),
    path("api/laporan/excel/", LaporanExcelView.as_view()),
    path("api/", include(router.urls)),
]
