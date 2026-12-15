from rest_framework.permissions import BasePermission


class IsAdministrator(BasePermission):
    message = "Hanya administrator yang dapat melakukan aksi ini."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.peran == "administrator")


class IsPetugasAtauAdministrator(BasePermission):
    message = "Anda harus masuk sebagai petugas atau administrator."

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.peran in ("petugas", "administrator"))
