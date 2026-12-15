import re

from rest_framework import serializers

from .models import JenisBencana, TingkatKejadian, Wilayah


class JenisBencanaSerializer(serializers.ModelSerializer):
    class Meta:
        model = JenisBencana
        fields = ["id", "nama", "deskripsi"]


class TingkatKejadianSerializer(serializers.ModelSerializer):
    class Meta:
        model = TingkatKejadian
        fields = ["id", "nama", "urutan", "kode_warna"]

    def validate_kode_warna(self, v):
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", v):
            raise serializers.ValidationError("Kode warna harus berformat heksadesimal, mis. #FF9800.")
        return v.upper()


class WilayahSerializer(serializers.ModelSerializer):
    induk_nama = serializers.CharField(source="induk_wilayah.nama", read_only=True, default=None)
    jenis_wilayah = serializers.ChoiceField(
        choices=[Wilayah.PROVINSI, Wilayah.KABUPATEN_KOTA],
        error_messages={"invalid_choice": "Jenis wilayah harus 'provinsi' atau 'kabupaten_kota'."})

    class Meta:
        model = Wilayah
        fields = ["id", "nama", "jenis_wilayah", "induk_wilayah", "induk_nama"]

    def validate(self, d):
        inst = self.instance
        jenis = d.get("jenis_wilayah", inst.jenis_wilayah if inst else None)
        induk = d.get("induk_wilayah", inst.induk_wilayah if inst else None)
        nama = d.get("nama", inst.nama if inst else None)
        if jenis == Wilayah.PROVINSI and induk is not None:
            raise serializers.ValidationError({"induk_wilayah": "Provinsi tidak boleh memiliki induk wilayah."})
        if jenis == Wilayah.KABUPATEN_KOTA:
            if induk is None:
                raise serializers.ValidationError({"induk_wilayah": "Kabupaten/kota harus memiliki provinsi induk."})
            if induk.jenis_wilayah != Wilayah.PROVINSI:
                raise serializers.ValidationError({"induk_wilayah": "Induk wilayah harus berupa provinsi."})
        dup = Wilayah.objects.filter(nama__iexact=nama, induk_wilayah=induk)
        if inst:
            dup = dup.exclude(pk=inst.pk)
        if dup.exists():
            raise serializers.ValidationError({"nama": "Wilayah dengan nama tersebut sudah ada pada induk yang sama."})
        return d
