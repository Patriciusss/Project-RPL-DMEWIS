from django.utils import timezone

from apps.logs.services import catat


class LogMixin:
    """Mencatat tambah/ubah/hapus ke log aktivitas (FR-36). Set `log_tipe` pada viewset."""
    log_tipe = None

    def _objek(self, obj):
        return f"{self.log_tipe}#{obj.pk}"

    def _label(self, obj):
        return getattr(obj, "judul", None) or getattr(obj, "nama", None) or str(obj)

    def perform_create(self, serializer):
        obj = serializer.save()
        catat(self.request.user, "tambah", self._objek(obj),
              f"Menambah {self.log_tipe}: {self._label(obj)}")

    def perform_update(self, serializer):
        obj = serializer.save()
        catat(self.request.user, "ubah", self._objek(obj),
              f"Mengubah {self.log_tipe}: {self._label(obj)}")

    def perform_destroy(self, instance):
        objek, label = self._objek(instance), self._label(instance)
        instance.delete()
        catat(self.request.user, "hapus", objek, f"Menghapus {self.log_tipe}: {label}")
