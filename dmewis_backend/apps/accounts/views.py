from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import mixins, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.authentication import SessionAuthentication401
from apps.common.mixins import LogMixin
from apps.common.permissions import IsAdministrator
from .models import Pengguna
from .serializers import LoginSerializer, PenggunaSerializer


def _data_pengguna(u):
    return {"id": u.pk, "nama_pengguna": u.nama_pengguna, "nama_lengkap": u.nama_lengkap,
            "peran": u.peran}


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """GET: memasang cookie csrftoken dan mengembalikan tokennya. Panggil sebelum login."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class LoginView(APIView):
    """FR-01. Body: {"nama_pengguna": "...", "kata_sandi": "..."}"""
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        # Login tanpa sesi tetap diperiksa CSRF-nya.
        SessionAuthentication401().enforce_csrf(request)
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        pengguna = authenticate(request, nama_pengguna=s.validated_data["nama_pengguna"],
                                password=s.validated_data["kata_sandi"])
        if pengguna is None:  # salah sandi, tidak ada, atau nonaktif -> pesan sama
            return Response({"detail": "Nama pengguna atau kata sandi salah, atau akun nonaktif."},
                            status=401)
        login(request, pengguna)
        return Response({**_data_pengguna(pengguna), "csrfToken": get_token(request)})


class LogoutView(APIView):
    """FR-02."""
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        return Response({"detail": "Anda telah keluar."})


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(_data_pengguna(request.user))


class PenggunaViewSet(LogMixin, mixins.CreateModelMixin, mixins.RetrieveModelMixin,
                      mixins.UpdateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    """FR-03. Hanya administrator. Tidak ada DELETE: akun dinonaktifkan lewat status_aktif=false."""
    queryset = Pengguna.objects.order_by("nama_pengguna")
    serializer_class = PenggunaSerializer
    permission_classes = [IsAdministrator]
    log_tipe = "pengguna"
