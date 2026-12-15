/**
 * Halaman Log Aktivitas Sistem (FR-36, FR-37, TC-49, TC-50 — khusus Administrator).
 */
import { api } from "../api.js";
import { populateSelect } from "../components/ui.js";
import {
  badgeAksiLog,
  buildQuery,
  clearEl,
  el,
  formatWaktu,
  parseApiError,
  renderPagination,
} from "../utils.js";

export async function renderLogAktivitas(container) {
  const usersResp = await api.get("/pengguna/?ukuran=100").catch(() => ({ results: [] }));
  const usersList = usersResp?.results || [];

  clearEl(container);

  let currentPage = 1;
  const pageSize = 20;

  const selPengguna = el("select", { class: "select", id: "log-pengguna" });
  populateSelect(selPengguna, usersList, {
    emptyLabel: "Semua Pelaku",
    labelFn: (u) => `${u.nama_pengguna} (${u.peran})`,
  });

  const selAksi = el(
    "select",
    { class: "select", id: "log-aksi" },
    el("option", { value: "" }, "Semua Aksi"),
    el("option", { value: "tambah" }, "Tambah"),
    el("option", { value: "ubah" }, "Ubah"),
    el("option", { value: "hapus" }, "Hapus"),
    el("option", { value: "verifikasi" }, "Verifikasi"),
    el("option", { value: "terbit" }, "Terbit"),
    el("option", { value: "cabut" }, "Cabut"),
    el("option", { value: "impor" }, "Impor")
  );

  const inpObjek = el("input", {
    type: "text",
    class: "input",
    id: "log-objek",
    placeholder: "Mis. kejadian, peringatan",
  });
  const inpQ = el("input", {
    type: "search",
    class: "input",
    id: "log-q",
    placeholder: "Cari keterangan...",
  });
  const inpMulai = el("input", { type: "date", class: "input", id: "log-mulai" });
  const inpAkhir = el("input", { type: "date", class: "input", id: "log-akhir" });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnApply = el("button", { type: "submit", class: "btn btn-primary" }, "Saring Log");
  const btnReset = el("button", { type: "button", class: "btn btn-secondary" }, "Reset");

  const filterForm = el(
    "form",
    { class: "filter-bar" },
    el("div", { class: "field" }, el("label", { class: "field-label", for: "log-pengguna" }, "Pelaku"), selPengguna),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "log-aksi" }, "Aksi"), selAksi),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "log-objek" }, "Awalan Objek"), inpObjek),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "log-q" }, "Kata Kunci"), inpQ),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "log-mulai" }, "Tanggal Mulai"), inpMulai),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "log-akhir" }, "Tanggal Akhir"), inpAkhir),
    el("div", { class: "toolbar-actions" }, btnApply, btnReset)
  );

  const tbody = el("tbody");
  const paginationSlot = el("div");
  const countBadge = el("span", { class: "badge badge-info" }, "0 catatan");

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
      pengguna: selPengguna.value,
      aksi: selAksi.value,
      objek: inpObjek.value,
      q: inpQ.value,
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
    });

    btnApply.disabled = true;
    try {
      const data = await api.get(`/log/${qs}`);
      const results = data?.results || [];
      countBadge.textContent = `${data?.count ?? 0} catatan`;

      clearEl(tbody);
      clearEl(paginationSlot);

      if (results.length === 0) {
        tbody.appendChild(el("tr", {}, el("td", { colspan: "5", class: "empty-state" }, "Tidak ada log aktivitas yang sesuai filter.")));
      } else {
        results.forEach((item) => {
          tbody.appendChild(
            el(
              "tr",
              {},
              el("td", {}, formatWaktu(item.waktu)),
              el("td", { style: { fontWeight: "600" } }, item.pengguna_nama || "Sistem"),
              el("td", {}, badgeAksiLog(item.aksi)),
              el("td", {}, el("code", {}, item.objek)),
              el("td", {}, item.keterangan || "-")
            )
          );
        });
      }

      paginationSlot.appendChild(
        renderPagination({
          count: data?.count ?? 0,
          page: currentPage,
          pageSize,
          onPageChange: (next) => loadData(next),
        })
      );
    } catch (err) {
      errorBanner.textContent = parseApiError(err, "Gagal memuat log aktivitas.").summary;
      errorBanner.hidden = false;
    } finally {
      btnApply.disabled = false;
    }
  };

  filterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loadData(1);
  });

  btnReset.addEventListener("click", () => {
    selPengguna.value = "";
    selAksi.value = "";
    inpObjek.value = "";
    inpQ.value = "";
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
          el(
            "div",
            {},
            el("h2", { class: "card-title" }, "Log Aktivitas Sistem"),
            el("p", { class: "card-subtitle" }, "Rekaman aktivitas penambahan, perubahan, penghapusan, verifikasi, penerbitan, pencabutan, dan impor.")
          ),
          countBadge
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
                el("th", {}, "Waktu"),
                el("th", {}, "Pelaku"),
                el("th", {}, "Aksi"),
                el("th", {}, "Objek"),
                el("th", {}, "Keterangan")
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
