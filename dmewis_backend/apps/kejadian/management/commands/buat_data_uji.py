from django.core.management.base import BaseCommand
from django.db import connection

SUMBER = "Data uji performa"


class Command(BaseCommand):
    help = "Membuat N kejadian simulasi terverifikasi untuk uji kinerja (NFR-05/06/07). Gunakan --hapus untuk membersihkan."

    def add_arguments(self, parser):
        parser.add_argument("--jumlah", type=int, default=1000)
        parser.add_argument("--hapus", action="store_true", help="Hapus data uji yang pernah dibuat")

    def handle(self, *args, **o):
        with connection.cursor() as c:
            if o["hapus"]:
                c.execute("DELETE FROM kejadian WHERE sumber = %s", [SUMBER])
                self.stdout.write(f"{c.rowcount} data uji dihapus.")
                return
            c.execute("""
                WITH j AS (SELECT array_agg(idjenisbencana) a FROM jenisbencana),
                     t AS (SELECT array_agg(idtingkatkejadian) a FROM tingkatkejadian),
                     w AS (SELECT array_agg(idwilayah) a FROM wilayah WHERE jeniswilayah = 'kabupaten_kota'),
                     u AS (SELECT min(idpengguna) id FROM pengguna)
                INSERT INTO kejadian (jenisid, tingkatid, wilayahid, judul, deskripsi, waktukejadian,
                                      lokasi, sumber, statusverifikasi, dibuatoleh, diverifikasioleh)
                SELECT j.a[1 + floor(random() * array_length(j.a, 1))::int],
                       t.a[1 + floor(random() * array_length(t.a, 1))::int],
                       w.a[1 + floor(random() * array_length(w.a, 1))::int],
                       'Data uji #' || g, 'Data simulasi untuk uji kinerja.',
                       NOW() - random() * interval '900 days',
                       ST_SetSRID(ST_MakePoint(95 + random() * 45, -10 + random() * 15), 4326),
                       %s, 'terverifikasi', u.id, u.id
                FROM generate_series(1, %s) g, j, t, w, u
            """, [SUMBER, o["jumlah"]])
            self.stdout.write(f"{c.rowcount} data uji dibuat.")
