from django.utils import timezone
from rest_framework import serializers

from apps.common.fields import titik
from .models import Kejadian


class KejadianSerializer(serializers.ModelSerializer):
    lintang = serializers.FloatField(
        source="lat", min_value=-90, max_value=90,
        error_messages={"min_value": "Lintang harus antara -90 dan 90.",
                        "max_value": "Lintang harus antara -90 dan 90.",
                        "invalid": "Lintang harus berupa angka."})
    bujur = serializers.FloatField(
        source="lon", min_value=-180, max_value=180,
        error_messages={"min_value": "Bujur harus antara -180 dan 180.",
                        "max_value": "Bujur harus antara -180 dan 180.",
                        "invalid": "Bujur harus berupa angka."})
    jenis_nama = serializers.CharField(source="jenis.nama", read_only=True)
    tingkat_nama = serializers.CharField(source="tingkat.nama", read_only=True)
    tingkat_warna = serializers.CharField(source="tingkat.kode_warna", read_only=True)
    wilayah_nama = serializers.CharField(source="wilayah.nama", read_only=True)
    provinsi_nama = serializers.SerializerMethodField()
    dibuat_oleh_nama = serializers.CharField(source="dibuat_oleh.nama_pengguna", read_only=True)

    class Meta:
        model = Kejadian
        fields = ["id", "jenis", "jenis_nama", "tingkat", "tingkat_nama", "tingkat_warna",
                  "wilayah", "wilayah_nama", "provinsi_nama", "judul", "deskripsi",
                  "waktu_kejadian", "lintang", "bujur", "sumber", "status_verifikasi",
                  "dibuat_oleh", "dibuat_oleh_nama", "diverifikasi_oleh", "dibuat_pada"]
        read_only_fields = ["status_verifikasi", "dibuat_oleh", "diverifikasi_oleh", "dibuat_pada"]
        extra_kwargs = {
            "deskripsi": {"required": True, "allow_null": False, "allow_blank": False},
            "judul": {"allow_blank": False},
            "sumber": {"required": False, "allow_null": True, "allow_blank": True},
        }

    def get_provinsi_nama(self, obj):
        w = obj.wilayah
        return w.induk_wilayah.nama if w.induk_wilayah_id else w.nama

    def validate_waktu_kejadian(self, v):
        if v > timezone.now():  # FR-12
            raise serializers.ValidationError("Waktu kejadian tidak boleh melebihi waktu saat ini.")
        return v

    def create(self, validated):
        lat, lon = validated.pop("lat"), validated.pop("lon")
        return Kejadian.objects.create(
            lokasi=titik(lon, lat), dibuat_oleh=self.context["request"].user, **validated)

    def update(self, instance, validated):
        lat, lon = validated.pop("lat", None), validated.pop("lon", None)
        for k, v in validated.items():
            setattr(instance, k, v)
        if lat is not None or lon is not None:
            instance.lokasi = titik(lon if lon is not None else instance.lon,
                                    lat if lat is not None else instance.lat)
        instance.save()
        instance.__dict__.pop("lat", None)  # anotasi lama tidak berlaku lagi
        instance.__dict__.pop("lon", None)
        return instance

    def to_representation(self, instance):
        # Instance hasil create/update tidak punya (atau punya anotasi usang) lon/lat: muat ulang.
        if not hasattr(instance, "lat"):
            instance = (Kejadian.objects.dengan_koordinat()
                        .select_related("jenis", "tingkat", "wilayah__induk_wilayah", "dibuat_oleh")
                        .get(pk=instance.pk))
        return super().to_representation(instance)
