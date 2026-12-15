"""Pembuat berkas PDF (reportlab) dan Excel (openpyxl) dari hasil susun_laporan()."""
import io

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

_KOLOM = ["No", "Judul", "Jenis", "Tingkat", "Wilayah", "Waktu", "Lintang", "Bujur"]


def buat_pdf(lap):
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=landscape(A4), leftMargin=1.5 * cm, rightMargin=1.5 * cm,
                            topMargin=1.5 * cm, bottomMargin=1.5 * cm,
                            title="Laporan Kejadian Bencana DMEWIS")
    st = getSampleStyleSheet()
    sel = st["BodyText"]
    sel.fontSize, sel.leading = 8, 10
    el = [Paragraph("Laporan Kejadian Bencana - DMEWIS", st["Title"]),
          Paragraph(f"Wilayah: {lap['wilayah']}<br/>Periode: {lap['tanggal_mulai']} s.d. "
                    f"{lap['tanggal_akhir']}<br/>Dibuat: {lap['dibuat_pada']} | "
                    f"Total kejadian terverifikasi: {lap['total']}", st["Normal"]),
          Spacer(1, 0.4 * cm)]

    def tabel(data, lebar=None, ulang=1):
        t = Table(data, colWidths=lebar, repeatRows=ulang)
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1F3A5F")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F2F5F9")])]))
        return t

    el.append(Paragraph("Ringkasan per jenis bencana", st["Heading3"]))
    el.append(tabel([["Jenis", "Jumlah"]] + [[x["jenis"], x["jumlah"]] for x in lap["per_jenis"]]
                    or [["-", 0]], [8 * cm, 3 * cm]))
    el.append(Paragraph("Ringkasan per tingkat kejadian", st["Heading3"]))
    el.append(tabel([["Tingkat", "Jumlah"]] + [[x["tingkat"], x["jumlah"]] for x in lap["per_tingkat"]],
                    [8 * cm, 3 * cm]))
    el.append(Paragraph("Daftar kejadian", st["Heading3"]))
    baris = [_KOLOM] + [[i, Paragraph(d["judul"], sel), d["jenis"], d["tingkat"], d["wilayah"],
                         d["waktu_kejadian"], d["lintang"], d["bujur"]]
                        for i, d in enumerate(lap["daftar"], 1)]
    el.append(tabel(baris, [1 * cm, 8.5 * cm, 3.5 * cm, 2 * cm, 4 * cm, 3 * cm, 2 * cm, 2 * cm]))
    doc.build(el)
    return buf.getvalue()


def buat_excel(lap):
    wb = Workbook()
    ws = wb.active
    ws.title = "Ringkasan"
    ws.append(["Laporan Kejadian Bencana - DMEWIS"])
    ws["A1"].font = Font(bold=True, size=14)
    ws.append(["Wilayah", lap["wilayah"]])
    ws.append(["Periode", f"{lap['tanggal_mulai']} s.d. {lap['tanggal_akhir']}"])
    ws.append(["Total kejadian terverifikasi", lap["total"]])
    ws.append([])
    ws.append(["Jenis bencana", "Jumlah"])
    for x in lap["per_jenis"]:
        ws.append([x["jenis"], x["jumlah"]])
    ws.append([])
    ws.append(["Tingkat kejadian", "Jumlah"])
    for x in lap["per_tingkat"]:
        ws.append([x["tingkat"], x["jumlah"]])
    ws.column_dimensions["A"].width = 34
    ws.column_dimensions["B"].width = 28

    d = wb.create_sheet("Daftar Kejadian")
    d.append(_KOLOM + ["Sumber"])
    for c in d[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="1F3A5F")
    for i, k in enumerate(lap["daftar"], 1):
        d.append([i, k["judul"], k["jenis"], k["tingkat"], k["wilayah"], k["waktu_kejadian"],
                  k["lintang"], k["bujur"], k["sumber"]])
    for i, w in enumerate([5, 50, 24, 10, 26, 17, 10, 10, 28], 1):
        d.column_dimensions[get_column_letter(i)].width = w
    d.freeze_panes = "A2"
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
