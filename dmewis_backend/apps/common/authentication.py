from rest_framework.authentication import SessionAuthentication


class SessionAuthentication401(SessionAuthentication):
    """Sesi Django + pemeriksaan CSRF (NFR-03). Mengembalikan 401 (bukan 403) bila belum login."""

    def authenticate_header(self, request):
        return "Session"
