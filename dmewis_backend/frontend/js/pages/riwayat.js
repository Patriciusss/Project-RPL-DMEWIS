/**
 * Halaman Riwayat Kejadian Terverifikasi (FR-32, TC-43).
 */
import { api } from "../api.js";
import { populateSelect, populateWilayahSelect } from "../components/ui.js";
import { loadMaster } from "../state.js";
import {
  badgeTingkat,
  buildQuery,
  clearEl,
  el,
  formatWaktu,
  parseApiError,
  renderPagination,
} from "../utils.js";

export async function renderRiwayat(container) {
  const master = await loadMaster();
  clearEl(container);

  let currentPage = 1;
  const pageSize = 20;

  const inpQ = el("input", { type: "search", class: "input", id: "riw-q", placeholder: "Cari judul atau deskripsi..." });
  const selJenis = el("select", { class: "select", id: "riw-jenis" });
  const selTingkat = el("select", { class: "select", id: "riw-tingkat" });
  const selWilayah = el("select", { class: "select", id: "riw-wilayah" });
  const inpMulai = el("input", { type: "date", class: "input", id: "riw-mulai" });
  const inpAkhir = el("input", { type: "date", class: "input", id: "riw-akhir" });

  populateSelect(selJenis, master.jenis, { emptyLabel: "Semua Jenis" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "Semua Tingkat" });
  populateWilayahSelect(selWilayah, master.wilayah, { emptyLabel: "Semua Wilayah" });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnCari = el("button", { type: "submit", class: "btn btn-primary" }, "Terapkan");
  const btnReset = el("button", { type: "button", class: "btn btn-secondary" }, "Reset");

  const filterForm = el(
    "form",
    { class: "filter-bar" },
    el("div", { class: "field" }, el("label", { class: "field-label", for: "riw-q" }, "Kata Kunci"), inpQ),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "riw-jenis" }, "Jenis"), selJenis),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "riw-tingkat" }, "Tingkat"), selTingkat),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "riw-wilayah" }, "Wilayah"), selWilayah),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "riw-mulai" }, "Tanggal Mulai"), inpMulai),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "riw-akhir" }, "Tanggal Akhir"), inpAkhir),
    el("div", { class: "toolbar-actions" }, btnCari, btnReset)
  );

  const tbody = el("tbody");
  const paginationSlot = el("div");
  const totalBadge = el("span", { class: "badge badge-info" }, "0 data");

  const loadData = async (page = 1) => {
    errorBanner.hidden = true;
    const mulai = inpMulai.value;
    const akhir = inpAkhir.value;
    if (mulai && akhir && akhir < mulai) {
      errorBanner.textContent = "Tanggal akhir tidak boleh lebih awal dari tanggal mulai.";
      errorBanner.hidden = false;
      return;
    }

    currentPage = page;
    const qs = buildQuery({
      page,
      ukuran: pageSize,
      q: inpQ.value,
      jenis: selJenis.value,
      tingkat: selTingkat.value,
      wilayah: selWilayah.value,
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
    });

    btnCari.disabled = true;
    try {
      const data = await api.get(`/riwayat/${qs}`);
      const results = data?.results || [];
      totalBadge.textContent = `${data?.count ?? 0} kejadian`;

      clearEl(tbody);
      clearEl(paginationSlot);

      if (results.length === 0) {
        tbody.appendChild(
          el("tr", {}, el("td", { colspan: "6", class: "empty-state" }, "Tidak ada riwayat kejadian yang sesuai filter."))
        );
      } else {
        results.forEach((k) => {
          const wil = k.provinsi_nama && k.provinsi_nama !== k.wilayah_nama
            ? `${k.wilayah_nama}, ${k.provinsi_nama}`
            : k.wilayah_nama;
          tbody.appendChild(
            el(
              "tr",
              {},
              el("td", {}, formatWaktu(k.waktu_kejadian)),
              el("td", {}, el("a", { href: `#/kejadian/${k.id}`, style: { fontWeight: "600" } }, k.judul)),
              el("td", {}, k.jenis_nama),
              el("td", {}, badgeTingkat(k.tingkat_nama, k.tingkat_warna)),
              el("td", {}, wil),
              el("td", {}, el("a", { href: `#/kejadian/${k.id}`, class: "btn btn-sm btn-secondary" }, "Detail"))
            )
          );
        });
      }

      paginationSlot.appendChild(
        renderPagination({
          count: data?.count ?? 0,
          page: currentPage,
          pageSize,
          onPageChange: (nextPage) => loadData(nextPage),
        })
      );
    } catch (err) {
      const parsed = parseApiError(err, "Gagal memuat riwayat kejadian.");
      errorBanner.textContent = parsed.summary;
      errorBanner.hidden = false;
    } finally {
      btnCari.disabled = false;
    }
  };

  filterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loadData(1);
  });

  btnReset.addEventListener("click", () => {
    inpQ.value = "";
    selJenis.value = "";
    selTingkat.value = "";
    selWilayah.value = "";
    inpMulai.value = "";
    inpAkhir.value = "";
    loadData(1);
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
          el("div", {}, el("h2", { class: "card-title" }, "Riwayat Kejadian Bencana"), el("p", { class: "card-subtitle" }, "Daftar kronologis kejadian terverifikasi dari yang terbaru")),
          totalBadge
        ),
        errorBanner,
        filterForm
      ),
      el(
        "section",
        { class: "card" },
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
                el("th", {}, "Waktu Kejadian"),
                el("th", {}, "Judul"),
                el("th", {}, "Jenis"),
                el("th", {}, "Tingkat"),
                el("th", {}, "Wilayah"),
                el("th", {}, "Aksi")
              )
            ),
            tbody
          )
        ),
        paginationSlot
      )
    )
  );

  await loadData(1);
}
