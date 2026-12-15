"""Penyaji berkas antarmuka frontend (HTML/CSS/JS) satu-origin dengan backend."""
import mimetypes
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse
from django.views.decorators.cache import never_cache

FRONTEND_DIR = Path(settings.BASE_DIR) / "frontend"

_MIME_OVERRIDE = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}


@never_cache
def beranda_frontend(request):
    """Sajikan entry-point SPA frontend/index.html."""
    index = FRONTEND_DIR / "index.html"
    if not index.exists():
        raise Http404("Berkas frontend/index.html belum tersedia.")
    return HttpResponse(index.read_text(encoding="utf-8"), content_type="text/html; charset=utf-8")


def aset_frontend(request, path):
    """Sajikan berkas statis frontend dengan MIME type yang konsisten di Windows/Linux."""
    root = FRONTEND_DIR.resolve()
    target = (root / path).resolve()
    if root not in target.parents or not target.is_file():
        raise Http404("Aset frontend tidak ditemukan.")
    mime = _MIME_OVERRIDE.get(target.suffix.lower())
    if not mime:
        mime, _ = mimetypes.guess_type(str(target))
    return FileResponse(target.open("rb"), content_type=mime or "application/octet-stream")
