/**
 * Halaman Laporan Kejadian per Wilayah dan Periode + Unduh PDF/Excel (FR-33..FR-35, TC-44..TC-48).
 */
import { api, downloadFile } from "../api.js";
import { populateWilayahSelect } from "../components/ui.js";
import { loadMaster } from "../state.js";
import {
  buildQuery,
  clearEl,
  daysAgoDateWIB,
  el,
  parseApiError,
  showToast,
  todayDateWIB,
} from "../utils.js";

export async function renderLaporan(container) {
  const master = await loadMaster();
  clearEl(container);

  const selWilayah = el("select", { class: "select", id: "lap-wilayah" });
  populateWilayahSelect(selWilayah, master.wilayah, { emptyLabel: "Semua Wilayah" });

  const inpMulai = el("input", {
    type: "date",
    class: "input",
    id: "lap-mulai",
    value: daysAgoDateWIB(30),
    required: true,
  });
  const inpAkhir = el("input", {
    type: "date",
    class: "input",
    id: "lap-akhir",
    value: todayDateWIB(),
    required: true,
  });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnPreview = el("button", { type: "submit", class: "btn btn-primary" }, "Buat Laporan");
  const btnPdf = el("button", { type: "button", class: "btn btn-danger", disabled: true }, "Unduh PDF");
  const btnExcel = el("button", { type: "button", class: "btn btn-success", disabled: true }, "Unduh Excel");

  const filterForm = el(
    "form",
    { class: "filter-bar", novalidate: true },
    el("div", { class: "field" }, el("label", { class: "field-label", for: "lap-wilayah" }, "Wilayah"), selWilayah),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "lap-mulai" }, "Tanggal Mulai", el("span", { class: "req-star" }, "*")), inpMulai),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "lap-akhir" }, "Tanggal Akhir", el("span", { class: "req-star" }, "*")), inpAkhir),
    el("div", { class: "toolbar-actions" }, btnPreview, btnPdf, btnExcel)
  );

  const previewSlot = el("div", { class: "stack" });

  const validateDates = () => {
    errorBanner.hidden = true;
    const mulai = inpMulai.value;
    const akhir = inpAkhir.value;
    if (!mulai || !akhir) {
      errorBanner.textContent = "Tanggal mulai dan tanggal akhir wajib diisi.";
      errorBanner.hidden = false;
      return null;
    }
    if (akhir < mulai) {
      errorBanner.textContent = "Tanggal akhir tidak boleh lebih awal dari tanggal mulai.";
      errorBanner.hidden = false;
      return null;
    }
    return buildQuery({
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
      wilayah: selWilayah.value,
    });
  };

  const renderPreview = (lap) => {
    clearEl(previewSlot);
    if (!lap) return;

    if (lap.total === 0) {
      btnPdf.disabled = true;
      btnExcel.disabled = true;
      previewSlot.appendChild(
        el(
          "section",
          { class: "card" },
          el("div", { class: "alert-box alert-warning" }, lap.pesan || "Data kejadian tidak ditemukan pada wilayah dan periode tersebut.")
        )
      );
      return;
    }

    btnPdf.disabled = false;
    btnExcel.disabled = false;

    const jenisBody = el("tbody");
    (lap.per_jenis || []).forEach((j) => {
      jenisBody.appendChild(el("tr", {}, el("td", {}, j.jenis), el("td", { style: { fontWeight: "700" } }, String(j.jumlah))));
    });

    const tingkatBody = el("tbody");
    (lap.per_tingkat || []).forEach((t) => {
      tingkatBody.appendChild(el("tr", {}, el("td", {}, t.tingkat), el("td", { style: { fontWeight: "700" } }, String(t.jumlah))));
    });

    const daftarBody = el("tbody");
    (lap.daftar || []).forEach((d, i) => {
      daftarBody.appendChild(
        el(
          "tr",
          {},
          el("td", {}, String(i + 1)),
          el("td", {}, d.waktu_kejadian),
          el("td", {}, el("a", { href: `#/kejadian/${d.id}`, style: { fontWeight: "600" } }, d.judul)),
          el("td", {}, d.jenis),
          el("td", {}, d.tingkat),
          el("td", {}, d.wilayah),
          el("td", {}, `${d.lintang}, ${d.bujur}`),
          el("td", {}, d.sumber || "-")
        )
      );
    });

    previewSlot.appendChild(
      el(
        "section",
        { class: "card" },
        el(
          "div",
          { class: "card-header" },
          el(
            "div",
            {},
            el("h3", { class: "card-title" }, `Pratinjau Laporan: ${lap.wilayah}`),
            el("p", { class: "card-subtitle" }, `Periode ${lap.tanggal_mulai} s.d. ${lap.tanggal_akhir} · Total ${lap.total} kejadian terverifikasi · Disusun ${lap.dibuat_pada} WIB`)
          ),
          el("span", { class: "badge badge-success" }, `${lap.total} Kejadian`)
        ),
        el(
          "div",
          { class: "grid-2" },
          el(
            "div",
            {},
            el("h4", { style: { margin: "0 0 8px", fontSize: "14px" } }, "Jumlah per Jenis Bencana"),
            el(
              "div",
              { class: "table-wrap" },
              el(
                "table",
                { class: "data-table" },
                el("thead", {}, el("tr", {}, el("th", {}, "Jenis Bencana"), el("th", {}, "Jumlah"))),
                jenisBody
              )
            )
          ),
          el(
            "div",
            {},
            el("h4", { style: { margin: "0 0 8px", fontSize: "14px" } }, "Jumlah per Tingkat Kejadian"),
            el(
              "div",
              { class: "table-wrap" },
              el(
                "table",
                { class: "data-table" },
                el("thead", {}, el("tr", {}, el("th", {}, "Tingkat Kejadian"), el("th", {}, "Jumlah"))),
                tingkatBody
              )
            )
          )
        )
      )
    );

    previewSlot.appendChild(
      el(
        "section",
        { class: "card" },
        el("div", { class: "card-header" }, el("h3", { class: "card-title" }, "Daftar Kejadian dalam Laporan")),
        el(
          "div",
          { class: "table-wrap" },
          el(
            "table",
            { class: "data-table" },
            el(
              "thead",
              {},
              el(
                "tr",
                {},
                el("th", {}, "No"),
                el("th", {}, "Waktu"),
                el("th", {}, "Judul"),
                el("th", {}, "Jenis"),
                el("th", {}, "Tingkat"),
                el("th", {}, "Wilayah"),
                el("th", {}, "Koordinat"),
                el("th", {}, "Sumber")
              )
            ),
            daftarBody
          )
        )
      )
    );
  };

  const fetchPreview = async () => {
    const qs = validateDates();
    if (!qs) return;
    btnPreview.disabled = true;
    btnPdf.disabled = true;
    btnExcel.disabled = true;
    try {
      const lap = await api.get(`/laporan/${qs}`);
      renderPreview(lap);
    } catch (err) {
      errorBanner.textContent = parseApiError(err, "Gagal menyusun pratinjau laporan.").summary;
      errorBanner.hidden = false;
    } finally {
      btnPreview.disabled = false;
    }
  };

  filterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    fetchPreview();
  });

  btnPdf.addEventListener("click", async () => {
    const qs = validateDates();
    if (!qs) return;
    btnPdf.disabled = true;
    try {
      await downloadFile(`/laporan/pdf/${qs}`, "laporan_dmewis.pdf");
      showToast("Berkas PDF berhasil diunduh.", "success");
    } catch (err) {
      showToast(parseApiError(err, "Gagal mengunduh laporan PDF.").summary, "error");
    } finally {
      btnPdf.disabled = false;
    }
  });

  btnExcel.addEventListener("click", async () => {
    const qs = validateDates();
    if (!qs) return;
    btnExcel.disabled = true;
    try {
      await downloadFile(`/laporan/excel/${qs}`, "laporan_dmewis.xlsx");
      showToast("Berkas Excel berhasil diunduh.", "success");
    } catch (err) {
      showToast(parseApiError(err, "Gagal mengunduh laporan Excel.").summary, "error");
    } finally {
      btnExcel.disabled = false;
    }
  });

  container.appendChild(
    el(
      "div",
      { class: "stack" },
      el(
        "section",
        { class: "card" },
        el(
          "div",
          { class: "card-header" },
          el(
            "div",
            {},
            el("h2", { class: "card-title" }, "Penyusunan Laporan Kejadian"),
            el("p", { class: "card-subtitle" }, "Pilih wilayah dan rentang periode, lalu tampilkan pratinjau sebelum mengunduh PDF atau Excel.")
          )
        ),
        errorBanner,
        filterForm
      ),
      previewSlot
    )
  );
}
