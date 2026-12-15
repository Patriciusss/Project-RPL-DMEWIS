/**
 * Halaman Peringatan Dini: Daftar & Riwayat (FR-30, FR-31), Buat/Ubah Draf (FR-26, FR-27),
 * Terbitkan & Cabut (FR-28, FR-29, khusus Administrator).
 */
import { api } from "../api.js";
import {
  buildField,
  populateSelect,
  renderActiveWarningsSection,
} from "../components/ui.js";
import { navigate } from "../router.js";
import {
  isAdmin,
  isAuthenticated,
  isPetugasOrAdmin,
  loadMaster,
  refreshActiveWarnings,
} from "../state.js";
import {
  badgeStatusPeringatan,
  badgeTingkat,
  buildQuery,
  clearEl,
  clearFormErrors,
  confirmDialog,
  el,
  formatWaktu,
  fromDatetimeLocalWIB,
  parseApiError,
  renderPagination,
  showFormErrors,
  showToast,
  toDatetimeLocalWIB,
} from "../utils.js";

export async function renderPeringatanList(container) {
  const master = await loadMaster();
  await refreshActiveWarnings();
  clearEl(container);

  // Tampilan Publik (belum login): hanya melihat peringatan aktif (FR-30)
  if (!isAuthenticated()) {
    const warnings = await api.get("/peringatan/aktif/");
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
              el("h2", { class: "card-title" }, "Peringatan Dini Aktif"),
              el("p", { class: "card-subtitle" }, "Informasi peringatan simulasi yang sedang diterbitkan dan masih dalam masa berlaku")
            ),
            el("a", { href: "#/login", class: "btn btn-sm btn-primary" }, "Masuk (Petugas/Admin)")
          ),
          renderActiveWarningsSection(warnings, {
            emptyMessage: "Tidak ada peringatan dini yang sedang aktif saat ini.",
          })
        )
      )
    );
    return;
  }

  // Tampilan Petugas / Administrator (FR-31)
  let currentPage = 1;
  const pageSize = 20;

  const selStatus = el(
    "select",
    { class: "select", id: "per-status" },
    el("option", { value: "" }, "Semua Status"),
    el("option", { value: "draf" }, "Draf"),
    el("option", { value: "diterbitkan" }, "Diterbitkan"),
    el("option", { value: "dicabut" }, "Dicabut"),
    el("option", { value: "berakhir" }, "Berakhir")
  );
  const selTingkat = el("select", { class: "select", id: "per-tingkat" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "Semua Tingkat" });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnApply = el("button", { type: "submit", class: "btn btn-primary" }, "Saring");
  const btnReset = el("button", { type: "button", class: "btn btn-secondary" }, "Reset");

  const filterForm = el(
    "form",
    { class: "filter-bar" },
    el("div", { class: "field" }, el("label", { class: "field-label", for: "per-status" }, "Status"), selStatus),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "per-tingkat" }, "Tingkat"), selTingkat),
    el("div", { class: "toolbar-actions" }, btnApply, btnReset)
  );

  const tbody = el("tbody");
  const paginationSlot = el("div");
  const countBadge = el("span", { class: "badge badge-info" }, "0 peringatan");

  const loadData = async (page = 1) => {
    errorBanner.hidden = true;
    currentPage = page;
    const qs = buildQuery({
      page,
      ukuran: pageSize,
      status: selStatus.value,
      tingkat: selTingkat.value,
    });

    btnApply.disabled = true;
    try {
      const data = await api.get(`/peringatan/${qs}`);
      const results = data?.results || [];
      countBadge.textContent = `${data?.count ?? 0} peringatan`;

      clearEl(tbody);
      clearEl(paginationSlot);

      if (results.length === 0) {
        tbody.appendChild(
          el("tr", {}, el("td", { colspan: "6", class: "empty-state" }, "Belum ada data peringatan yang sesuai filter."))
        );
      } else {
        results.forEach((p) => {
          const daerah = (p.wilayah_terdampak || []).map((w) => w.nama).join(", ") || "-";
          const aksi = el("div", { class: "table-actions" });

          if (isPetugasOrAdmin() && p.status === "draf") {
            aksi.appendChild(
              el("a", { href: `#/peringatan/${p.id}/edit`, class: "btn btn-sm btn-secondary" }, "Ubah Draf")
            );
          }

          if (isAdmin() && p.status === "draf") {
            aksi.appendChild(
              el(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-success",
                  onClick: async () => {
                    const ok = await confirmDialog({
                      title: "Terbitkan Peringatan",
                      message: `Terbitkan peringatan "${p.judul}" agar langsung tampil di Beranda dan Dashboard publik?`,
                      confirmText: "Ya, Terbitkan",
                      confirmClass: "btn-success",
                    });
                    if (!ok) return;
                    try {
                      await api.post(`/peringatan/${p.id}/terbitkan/`, {});
                      await refreshActiveWarnings();
                      showToast("Peringatan berhasil diterbitkan.", "success");
                      loadData(currentPage);
                    } catch (err) {
                      showToast(parseApiError(err).summary, "error");
                    }
                  },
                },
                "Terbitkan"
              )
            );
          }

          if (isAdmin() && p.status === "diterbitkan") {
            aksi.appendChild(
              el(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-danger",
                  onClick: async () => {
                    const ok = await confirmDialog({
                      title: "Cabut Peringatan",
                      message: `Cabut peringatan aktif "${p.judul}" sehingga tidak lagi ditampilkan kepada publik?`,
                      confirmText: "Ya, Cabut",
                      confirmClass: "btn-danger",
                    });
                    if (!ok) return;
                    try {
                      await api.post(`/peringatan/${p.id}/cabut/`, {});
                      await refreshActiveWarnings();
                      showToast("Peringatan berhasil dicabut.", "success");
                      loadData(currentPage);
                    } catch (err) {
                      showToast(parseApiError(err).summary, "error");
                    }
                  },
                },
                "Cabut"
              )
            );
          }

          if (!aksi.firstChild) {
            aksi.appendChild(el("span", { class: "muted" }, "-"));
          }

          tbody.appendChild(
            el(
              "tr",
              {},
              el(
                "td",
                {},
                el("div", { style: { fontWeight: "700" } }, p.judul),
                el("div", { class: "muted", style: { marginTop: "2px" } }, p.isi),
                p.kejadian_judul ? el("div", { class: "muted", style: { marginTop: "2px" } }, `Kejadian: ${p.kejadian_judul}`) : null
              ),
              el("td", {}, badgeTingkat(p.tingkat_nama, p.tingkat_warna)),
              el("td", {}, daerah),
              el(
                "td",
                {},
                el("div", {}, formatWaktu(p.berlaku_mulai)),
                el("div", { class: "muted" }, `s.d. ${formatWaktu(p.berlaku_sampai)}`)
              ),
              el("td", {}, badgeStatusPeringatan(p.status)),
              el("td", {}, aksi)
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
      errorBanner.textContent = parseApiError(err, "Gagal memuat riwayat peringatan.").summary;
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
    selStatus.value = "";
    selTingkat.value = "";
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
            el("h2", { class: "card-title" }, "Pengelolaan & Riwayat Peringatan"),
            el("p", { class: "card-subtitle" }, "Petugas dapat menyusun dan mengubah draf; Administrator menerbitkan dan mencabut peringatan.")
          ),
          el(
            "div",
            { class: "toolbar-actions" },
            countBadge,
            el("a", { href: "#/peringatan/tambah", class: "btn btn-primary btn-sm" }, "+ Buat Draf Peringatan")
          )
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
                el("th", {}, "Judul & Isi"),
                el("th", {}, "Tingkat"),
                el("th", {}, "Wilayah Terdampak"),
                el("th", {}, "Masa Berlaku"),
                el("th", {}, "Status"),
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

export async function renderPeringatanForm(container, { params, query }) {
  const isEdit = Boolean(params && params.id);
  const [master, existing, kejResp] = await Promise.all([
    loadMaster(),
    isEdit ? api.get(`/peringatan/${params.id}/`) : Promise.resolve(null),
    api.get("/kejadian/?ukuran=100"),
  ]);

  clearEl(container);

  if (existing && existing.status !== "draf") {
    container.appendChild(
      el(
        "section",
        { class: "card state-card" },
        el("h2", { class: "state-title" }, "Draf Tidak Dapat Diubah"),
        el("p", { class: "state-desc" }, `Peringatan ini berstatus "${existing.status}" dan tidak lagi berstatus Draf.`),
        el("a", { href: "#/peringatan", class: "btn btn-primary" }, "Kembali ke Daftar Peringatan")
      )
    );
    return;
  }

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const inpJudul = el("input", {
    id: "field-judul",
    name: "judul",
    type: "text",
    class: "input",
    placeholder: "Contoh: Waspada Banjir Wilayah Makassar Raya",
    value: existing?.judul || "",
  });

  const selTingkat = el("select", { id: "field-tingkat", name: "tingkat", class: "select" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "-- Pilih Tingkat Peringatan --" });
  if (existing) selTingkat.value = String(existing.tingkat);
  else if (query.get("tingkat")) selTingkat.value = String(query.get("tingkat"));

  const kejList = kejResp?.results || [];
  const selKejadian = el("select", { id: "field-kejadian", name: "kejadian", class: "select" });
  populateSelect(selKejadian, kejList, {
    emptyLabel: "-- Tidak Terkait Kejadian Tertentu (Opsional) --",
    labelFn: (k) => `#${k.id} · ${k.judul} (${k.wilayah_nama})`,
  });
  if (existing && existing.kejadian) selKejadian.value = String(existing.kejadian);
  else if (query.get("kejadian")) selKejadian.value = String(query.get("kejadian"));

  const nowIso = new Date().toISOString();
  const plus24Iso = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  const inpMulai = el("input", {
    id: "field-berlaku_mulai",
    name: "berlaku_mulai",
    type: "datetime-local",
    class: "input",
    value: toDatetimeLocalWIB(existing?.berlaku_mulai || nowIso),
  });

  const inpSampai = el("input", {
    id: "field-berlaku_sampai",
    name: "berlaku_sampai",
    type: "datetime-local",
    class: "input",
    value: toDatetimeLocalWIB(existing?.berlaku_sampai || plus24Iso),
  });

  const inpIsi = el("textarea", {
    id: "field-isi",
    name: "isi",
    class: "textarea",
    placeholder: "Tuliskan informasi potensi/kejadian bencana dan imbauan kewaspadaan (simulasi)...",
  });
  inpIsi.value = existing?.isi || "";

  // Multi-select wilayah terdampak dengan kotak centang + filter cepat
  const selectedIds = new Set(
    existing
      ? (existing.wilayah_terdampak || []).map((w) => Number(w.id))
      : query.get("wilayah")
      ? [Number(query.get("wilayah"))]
      : []
  );

  const wilayahSearch = el("input", {
    type: "search",
    class: "input",
    placeholder: "Filter nama wilayah...",
    style: { marginBottom: "8px" },
  });
  const wilayahGrid = el("div", { class: "checkbox-grid", id: "field-wilayah" });

  const sortedWilayah = master.wilayah
    .slice()
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  const renderWilayahCheckboxes = (filterText = "") => {
    clearEl(wilayahGrid);
    const q = filterText.trim().toLowerCase();
    const list = q
      ? sortedWilayah.filter(
          (w) =>
            w.nama.toLowerCase().includes(q) ||
            (w.induk_nama && w.induk_nama.toLowerCase().includes(q))
        )
      : sortedWilayah;

    if (list.length === 0) {
      wilayahGrid.appendChild(el("div", { class: "muted" }, "Wilayah tidak ditemukan."));
      return;
    }

    list.forEach((w) => {
      const cb = el("input", {
        type: "checkbox",
        value: String(w.id),
        checked: selectedIds.has(w.id),
        onChange: () => {
          if (cb.checked) selectedIds.add(w.id);
          else selectedIds.delete(w.id);
        },
      });
      const label = w.jenis_wilayah === "provinsi"
        ? `${w.nama} (Provinsi)`
        : `${w.nama}${w.induk_nama ? ` — ${w.induk_nama}` : ""}`;
      wilayahGrid.appendChild(el("label", { class: "checkbox-item" }, cb, el("span", {}, label)));
    });
  };
  renderWilayahCheckboxes();
  wilayahSearch.addEventListener("input", () => renderWilayahCheckboxes(wilayahSearch.value));

  const btnSubmit = el("button", { type: "submit", class: "btn btn-primary" }, isEdit ? "Simpan Perubahan Draf" : "Simpan sebagai Draf");

  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    el(
      "div",
      { class: "form-grid" },
      buildField({ name: "judul", label: "Judul Peringatan", required: true, control: inpJudul, fullWidth: true }),
      buildField({ name: "tingkat", label: "Tingkat Peringatan", required: true, control: selTingkat }),
      buildField({ name: "kejadian", label: "Kejadian Terkait", required: false, control: selKejadian }),
      buildField({ name: "berlaku_mulai", label: "Berlaku Mulai (WIB)", required: true, control: inpMulai }),
      buildField({ name: "berlaku_sampai", label: "Berlaku Sampai (WIB)", required: true, control: inpSampai }),
      buildField({
        name: "wilayah",
        label: "Wilayah Terdampak (Pilih minimal satu)",
        required: true,
        control: el("div", {}, wilayahSearch, wilayahGrid),
        fullWidth: true,
      }),
      buildField({ name: "isi", label: "Isi Peringatan", required: true, control: inpIsi, fullWidth: true })
    ),
    el(
      "div",
      { class: "form-actions" },
      btnSubmit,
      el("a", { href: "#/peringatan", class: "btn btn-secondary" }, "Batal")
    )
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors(form, errorBanner);

    const fields = {};
    if (!inpJudul.value.trim()) fields.judul = "Judul peringatan wajib diisi.";
    if (!selTingkat.value) fields.tingkat = "Tingkat peringatan wajib dipilih.";
    if (!inpMulai.value) fields.berlaku_mulai = "Waktu berlaku mulai wajib diisi.";
    if (!inpSampai.value) fields.berlaku_sampai = "Waktu berlaku sampai wajib diisi.";
    if (selectedIds.size === 0) fields.wilayah = "Pilih minimal satu wilayah terdampak.";
    if (!inpIsi.value.trim()) fields.isi = "Isi peringatan wajib diisi.";

    if (inpMulai.value && inpSampai.value) {
      const m = new Date(fromDatetimeLocalWIB(inpMulai.value)).getTime();
      const s = new Date(fromDatetimeLocalWIB(inpSampai.value)).getTime();
      if (s <= m) {
        fields.berlaku_sampai = "Waktu berakhir harus lebih akhir daripada waktu mulai.";
      }
    }

    if (Object.keys(fields).length > 0) {
      showFormErrors(form, errorBanner, {
        summary: Object.values(fields).join(" "),
        fields,
      });
      return;
    }

    const payload = {
      judul: inpJudul.value.trim(),
      isi: inpIsi.value.trim(),
      tingkat: Number(selTingkat.value),
      kejadian: selKejadian.value ? Number(selKejadian.value) : null,
      wilayah: Array.from(selectedIds),
      berlaku_mulai: fromDatetimeLocalWIB(inpMulai.value),
      berlaku_sampai: fromDatetimeLocalWIB(inpSampai.value),
    };

    btnSubmit.disabled = true;
    btnSubmit.textContent = "Menyimpan...";
    try {
      if (isEdit) {
        await api.patch(`/peringatan/${existing.id}/`, payload);
        showToast("Draf peringatan berhasil diperbarui.", "success");
      } else {
        await api.post("/peringatan/", payload);
        showToast("Draf peringatan berhasil disimpan (status: Draf).", "success");
      }
      navigate("/peringatan");
    } catch (err) {
      showFormErrors(form, errorBanner, parseApiError(err, "Gagal menyimpan draf peringatan."));
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = isEdit ? "Simpan Perubahan Draf" : "Simpan sebagai Draf";
    }
  });

  container.appendChild(
    el(
      "section",
      { class: "card" },
      el(
        "div",
        { class: "card-header" },
        el(
          "div",
          {},
          el("h2", { class: "card-title" }, isEdit ? "Ubah Draf Peringatan" : "Buat Draf Peringatan"),
          el("p", { class: "card-subtitle" }, "Draf hanya terlihat oleh Petugas dan Administrator sampai diterbitkan oleh Administrator.")
        )
      ),
      form
    )
  );
}
