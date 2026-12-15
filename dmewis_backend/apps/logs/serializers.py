from rest_framework import serializers

from .models import LogAktivitas


class LogAktivitasSerializer(serializers.ModelSerializer):
    pengguna_nama = serializers.CharField(source="pengguna.nama_pengguna", read_only=True, default=None)

    class Meta:
        model = LogAktivitas
        fields = ["id", "pengguna", "pengguna_nama", "aksi", "objek", "waktu", "keterangan"]
