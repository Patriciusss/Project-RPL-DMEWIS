"""Dukungan kolom PostGIS GEOMETRY(Point, 4326) tanpa GDAL/GeoDjango.

Penulisan memakai ekspresi SQL (ST_SetSRID(ST_MakePoint(bujur, lintang), 4326)),
pembacaan memakai anotasi ST_X/ST_Y (lihat KejadianQuerySet.koordinat).
"""
from django.db import models
from django.db.models import FloatField, Func, Value


class PointField(models.Field):
    description = "PostGIS geometry(Point, 4326)"

    def db_type(self, connection):
        return "geometry(Point,4326)"

    def from_db_value(self, value, expression, connection):
        return value  # EWKB heksadesimal; tidak dipakai langsung


def titik(bujur, lintang):
    """Ekspresi SQL pembuat titik WGS84. Urutan argumen: (bujur/x, lintang/y)."""
    return Func(
        Func(Value(float(bujur)), Value(float(lintang)),
             function="ST_MakePoint", output_field=FloatField()),
        Value(4326),
        function="ST_SetSRID", output_field=PointField())
