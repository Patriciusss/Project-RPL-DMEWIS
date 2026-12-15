"""Tes otomatis backend DMEWIS. Setiap tes dipetakan ke TC-xx pada dokumen test case (Anggota A)."""
import io
from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import Pengguna
from apps.common.fields import titik
from apps.kejadian.models import Kejadian
from apps.logs.models import LogAktivitas
from apps.master.models import JenisBencana, TingkatKejadian, Wilayah
from apps.peringatan.models import Peringatan


class Dasar(TestCase):
    @classmethod
    def setUpTestData(cls):
        mk = Pengguna.objects.create_pengguna
        cls.admin = mk("admin", "admin12345", nama_lengkap="Admin", peran="administrator")
        cls.petugas = mk("petugas", "petugas12345", nama_lengkap="Petugas", peran="petugas")
        cls.banjir = JenisBencana.objects.create(nama="Banjir")
        cls.gempa = JenisBencana.objects.create(nama="Gempa Bumi")
        cls.rendah = TingkatKejadian.objects.create(nama="Rendah", urutan=1, kode_warna="#4CAF50")
        cls.tinggi = TingkatKejadian.objects.create(nama="Tinggi", urutan=3, kode_warna="#FF9800")
        cls.sulsel = Wilayah.objects.create(nama="Sulawesi Selatan", jenis_wilayah="provinsi")
        cls.mks = Wilayah.objects.create(nama="Kota Makassar", jenis_wilayah="kabupaten_kota",
                                         induk_wilayah=cls.sulsel)
        cls.gowa = Wilayah.objects.create(nama="Kabupaten Gowa", jenis_wilayah="kabupaten_kota",
                                          induk_wilayah=cls.sulsel)

    def kejadian(self, judul="K", jenis=None, tingkat=None, wilayah=None, status="terverifikasi",
                 hari=1, lon=119.4, lat=-5.1):
        return Kejadian.objects.create(
            jenis=jenis or self.banjir, tingkat=tingkat or self.tinggi, wilayah=wilayah or self.mks,
            judul=judul, deskripsi="d", waktu_kejadian=timezone.now() - timedelta(days=hari),
            lokasi=titik(lon, lat), status_verifikasi=status, dibuat_oleh=self.petugas)

    def masuk(self, pengguna):
        c = APIClient()
        c.force_login(pengguna)
        return c

    def payload(self, **o):
        d = {"jenis": self.banjir.pk, "tingkat": self.tinggi.pk, "wilayah": self.mks.pk,
             "judul": "Banjir uji", "deskripsi": "Genangan", "sumber": "Simulasi",
             "waktu_kejadian": (timezone.now() - timedelta(hours=2)).isoformat(),
             "lintang": -5.15, "bujur": 119.43}
        d.update(o)
        return d


class TesAutentikasi(Dasar):
    def test_tc01_login_benar(self):  # TC-01
        c = APIClient()
        r = c.post("/api/auth/login/", {"nama_pengguna": "admin", "kata_sandi": "admin12345"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["peran"], "administrator")
        self.assertEqual(c.get("/api/auth/me/").status_code, 200)

    def test_tc02_login_salah(self):  # TC-02
        r = APIClient().post("/api/auth/login/", {"nama_pengguna": "admin", "kata_sandi": "salah"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertIn("salah", r.data["detail"])

    def test_tc03_logout(self):  # TC-03
        c = self.masuk(self.admin)
        self.assertEqual(c.post("/api/auth/logout/").status_code, 200)
        self.assertEqual(c.get("/api/auth/me/").status_code, 401)

    def test_tc04_tc05_admin_kelola_akun(self):  # TC-04, TC-05
        c = self.masuk(self.admin)
        r = c.post("/api/pengguna/", {"nama_pengguna": "baru", "kata_sandi": "rahasia123",
                                      "nama_lengkap": "Baru", "peran": "petugas"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertNotIn("kata_sandi", r.data)
        self.assertEqual(APIClient().post("/api/auth/login/", {"nama_pengguna": "baru", "kata_sandi": "rahasia123"},
                                          format="json").status_code, 200)
        c.patch(f"/api/pengguna/{r.data['id']}/", {"status_aktif": False}, format="json")
        self.assertEqual(APIClient().post("/api/auth/login/", {"nama_pengguna": "baru", "kata_sandi": "rahasia123"},
                                          format="json").status_code, 401)

    def test_tc06_tc07_pembatasan_akses(self):  # TC-06, TC-07, TC-52
        self.assertEqual(self.masuk(self.petugas).get("/api/pengguna/").status_code, 403)
        self.assertEqual(APIClient().post("/api/kejadian/", self.payload(), format="json").status_code, 401)
        self.assertEqual(self.masuk(self.petugas).get("/api/log/").status_code, 403)

    def test_tc51_kata_sandi_hash(self):  # TC-51
        self.assertTrue(Pengguna.objects.get(nama_pengguna="admin").password.startswith("pbkdf2_sha256$"))

    def test_tc53_csrf(self):  # TC-53 (CSRF)
        c = APIClient(enforce_csrf_checks=True)
        c.force_login(self.petugas)
        self.assertEqual(c.post("/api/kejadian/", self.payload(), format="json").status_code, 403)


class TesMaster(Dasar):
    def test_tc08_tambah_jenis(self):  # TC-08
        r = self.masuk(self.admin).post("/api/jenis-bencana/", {"nama": "Tsunami"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(any(j["nama"] == "Tsunami" for j in APIClient().get("/api/jenis-bencana/").data))

    def test_tc09_hapus_jenis_dipakai(self):  # TC-09
        self.kejadian()
        r = self.masuk(self.admin).delete(f"/api/jenis-bencana/{self.banjir.pk}/")
        self.assertEqual(r.status_code, 409)
        self.assertIn("dipakai", r.data["detail"])

    def test_tc10_ubah_warna(self):  # TC-10
        self.masuk(self.admin).patch(f"/api/tingkat-kejadian/{self.tinggi.pk}/", {"kode_warna": "#112233"}, format="json")
        self.kejadian()
        f = APIClient().get("/api/peta/").data["features"][0]
        self.assertEqual(f["properties"]["warna"], "#112233")
        r = self.masuk(self.admin).patch(f"/api/tingkat-kejadian/{self.tinggi.pk}/", {"kode_warna": "merah"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_tc11_tambah_wilayah(self):  # TC-11
        r = self.masuk(self.admin).post("/api/wilayah/", {"nama": "Kabupaten Maros", "jenis_wilayah": "kabupaten_kota",
                                                            "induk_wilayah": self.sulsel.pk}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        r = self.masuk(self.admin).post("/api/wilayah/", {"nama": "Kabupaten Maros", "jenis_wilayah": "kabupaten_kota",
                                                            "induk_wilayah": self.sulsel.pk}, format="json")
        self.assertEqual(r.status_code, 400)


class TesKejadian(Dasar):
    def test_tc12_tambah_valid(self):  # TC-12, TC-49
        r = self.masuk(self.petugas).post("/api/kejadian/", self.payload(), format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status_verifikasi"], "belum_diverifikasi")
        self.assertAlmostEqual(r.data["lintang"], -5.15)
        self.assertAlmostEqual(r.data["bujur"], 119.43)
        self.assertTrue(LogAktivitas.objects.filter(aksi="tambah", objek=f"kejadian#{r.data['id']}",
                                                    pengguna=self.petugas).exists())

    def test_tc13_wajib_kosong(self):  # TC-13
        p = self.payload()
        p.pop("wilayah"); p["deskripsi"] = ""
        r = self.masuk(self.petugas).post("/api/kejadian/", p, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("wilayah", r.data); self.assertIn("deskripsi", r.data)
        self.assertEqual(Kejadian.objects.count(), 0)

    def test_tc14_tc15_koordinat(self):  # TC-14, TC-15
        c = self.masuk(self.petugas)
        r = c.post("/api/kejadian/", self.payload(lintang=95), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("-90 dan 90", r.data["lintang"][0])
        r = c.post("/api/kejadian/", self.payload(bujur=-200), format="json")
        self.assertIn("-180 dan 180", r.data["bujur"][0])

    def test_tc16_waktu_masa_depan(self):  # TC-16
        f = (timezone.now() + timedelta(days=1)).isoformat()
        r = self.masuk(self.petugas).post("/api/kejadian/", self.payload(waktu_kejadian=f), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("waktu_kejadian", r.data)

    def test_tc17_ubah(self):  # TC-17
        k = self.kejadian(lon=100, lat=1)
        r = self.masuk(self.petugas).patch(f"/api/kejadian/{k.pk}/", {"deskripsi": "baru", "lintang": -2.5}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(r.data["deskripsi"], "baru")
        self.assertAlmostEqual(r.data["lintang"], -2.5)
        self.assertAlmostEqual(r.data["bujur"], 100)  # tidak ikut berubah

    def test_tc18_tc19_hapus_logis(self):  # TC-18, TC-19
        k = self.kejadian()
        self.assertEqual(self.masuk(self.petugas).delete(f"/api/kejadian/{k.pk}/").status_code, 403)
        self.assertEqual(self.masuk(self.admin).delete(f"/api/kejadian/{k.pk}/").status_code, 204)
        self.assertEqual(self.masuk(self.admin).get(f"/api/kejadian/{k.pk}/").status_code, 404)
        k.refresh_from_db()
        self.assertIsNotNone(k.dihapus_pada)  # baris tetap ada
        self.assertTrue(LogAktivitas.objects.filter(aksi="hapus").exists())

    def test_tc20_filter(self):  # TC-20
        self.kejadian("b-lama", hari=60); self.kejadian("b-baru", hari=2); self.kejadian("gempa", jenis=self.gempa, hari=2)
        mulai = (timezone.now() - timedelta(days=5)).date().isoformat()
        r = APIClient().get("/api/kejadian/", {"jenis": self.banjir.pk, "tanggal_mulai": mulai})
        self.assertEqual([x["judul"] for x in r.data["results"]], ["b-baru"])
        r = APIClient().get("/api/kejadian/", {"wilayah": self.sulsel.pk})  # provinsi mencakup kab/kota
        self.assertEqual(r.data["count"], 3)

    def test_tc21_tc22_verifikasi_dan_publik(self):  # TC-21, TC-22, TC-14(FR)
        k = self.kejadian("draf", status="belum_diverifikasi")
        self.assertEqual(APIClient().get("/api/kejadian/").data["count"], 0)
        self.assertEqual(APIClient().get(f"/api/kejadian/{k.pk}/").status_code, 404)
        self.assertEqual(self.masuk(self.petugas).get("/api/kejadian/").data["count"], 1)
        r = self.masuk(self.petugas).post(f"/api/kejadian/{k.pk}/verifikasi/")
        self.assertEqual(r.data["status_verifikasi"], "terverifikasi")
        self.assertEqual(APIClient().get("/api/kejadian/").data["count"], 1)
        self.assertEqual(self.masuk(self.petugas).post(f"/api/kejadian/{k.pk}/verifikasi/").status_code, 409)
        self.assertTrue(LogAktivitas.objects.filter(aksi="verifikasi").exists())

    def test_tc23_impor_csv(self):  # TC-23
        isi = ("judul,jenis,tingkat,wilayah,waktu_kejadian,lintang,bujur,deskripsi,sumber\n"
               "Banjir A,Banjir,Tinggi,Kota Makassar,2026-12-01 08:00,-5.1,119.4,Genangan,Simulasi\n"
               "Gempa B,Gempa Bumi,Rendah,Kabupaten Gowa,2026-12-02 09:00,\"-5,3\",119.7,Getaran,\n"
               "Lintang salah,Banjir,Tinggi,Kota Makassar,2026-12-01 08:00,95,119.4,x,\n"
               "Jenis tak ada,Meteor,Tinggi,Kota Makassar,2026-12-01 08:00,-5,119,x,\n")
        f = io.BytesIO(isi.encode()); f.name = "uji.csv"
        r = self.masuk(self.petugas).post("/api/kejadian/impor-csv/", {"berkas": f}, format="multipart")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual((r.data["berhasil"], r.data["gagal"]), (2, 2))
        self.assertEqual({e["baris"] for e in r.data["kesalahan"]}, {4, 5})
        self.assertIn("Meteor", r.data["kesalahan"][1]["alasan"])
        self.assertEqual(Kejadian.objects.count(), 2)
        g = io.BytesIO(b"a,b\n1,2\n"); g.name = "x.csv"
        self.assertEqual(self.masuk(self.petugas).post("/api/kejadian/impor-csv/", {"berkas": g}, format="multipart").status_code, 400)

    def test_tc53_injeksi_dan_xss(self):  # TC-53
        c = self.masuk(self.petugas)
        r = c.post("/api/kejadian/", self.payload(deskripsi="<script>alert(1)</script>"), format="json")
        self.assertEqual(r.data["deskripsi"], "<script>alert(1)</script>")  # disimpan apa adanya; frontend wajib escape
        r = c.get("/api/kejadian/", {"q": "' OR 1=1 --"})
        self.assertEqual(r.status_code, 200); self.assertEqual(r.data["count"], 0)


class TesPetaDashboardRiwayat(Dasar):
    def setUp(self):
        self.kejadian("a", hari=1); self.kejadian("b", jenis=self.gempa, tingkat=self.rendah, wilayah=self.gowa, hari=40)
        self.kejadian("c", hari=400); self.kejadian("tersembunyi", status="belum_diverifikasi")

    def test_tc25_tc27_peta(self):  # TC-25, TC-26, TC-27, TC-28
        d = APIClient().get("/api/peta/").data
        self.assertEqual(len(d["features"]), 3)
        p = d["features"][0]["properties"]
        for k in ("jenis", "tingkat", "wilayah", "waktu_kejadian", "warna", "detail_url"):
            self.assertIn(k, p)
        self.assertEqual(len(APIClient().get("/api/peta/", {"tingkat": self.rendah.pk}).data["features"]), 1)

    def test_tc29_tc33_dashboard(self):  # TC-29..TC-33
        d = APIClient().get("/api/dashboard/").data
        self.assertEqual(d["total_kejadian"], 3)
        self.assertEqual({t["nama"]: t["jumlah"] for t in d["per_tingkat"]}, {"Rendah": 1, "Tinggi": 2})
        self.assertEqual({j["nama"]: j["jumlah"] for j in d["per_jenis"]}, {"Banjir": 2, "Gempa Bumi": 1})
        self.assertEqual(sum(w["jumlah"] for w in d["per_wilayah"]), 3)
        self.assertEqual(d["per_provinsi"], [{"provinsi": "Sulawesi Selatan", "jumlah": 3}])
        self.assertEqual(sum(x["jumlah"] for x in d["tren_bulanan"]), 3)
        self.assertEqual(sum(x["jumlah"] for x in d["tren_tahunan"]), 3)
        mulai = (timezone.now() - timedelta(days=100)).date().isoformat()
        self.assertEqual(APIClient().get("/api/dashboard/", {"tanggal_mulai": mulai}).data["total_kejadian"], 2)
        self.assertEqual(APIClient().get("/api/dashboard/", {"tanggal_mulai": "2026-12-31", "tanggal_akhir": "2026-01-01"}).status_code, 400)

    def test_tc43_riwayat(self):  # TC-43
        r = APIClient().get("/api/riwayat/", {"ukuran": 2})
        self.assertEqual(r.data["count"], 3); self.assertEqual(len(r.data["results"]), 2)
        self.assertEqual([x["judul"] for x in r.data["results"]], ["a", "b"])  # terbaru dahulu
        self.assertIsNotNone(r.data["next"])


class TesPeringatan(Dasar):
    def data(self, **o):
        d = {"judul": "Waspada", "isi": "Isi", "tingkat": self.tinggi.pk, "wilayah": [self.mks.pk, self.gowa.pk],
             "berlaku_mulai": (timezone.now() - timedelta(hours=1)).isoformat(),
             "berlaku_sampai": (timezone.now() + timedelta(days=1)).isoformat()}
        d.update(o)
        return d

    def test_alur_lengkap(self):  # TC-34, TC-36, TC-37, TC-38, TC-39, TC-41, TC-42
        pt, ad = self.masuk(self.petugas), self.masuk(self.admin)
        r = pt.post("/api/peringatan/", self.data(), format="json")
        self.assertEqual(r.status_code, 201, r.data)
        pid = r.data["id"]
        self.assertEqual(r.data["status"], "draf")
        self.assertEqual(len(r.data["wilayah_terdampak"]), 2)
        self.assertEqual(APIClient().get("/api/peringatan/aktif/").data, [])
        r = pt.patch(f"/api/peringatan/{pid}/", {"judul": "Waspada 2", "wilayah": [self.mks.pk]}, format="json")
        self.assertEqual(r.status_code, 200, r.data); self.assertEqual(len(r.data["wilayah_terdampak"]), 1)
        self.assertEqual(pt.post(f"/api/peringatan/{pid}/terbitkan/").status_code, 403)
        self.assertEqual(ad.post(f"/api/peringatan/{pid}/terbitkan/").data["status"], "diterbitkan")
        self.assertEqual(len(APIClient().get("/api/peringatan/aktif/").data), 1)
        self.assertEqual(APIClient().get("/api/dashboard/").data["peringatan_aktif"], 1)
        self.assertEqual(pt.patch(f"/api/peringatan/{pid}/", {"judul": "x"}, format="json").status_code, 400)  # bukan draf
        self.assertEqual(ad.post(f"/api/peringatan/{pid}/terbitkan/").status_code, 409)  # tidak kembali/ulang
        self.assertEqual(ad.post(f"/api/peringatan/{pid}/cabut/").data["status"], "dicabut")
        self.assertEqual(APIClient().get("/api/peringatan/aktif/").data, [])
        self.assertEqual(pt.get("/api/peringatan/", {"status": "dicabut"}).data["count"], 1)
        aksi = set(LogAktivitas.objects.values_list("aksi", flat=True))
        self.assertTrue({"tambah", "ubah", "terbit", "cabut"} <= aksi)

    def test_tc35_waktu_tidak_valid(self):  # TC-35
        r = self.masuk(self.petugas).post("/api/peringatan/", self.data(
            berlaku_sampai=(timezone.now() - timedelta(days=1)).isoformat()), format="json")
        self.assertEqual(r.status_code, 400); self.assertIn("berlaku_sampai", r.data)

    def test_tc40_kedaluwarsa_otomatis(self):  # TC-40
        pt = self.masuk(self.petugas)
        p = Peringatan.objects.create(judul="lama", isi="x", tingkat=self.tinggi, status="diterbitkan",
                                      berlaku_mulai=timezone.now() - timedelta(days=3),
                                      berlaku_sampai=timezone.now() - timedelta(days=1), dibuat_oleh=self.petugas)
        self.assertEqual(APIClient().get("/api/peringatan/aktif/").data, [])
        p.refresh_from_db(); self.assertEqual(p.status, "berakhir")

    def test_publik_hanya_aktif(self):
        Peringatan.objects.create(judul="draf", isi="x", tingkat=self.tinggi, status="draf",
                                  berlaku_mulai=timezone.now(), berlaku_sampai=timezone.now() + timedelta(days=1),
                                  dibuat_oleh=self.petugas)
        self.assertEqual(APIClient().get("/api/peringatan/").data["count"], 0)
        self.assertEqual(self.masuk(self.petugas).get("/api/peringatan/").data["count"], 1)


class TesLaporanLog(Dasar):
    def setUp(self):
        self.kejadian("a", hari=1); self.kejadian("b", jenis=self.gempa, wilayah=self.gowa, hari=2)
        self.q = {"tanggal_mulai": (timezone.now() - timedelta(days=10)).date().isoformat(),
                  "tanggal_akhir": timezone.now().date().isoformat()}

    def test_tc44_pratinjau(self):  # TC-44
        r = self.masuk(self.petugas).get("/api/laporan/", {**self.q, "wilayah": self.sulsel.pk})
        self.assertEqual(r.data["total"], 2)
        self.assertEqual({x["jenis"]: x["jumlah"] for x in r.data["per_jenis"]}, {"Banjir": 1, "Gempa Bumi": 1})
        r = self.masuk(self.petugas).get("/api/laporan/", {**self.q, "wilayah": self.gowa.pk})
        self.assertEqual(r.data["total"], 1)
        self.assertEqual(APIClient().get("/api/laporan/", self.q).status_code, 401)

    def test_tc45_tc46(self):  # TC-45, TC-46
        c = self.masuk(self.petugas)
        r = c.get("/api/laporan/", {"tanggal_mulai": "2000-01-01", "tanggal_akhir": "2000-02-01"})
        self.assertEqual(r.data["total"], 0); self.assertIn("tidak ditemukan", r.data["pesan"])
        self.assertEqual(c.get("/api/laporan/pdf/", {"tanggal_mulai": "2000-01-01", "tanggal_akhir": "2000-02-01"}).status_code, 404)
        self.assertEqual(c.get("/api/laporan/", {"tanggal_mulai": "2026-12-10", "tanggal_akhir": "2026-12-01"}).status_code, 400)
        self.assertEqual(c.get("/api/laporan/", {"tanggal_mulai": "2026-12-10"}).status_code, 400)

    def test_tc47_tc48_unduh(self):  # TC-47, TC-48
        c = self.masuk(self.petugas)
        r = c.get("/api/laporan/pdf/", self.q)
        self.assertEqual(r.status_code, 200); self.assertTrue(r.content.startswith(b"%PDF"))
        r = c.get("/api/laporan/excel/", self.q)
        self.assertEqual(r.status_code, 200); self.assertTrue(r.content.startswith(b"PK"))
        from openpyxl import load_workbook
        ws = load_workbook(io.BytesIO(r.content))["Daftar Kejadian"]
        self.assertEqual(ws.max_row, 3)

    def test_tc50_log(self):  # TC-50
        self.masuk(self.petugas).post("/api/kejadian/", self.payload(), format="json")
        r = self.masuk(self.admin).get("/api/log/", {"aksi": "tambah"})
        self.assertEqual(r.status_code, 200); self.assertEqual(r.data["count"], 1)
        self.assertEqual(r.data["results"][0]["pengguna_nama"], "petugas")
