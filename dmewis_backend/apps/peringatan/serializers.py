from django.db import transaction
from rest_framework import serializers

from apps.master.models import Wilayah
from .models import Peringatan, PeringatanWilayah


class PeringatanSerializer(serializers.ModelSerializer):
    wilayah = serializers.PrimaryKeyRelatedField(
        queryset=Wilayah.objects.all(), many=True, write_only=True, allow_empty=False,
        error_messages={"empty": "Pilih minimal satu wilayah terdampak."})
    wilayah_terdampak = serializers.SerializerMethodField()
    tingkat_nama = serializers.CharField(source="tingkat.nama", read_only=True)
    tingkat_warna = serializers.CharField(source="tingkat.kode_warna", read_only=True)
    dibuat_oleh_nama = serializers.CharField(source="dibuat_oleh.nama_pengguna", read_only=True)
    kejadian_judul = serializers.CharField(source="kejadian.judul", read_only=True, default=None)

    class Meta:
        model = Peringatan
        fields = ["id", "judul", "isi", "tingkat", "tingkat_nama", "tingkat_warna",
                  "kejadian", "kejadian_judul", "wilayah", "wilayah_terdampak", "status",
                  "berlaku_mulai", "berlaku_sampai", "dibuat_oleh", "dibuat_oleh_nama",
                  "diterbitkan_oleh"]
        read_only_fields = ["status", "dibuat_oleh", "diterbitkan_oleh"]
        extra_kwargs = {"judul": {"allow_blank": False}, "isi": {"allow_blank": False}}

    def get_wilayah_terdampak(self, obj):
        return [{"id": pw.wilayah_id, "nama": pw.wilayah.nama} for pw in obj.wilayah_terdampak.all()]

    def validate(self, d):
        inst = self.instance
        if inst is not None and inst.status != Peringatan.DRAF:  # FR-27
            raise serializers.ValidationError(
                {"detail": "Hanya peringatan berstatus Draf yang dapat diubah."})
        mulai = d.get("berlaku_mulai", inst.berlaku_mulai if inst else None)
        sampai = d.get("berlaku_sampai", inst.berlaku_sampai if inst else None)
        if mulai and sampai and sampai <= mulai:  # aturan bisnis 6.3
            raise serializers.ValidationError(
                {"berlaku_sampai": "Waktu berakhir harus lebih akhir daripada waktu mulai."})
        return d

    def _simpan_wilayah(self, peringatan, daftar):
        PeringatanWilayah.objects.filter(peringatan=peringatan).delete()
        PeringatanWilayah.objects.bulk_create(
            [PeringatanWilayah(peringatan=peringatan, wilayah=w) for w in daftar])

    @transaction.atomic
    def create(self, validated):
        daftar = validated.pop("wilayah")
        p = Peringatan.objects.create(dibuat_oleh=self.context["request"].user, **validated)
        self._simpan_wilayah(p, daftar)
        return p

    @transaction.atomic
    def update(self, instance, validated):
        daftar = validated.pop("wilayah", None)
        for k, v in validated.items():
            setattr(instance, k, v)
        instance.save()
        if daftar is not None:
            self._simpan_wilayah(instance, daftar)
        return instance
