/**
 * Halaman Kejadian Bencana: Daftar, Filter, Detail, Tambah/Ubah (dengan pemilih koordinat peta),
 * Verifikasi (FR-13), Hapus Logis (FR-10), dan Impor CSV (FR-15).
 */
import { api, downloadFile } from "../api.js";
import { buildField, populateSelect, populateWilayahSelect } from "../components/ui.js";
import { navigate } from "../router.js";
import { isAdmin, isAuthenticated, isPetugasOrAdmin, loadMaster } from "../state.js";
import {
  badgeStatusVerifikasi,
  badgeTingkat,
  buildQuery,
  clearEl,
  clearFormErrors,
  confirmDialog,
  el,
  formatWaktu,
  fromDatetimeLocalWIB,
  openModal,
  parseApiError,
  renderPagination,
  showFormErrors,
  showToast,
  toDatetimeLocalWIB,
} from "../utils.js";

function openImportCsvModal(onImported) {
  const fileInput = el("input", {
    type: "file",
    accept: ".csv,text/csv",
    class: "input",
    id: "csv-berkas",
  });
  const errorBox = el("div", { class: "alert-box alert-error", hidden: true });
  const resultBox = el("div", { class: "stack", hidden: true });
  const btnUpload = el("button", { type: "button", class: "btn btn-primary" }, "Unggah & Impor");
  const btnTemplat = el(
    "button",
    {
      type: "button",
      class: "btn btn-secondary btn-sm",
      onClick: async () => {
        try {
          await downloadFile("/kejadian/templat-csv/", "templat_impor_kejadian.csv");
        } catch (err) {
          showToast(parseApiError(err).summary, "error");
        }
      },
    },
    "Unduh Templat CSV"
  );

  const body = el(
    "div",
    { class: "stack" },
    el(
      "div",
      { class: "alert-box alert-info" },
      el("div", {}, "Unggah berkas CSV UTF-8 (maks. 5 MB / 5.000 baris) dengan kolom: judul, jenis, tingkat, wilayah, waktu_kejadian, lintang, bujur, deskripsi, sumber."),
      el("div", { style: { marginTop: "8px" } }, btnTemplat)
    ),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "csv-berkas" }, "Pilih Berkas CSV"), fileInput),
    errorBox,
    resultBox
  );

  btnUpload.addEventListener("click", async () => {
    errorBox.hidden = true;
    resultBox.hidden = true;
    clearEl(resultBox);

    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      errorBox.textContent = "Pilih berkas CSV terlebih dahulu.";
      errorBox.hidden = false;
      return;
    }

    const fd = new FormData();
    fd.append("berkas", file);

    btnUpload.disabled = true;
    btnUpload.textContent = "Mengimpor...";
    try {
      const res = await api.post("/kejadian/impor-csv/", fd);
      resultBox.hidden = false;
      resultBox.appendChild(
        el(
          "div",
          { class: `alert-box ${res.gagal > 0 ? "alert-warning" : "alert-success"}` },
          el("strong", {}, `Hasil Impor: `),
          `${res.berhasil} berhasil disimpan, ${res.gagal} gagal dari total ${res.total_baris} baris.`
        )
      );

      if (Array.isArray(res.kesalahan) && res.kesalahan.length > 0) {
        const ul = el("ul", { style: { margin: "6px 0 0", paddingLeft: "18px", fontSize: "12.5px" } });
        res.kesalahan.forEach((item) => {
          ul.appendChild(el("li", {}, `Baris ${item.baris}: ${item.alasan}`));
        });
        resultBox.appendChild(
          el("div", { class: "card", style: { padding: "10px 12px" } }, el("strong", { style: { fontSize: "12.5px" } }, "Rincian Baris Gagal:"), ul)
        );
      }

      if (res.berhasil > 0) {
        showToast(`${res.berhasil} kejadian berhasil diimpor.`, "success");
        onImported();
      }
    } catch (err) {
      errorBox.textContent = parseApiError(err, "Gagal mengimpor berkas CSV.").summary;
      errorBox.hidden = false;
    } finally {
      btnUpload.disabled = false;
      btnUpload.textContent = "Unggah & Impor";
    }
  });

  openModal({
    title: "Impor Data Kejadian (CSV)",
    bodyNode: body,
    footerNodes: [btnUpload],
  });
}

export async function renderKejadianList(container) {
  const master = await loadMaster();
  clearEl(container);

  let currentPage = 1;
  const pageSize = 20;

  const inpQ = el("input", { type: "search", class: "input", id: "kej-q", placeholder: "Cari judul atau deskripsi..." });
  const selJenis = el("select", { class: "select", id: "kej-jenis" });
  const selTingkat = el("select", { class: "select", id: "kej-tingkat" });
  const selWilayah = el("select", { class: "select", id: "kej-wilayah" });
  const inpMulai = el("input", { type: "date", class: "input", id: "kej-mulai" });
  const inpAkhir = el("input", { type: "date", class: "input", id: "kej-akhir" });
  const selStatus = el(
    "select",
    { class: "select", id: "kej-status" },
    el("option", { value: "" }, "Semua Status"),
    el("option", { value: "belum_diverifikasi" }, "Belum Diverifikasi"),
    el("option", { value: "terverifikasi" }, "Terverifikasi")
  );

  populateSelect(selJenis, master.jenis, { emptyLabel: "Semua Jenis" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "Semua Tingkat" });
  populateWilayahSelect(selWilayah, master.wilayah, { emptyLabel: "Semua Wilayah" });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnApply = el("button", { type: "submit", class: "btn btn-primary" }, "Cari & Saring");
  const btnReset = el("button", { type: "button", class: "btn btn-secondary" }, "Reset");

  const filterFields = [
    el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-q" }, "Kata Kunci"), inpQ),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-jenis" }, "Jenis"), selJenis),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-tingkat" }, "Tingkat"), selTingkat),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-wilayah" }, "Wilayah"), selWilayah),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-mulai" }, "Tanggal Mulai"), inpMulai),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-akhir" }, "Tanggal Akhir"), inpAkhir),
  ];

  if (isAuthenticated()) {
    filterFields.push(
      el("div", { class: "field" }, el("label", { class: "field-label", for: "kej-status" }, "Status Verifikasi"), selStatus)
    );
  }
  filterFields.push(el("div", { class: "toolbar-actions" }, btnApply, btnReset));

  const filterForm = el("form", { class: "filter-bar" }, filterFields);

  const tbody = el("tbody");
  const paginationSlot = el("div");
  const countBadge = el("span", { class: "badge badge-info" }, "0 kejadian");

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
      status_verifikasi: isAuthenticated() ? selStatus.value : "",
    });

    btnApply.disabled = true;
    try {
      const data = await api.get(`/kejadian/${qs}`);
      const results = data?.results || [];
      countBadge.textContent = `${data?.count ?? 0} kejadian`;

      clearEl(tbody);
      clearEl(paginationSlot);

      if (results.length === 0) {
        tbody.appendChild(
          el("tr", {}, el("td", { colspan: "7", class: "empty-state" }, "Tidak ada data kejadian yang cocok."))
        );
      } else {
        results.forEach((k) => {
          const aksiBtns = el(
            "div",
            { class: "table-actions" },
            el("a", { href: `#/kejadian/${k.id}`, class: "btn btn-sm btn-secondary" }, "Detail")
          );

          if (isPetugasOrAdmin()) {
            aksiBtns.appendChild(
              el("a", { href: `#/kejadian/${k.id}/edit`, class: "btn btn-sm btn-secondary" }, "Ubah")
            );
            if (k.status_verifikasi === "belum_diverifikasi") {
              aksiBtns.appendChild(
                el(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-success",
                    onClick: async () => {
                      const ok = await confirmDialog({
                        title: "Verifikasi Kejadian",
                        message: `Verifikasi kejadian "${k.judul}" agar tampil untuk publik?`,
                        confirmText: "Verifikasi",
                        confirmClass: "btn-success",
                      });
                      if (!ok) return;
                      try {
                        await api.post(`/kejadian/${k.id}/verifikasi/`, {});
                        showToast("Kejadian berhasil diverifikasi.", "success");
                        loadData(currentPage);
                      } catch (err) {
                        showToast(parseApiError(err).summary, "error");
                      }
                    },
                  },
                  "Verifikasi"
                )
              );
            }
          }

          if (isAdmin()) {
            aksiBtns.appendChild(
              el(
                "button",
                {
                  type: "button",
                  class: "btn btn-sm btn-danger",
                  onClick: async () => {
                    const ok = await confirmDialog({
                      title: "Hapus Kejadian (Logis)",
                      message: `Hapus kejadian "${k.judul}" dari daftar aktif? Data tetap tersimpan secara logis di basis data.`,
                      confirmText: "Hapus",
                      confirmClass: "btn-danger",
                    });
                    if (!ok) return;
                    try {
                      await api.delete(`/kejadian/${k.id}/`);
                      showToast("Kejadian berhasil dihapus.", "success");
                      loadData(currentPage);
                    } catch (err) {
                      showToast(parseApiError(err).summary, "error");
                    }
                  },
                },
                "Hapus"
              )
            );
          }

          tbody.appendChild(
            el(
              "tr",
              {},
              el("td", {}, el("a", { href: `#/kejadian/${k.id}`, style: { fontWeight: "600" } }, k.judul)),
              el("td", {}, k.jenis_nama),
              el("td", {}, badgeTingkat(k.tingkat_nama, k.tingkat_warna)),
              el("td", {}, k.wilayah_nama),
              el("td", {}, formatWaktu(k.waktu_kejadian)),
              el("td", {}, badgeStatusVerifikasi(k.status_verifikasi)),
              el("td", {}, aksiBtns)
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
      errorBanner.textContent = parseApiError(err, "Gagal memuat daftar kejadian.").summary;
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
    inpQ.value = "";
    selJenis.value = "";
    selTingkat.value = "";
    selWilayah.value = "";
    inpMulai.value = "";
    inpAkhir.value = "";
    selStatus.value = "";
    loadData(1);
  });

  const toolbarActions = el("div", { class: "toolbar-actions" }, countBadge);
  if (isPetugasOrAdmin()) {
    toolbarActions.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm",
          onClick: () => openImportCsvModal(() => loadData(1)),
        },
        "Impor CSV"
      )
    );
    toolbarActions.appendChild(
      el("a", { href: "#/kejadian/tambah", class: "btn btn-primary btn-sm" }, "+ Tambah Kejadian")
    );
  }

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
            el("h2", { class: "card-title" }, "Daftar Kejadian Bencana"),
            el(
              "p",
              { class: "card-subtitle" },
              isAuthenticated()
                ? "Menampilkan seluruh kejadian aktif termasuk yang belum diverifikasi"
                : "Publik hanya melihat kejadian berstatus Terverifikasi"
            )
          ),
          toolbarActions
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
                el("th", {}, "Judul"),
                el("th", {}, "Jenis"),
                el("th", {}, "Tingkat"),
                el("th", {}, "Wilayah"),
                el("th", {}, "Waktu Kejadian"),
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

export async function renderKejadianDetail(container, { params }) {
  const k = await api.get(`/kejadian/${params.id}/`);
  clearEl(container);

  const headerActions = el(
    "div",
    { class: "toolbar-actions" },
    el("a", { href: "#/kejadian", class: "btn btn-secondary btn-sm" }, "← Kembali")
  );

  if (isPetugasOrAdmin()) {
    headerActions.appendChild(
      el("a", { href: `#/kejadian/${k.id}/edit`, class: "btn btn-secondary btn-sm" }, "Ubah Data")
    );
    headerActions.appendChild(
      el(
        "a",
        {
          href: `#/peringatan/tambah?kejadian=${k.id}&tingkat=${k.tingkat}&wilayah=${k.wilayah}`,
          class: "btn btn-warning btn-sm",
        },
        "Buat Draf Peringatan"
      )
    );
    if (k.status_verifikasi === "belum_diverifikasi") {
      headerActions.appendChild(
        el(
          "button",
          {
            type: "button",
            class: "btn btn-success btn-sm",
            onClick: async () => {
              const ok = await confirmDialog({
                title: "Verifikasi Kejadian",
                message: `Verifikasi kejadian "${k.judul}" sekarang?`,
                confirmText: "Verifikasi",
                confirmClass: "btn-success",
              });
              if (!ok) return;
              try {
                await api.post(`/kejadian/${k.id}/verifikasi/`, {});
                showToast("Kejadian berhasil diverifikasi.", "success");
                renderKejadianDetail(container, { params });
              } catch (err) {
                showToast(parseApiError(err).summary, "error");
              }
            },
          },
          "Verifikasi"
        )
      );
    }
  }

  if (isAdmin()) {
    headerActions.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-danger btn-sm",
          onClick: async () => {
            const ok = await confirmDialog({
              title: "Hapus Kejadian",
              message: `Yakin menghapus kejadian "${k.judul}" secara logis?`,
              confirmText: "Hapus",
              confirmClass: "btn-danger",
            });
            if (!ok) return;
            try {
              await api.delete(`/kejadian/${k.id}/`);
              showToast("Kejadian dihapus.", "success");
              navigate("/kejadian");
            } catch (err) {
              showToast(parseApiError(err).summary, "error");
            }
          },
        },
        "Hapus"
      )
    );
  }

  const mapBox = el("div", { class: "map-detail-canvas" });

  const wilStr = k.provinsi_nama && k.provinsi_nama !== k.wilayah_nama
    ? `${k.wilayah_nama}, ${k.provinsi_nama}`
    : k.wilayah_nama;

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
            el("div", { style: { display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginBottom: "6px" } },
              badgeStatusVerifikasi(k.status_verifikasi),
              badgeTingkat(k.tingkat_nama, k.tingkat_warna)
            ),
            el("h2", { class: "card-title", style: { fontSize: "20px" } }, k.judul)
          ),
          headerActions
        ),
        el(
          "div",
          { class: "meta-grid" },
          el("div", {}, el("div", { class: "meta-item-label" }, "Jenis Bencana"), el("div", { class: "meta-item-val" }, k.jenis_nama)),
          el("div", {}, el("div", { class: "meta-item-label" }, "Wilayah"), el("div", { class: "meta-item-val" }, wilStr)),
          el("div", {}, el("div", { class: "meta-item-label" }, "Waktu Kejadian"), el("div", { class: "meta-item-val" }, formatWaktu(k.waktu_kejadian))),
          el("div", {}, el("div", { class: "meta-item-label" }, "Koordinat"), el("div", { class: "meta-item-val" }, `${Number(k.lintang).toFixed(5)}, ${Number(k.bujur).toFixed(5)}`)),
          el("div", {}, el("div", { class: "meta-item-label" }, "Sumber Informasi"), el("div", { class: "meta-item-val" }, k.sumber || "-")),
          el("div", {}, el("div", { class: "meta-item-label" }, "Dicatat Oleh"), el("div", { class: "meta-item-val" }, k.dibuat_oleh_nama || "-"))
        ),
        el("div", { style: { marginTop: "16px" } },
          el("div", { class: "meta-item-label" }, "Deskripsi Kejadian"),
          // textContent aman dari XSS (TC-53)
          el("div", { class: "prose-box" }, k.deskripsi || "-")
        )
      ),
      el(
        "section",
        { class: "card" },
        el("div", { class: "card-header" }, el("h3", { class: "card-title" }, "Lokasi Pada Peta")),
        mapBox
      )
    )
  );

  let map = null;
  if (window.L) {
    const lat = Number(k.lintang);
    const lon = Number(k.bujur);
    map = window.L.map(mapBox).setView([lat, lon], 10);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);
    const marker = window.L.circleMarker([lat, lon], {
      radius: 10,
      color: "#0F172A",
      weight: 2,
      fillColor: k.tingkat_warna || "#1D4ED8",
      fillOpacity: 0.9,
    }).addTo(map);
    const popupEl = el("div", { class: "popup-box" }, el("strong", {}, k.judul), el("span", { class: "muted" }, wilStr));
    marker.bindPopup(popupEl).openPopup();
  }

  return () => {
    if (map) {
      map.remove();
      map = null;
    }
  };
}

export async function renderKejadianForm(container, { params }) {
  const isEdit = Boolean(params && params.id);
  const [master, existing] = await Promise.all([
    loadMaster(),
    isEdit ? api.get(`/kejadian/${params.id}/`) : Promise.resolve(null),
  ]);

  clearEl(container);

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const inpJudul = el("input", {
    id: "field-judul",
    name: "judul",
    type: "text",
    class: "input",
    placeholder: "Contoh: Banjir genangan di Kecamatan Rappocini",
    value: existing?.judul || "",
  });

  const selJenis = el("select", { id: "field-jenis", name: "jenis", class: "select" });
  populateSelect(selJenis, master.jenis, { emptyLabel: "-- Pilih Jenis Bencana --" });
  if (existing) selJenis.value = String(existing.jenis);

  const selTingkat = el("select", { id: "field-tingkat", name: "tingkat", class: "select" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "-- Pilih Tingkat Kejadian --" });
  if (existing) selTingkat.value = String(existing.tingkat);

  const selWilayah = el("select", { id: "field-wilayah", name: "wilayah", class: "select" });
  populateWilayahSelect(selWilayah, master.wilayah, { emptyLabel: "-- Pilih Wilayah --" });
  if (existing) selWilayah.value = String(existing.wilayah);

  const inpWaktu = el("input", {
    id: "field-waktu_kejadian",
    name: "waktu_kejadian",
    type: "datetime-local",
    class: "input",
    value: toDatetimeLocalWIB(existing?.waktu_kejadian || new Date().toISOString()),
  });

  const inpSumber = el("input", {
    id: "field-sumber",
    name: "sumber",
    type: "text",
    class: "input",
    placeholder: "Opsional, mis. BPBD Kota Makassar",
    value: existing?.sumber || "",
  });

  const inpLat = el("input", {
    id: "field-lintang",
    name: "lintang",
    type: "number",
    step: "any",
    class: "input",
    placeholder: "Rentang -90 s.d. 90 (mis. -5.15)",
    value: existing ? String(existing.lintang) : "-5.15",
  });

  const inpLon = el("input", {
    id: "field-bujur",
    name: "bujur",
    type: "number",
    step: "any",
    class: "input",
    placeholder: "Rentang -180 s.d. 180 (mis. 119.43)",
    value: existing ? String(existing.bujur) : "119.43",
  });

  const inpDeskripsi = el("textarea", {
    id: "field-deskripsi",
    name: "deskripsi",
    class: "textarea",
    placeholder: "Jelaskan kronologi, dampak, atau kondisi di lapangan...",
  });
  inpDeskripsi.value = existing?.deskripsi || "";

  const mapPickerBox = el("div", { class: "map-picker-canvas" });
  const btnSubmit = el("button", { type: "submit", class: "btn btn-primary" }, isEdit ? "Simpan Perubahan" : "Simpan Kejadian");

  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    el(
      "div",
      { class: "form-grid" },
      buildField({ name: "judul", label: "Judul Kejadian", required: true, control: inpJudul, fullWidth: true }),
      buildField({ name: "jenis", label: "Jenis Bencana", required: true, control: selJenis }),
      buildField({ name: "tingkat", label: "Tingkat Kejadian", required: true, control: selTingkat }),
      buildField({ name: "wilayah", label: "Wilayah", required: true, control: selWilayah }),
      buildField({ name: "waktu_kejadian", label: "Waktu Kejadian (WIB)", required: true, control: inpWaktu }),
      buildField({ name: "lintang", label: "Lintang (Latitude)", required: true, control: inpLat, hint: "Nilai antara -90 dan 90. Klik peta di bawah untuk memilih titik." }),
      buildField({ name: "bujur", label: "Bujur (Longitude)", required: true, control: inpLon, hint: "Nilai antara -180 dan 180." }),
      el("div", { class: "field form-full" }, el("span", { class: "field-label" }, "Pilih Titik Koordinat di Peta (Opsional)"), mapPickerBox),
      buildField({ name: "sumber", label: "Sumber Informasi", required: false, control: inpSumber, fullWidth: true }),
      buildField({ name: "deskripsi", label: "Deskripsi Kejadian", required: true, control: inpDeskripsi, fullWidth: true })
    ),
    el(
      "div",
      { class: "form-actions" },
      btnSubmit,
      el("a", { href: isEdit ? `#/kejadian/${existing.id}` : "#/kejadian", class: "btn btn-secondary" }, "Batal")
    )
  );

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
          el("h2", { class: "card-title" }, isEdit ? "Ubah Data Kejadian" : "Tambah Kejadian Bencana"),
          el("p", { class: "card-subtitle" }, isEdit ? "Perbarui informasi kejadian bencana." : "Kejadian baru akan berstatus Belum Diverifikasi sebelum diperiksa.")
        )
      ),
      form
    )
  );

  // Inisialisasi pemilih koordinat Leaflet (UC-04)
  let pickerMap = null;
  let pin = null;
  if (window.L) {
    const startLat = parseFloat(inpLat.value) || -2.5;
    const startLon = parseFloat(inpLon.value) || 118.0;
    pickerMap = window.L.map(mapPickerBox).setView([startLat, startLon], existing ? 10 : 5);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(pickerMap);
    pin = window.L.marker([startLat, startLon], { draggable: true }).addTo(pickerMap);

    const syncPinToInputs = (latlng) => {
      inpLat.value = latlng.lat.toFixed(6);
      inpLon.value = latlng.lng.toFixed(6);
    };

    pickerMap.on("click", (ev) => {
      pin.setLatLng(ev.latlng);
      syncPinToInputs(ev.latlng);
    });
    pin.on("dragend", () => {
      syncPinToInputs(pin.getLatLng());
    });

    const syncInputsToPin = () => {
      const lat = parseFloat(inpLat.value);
      const lon = parseFloat(inpLon.value);
      if (!Number.isNaN(lat) && !Number.isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
        pin.setLatLng([lat, lon]);
        pickerMap.panTo([lat, lon]);
      }
    };
    inpLat.addEventListener("change", syncInputsToPin);
    inpLon.addEventListener("change", syncInputsToPin);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors(form, errorBanner);

    const fields = {};
    if (!inpJudul.value.trim()) fields.judul = "Judul kejadian wajib diisi.";
    if (!selJenis.value) fields.jenis = "Jenis bencana wajib dipilih.";
    if (!selTingkat.value) fields.tingkat = "Tingkat kejadian wajib dipilih.";
    if (!selWilayah.value) fields.wilayah = "Wilayah wajib dipilih.";
    if (!inpWaktu.value) fields.waktu_kejadian = "Waktu kejadian wajib diisi.";
    if (!inpDeskripsi.value.trim()) fields.deskripsi = "Deskripsi kejadian wajib diisi.";

    const latVal = parseFloat(inpLat.value);
    const lonVal = parseFloat(inpLon.value);
    if (inpLat.value.trim() === "" || Number.isNaN(latVal)) {
      fields.lintang = "Lintang harus berupa angka.";
    } else if (latVal < -90 || latVal > 90) {
      fields.lintang = "Lintang harus antara -90 dan 90.";
    }
    if (inpLon.value.trim() === "" || Number.isNaN(lonVal)) {
      fields.bujur = "Bujur harus berupa angka.";
    } else if (lonVal < -180 || lonVal > 180) {
      fields.bujur = "Bujur harus antara -180 dan 180.";
    }

    if (inpWaktu.value) {
      const isoWaktu = fromDatetimeLocalWIB(inpWaktu.value);
      if (new Date(isoWaktu).getTime() > Date.now() + 60000) {
        fields.waktu_kejadian = "Waktu kejadian tidak boleh melebihi waktu saat ini.";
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
      jenis: Number(selJenis.value),
      tingkat: Number(selTingkat.value),
      wilayah: Number(selWilayah.value),
      waktu_kejadian: fromDatetimeLocalWIB(inpWaktu.value),
      lintang: latVal,
      bujur: lonVal,
      sumber: inpSumber.value.trim() || null,
      deskripsi: inpDeskripsi.value.trim(),
    };

    btnSubmit.disabled = true;
    btnSubmit.textContent = "Menyimpan...";
    try {
      const saved = isEdit
        ? await api.patch(`/kejadian/${existing.id}/`, payload)
        : await api.post("/kejadian/", payload);
      showToast(
        isEdit ? "Perubahan kejadian berhasil disimpan." : "Kejadian berhasil ditambahkan (status: Belum Diverifikasi).",
        "success"
      );
      navigate(`/kejadian/${saved.id}`);
    } catch (err) {
      showFormErrors(form, errorBanner, parseApiError(err, "Gagal menyimpan data kejadian."));
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = isEdit ? "Simpan Perubahan" : "Simpan Kejadian";
    }
  });

  return () => {
    if (pickerMap) {
      pickerMap.remove();
      pickerMap = null;
    }
  };
}
