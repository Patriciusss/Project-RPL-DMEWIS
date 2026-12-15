from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Pengguna


class PenggunaSerializer(serializers.ModelSerializer):
    kata_sandi = serializers.CharField(source="password", write_only=True, required=False,
                                       style={"input_type": "password"})
    peran = serializers.ChoiceField(choices=[Pengguna.PERAN_ADMIN, Pengguna.PERAN_PETUGAS],
                                    error_messages={"invalid_choice": "Peran harus 'administrator' atau 'petugas'."})

    class Meta:
        model = Pengguna
        fields = ["id", "nama_pengguna", "kata_sandi", "nama_lengkap",
                  "peran", "status_aktif"]

    def validate_kata_sandi(self, value):
        validate_password(value)
        return value

    def validate(self, data):
        if self.instance is None and not data.get("password"):
            raise serializers.ValidationError({"kata_sandi": "Kata sandi wajib diisi untuk akun baru."})
        yang_login = self.context["request"].user
        if self.instance is not None and self.instance.pk == yang_login.pk:
            if data.get("status_aktif") is False:
                raise serializers.ValidationError(
                    {"status_aktif": "Anda tidak dapat menonaktifkan akun sendiri."})
            if "peran" in data and data["peran"] != yang_login.peran:
                raise serializers.ValidationError(
                    {"peran": "Anda tidak dapat mengubah peran akun sendiri."})
        return data

    def create(self, validated):
        sandi = validated.pop("password")
        pengguna = Pengguna(**validated)
        pengguna.set_password(sandi)
        pengguna.save()
        return pengguna

    def update(self, instance, validated):
        sandi = validated.pop("password", None)
        for k, v in validated.items():
            setattr(instance, k, v)
        if sandi:
            instance.set_password(sandi)
        instance.save()
        return instance


class LoginSerializer(serializers.Serializer):
    nama_pengguna = serializers.CharField()
    kata_sandi = serializers.CharField(style={"input_type": "password"})
