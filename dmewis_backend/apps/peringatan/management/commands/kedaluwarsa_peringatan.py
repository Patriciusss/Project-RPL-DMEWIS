from django.core.management.base import BaseCommand

from apps.peringatan.services import sinkronkan_kedaluwarsa


class Command(BaseCommand):
    help = "Ubah peringatan Diterbitkan yang lewat waktu berakhir menjadi Berakhir (opsional: jalankan via cron)."

    def handle(self, *args, **o):
        self.stdout.write(f"{sinkronkan_kedaluwarsa()} peringatan diubah menjadi Berakhir.")
