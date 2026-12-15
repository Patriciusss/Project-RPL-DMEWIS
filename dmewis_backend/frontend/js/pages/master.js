/**
 * Halaman Pengelolaan Data Master: Jenis Bencana (FR-05), Tingkat Kejadian (FR-06),
 * dan Wilayah (FR-07). Khusus Administrator.
 */
import { api } from "../api.js";
import { buildField, populateSelect } from "../components/ui.js";
import { loadMaster } from "../state.js";
import {
  clearEl,
  clearFormErrors,
  closeModal,
  confirmDialog,
  el,
  openModal,
  parseApiError,
  showFormErrors,
  showToast,
} from "../utils.js";

function openJenisModal(existing, onSaved) {
  const isEdit = Boolean(existing);
  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const inpNama = el("input", {
    id: "field-nama",
    name: "nama",
    type: "text",
    class: "input",
    value: existing?.nama || "",
    placeholder: "Contoh: Tsunami",
  });
  const inpDesk = el("textarea", {
    id: "field-deskripsi",
    name: "deskripsi",
    class: "textarea",
    placeholder: "Penjelasan singkat jenis bencana (opsional)",
  });
  inpDesk.value = existing?.deskripsi || "";

  const btnSave = el("button", { type: "button", class: "btn btn-primary" }, isEdit ? "Simpan" : "Tambah");
  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    buildField({ name: "nama", label: "Nama Jenis Bencana", required: true, control: inpNama }),
    buildField({ name: "deskripsi", label: "Deskripsi", control: inpDesk })
  );

  const submit = async () => {
    clearFormErrors(form, errorBanner);
    if (!inpNama.value.trim()) {
      showFormErrors(form, errorBanner, {
        summary: "Nama jenis bencana wajib diisi.",
        fields: { nama: "Nama jenis bencana wajib diisi." },
      });
      return;
    }
    btnSave.disabled = true;
    try {
      const payload = { nama: inpNama.value.trim(), deskripsi: inpDesk.value.trim() };
      if (isEdit) await api.patch(`/jenis-bencana/${existing.id}/`, payload);
      else await api.post("/jenis-bencana/", payload);
      await loadMaster(true);
      showToast(isEdit ? "Jenis bencana diperbarui." : "Jenis bencana ditambahkan.", "success");
      closeModal();
      onSaved();
    } catch (err) {
      showFormErrors(form, errorBanner, parseApiError(err));
    } finally {
      btnSave.disabled = false;
    }
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
  });
  btnSave.addEventListener("click", submit);

  openModal({
    title: isEdit ? "Ubah Jenis Bencana" : "Tambah Jenis Bencana",
    bodyNode: form,
    footerNodes: [el("button", { type: "button", class: "btn btn-secondary", onClick: closeModal }, "Batal"), btnSave],
  });
}

function openTingkatModal(existing, onSaved) {
  const isEdit = Boolean(existing);
  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const inpNama = el("input", {
    id: "field-nama",
    name: "nama",
    type: "text",
    class: "input",
    value: existing?.nama || "",
    placeholder: "Contoh: Tinggi",
  });
  const inpUrutan = el("input", {
    id: "field-urutan",
    name: "urutan",
    type: "number",
    class: "input",
    value: existing ? String(existing.urutan) : "",
    placeholder: "Angka urutan (1, 2, 3, ...)",
  });
  const initialColor = existing?.kode_warna || "#FF9800";
  const inpPicker = el("input", { type: "color", class: "color-picker", value: initialColor, "aria-label": "Pilih warna" });
  const inpWarna = el("input", {
    id: "field-kode_warna",
    name: "kode_warna",
    type: "text",
    class: "input",
    value: initialColor,
    placeholder: "#FF9800",
  });

  inpPicker.addEventListener("input", () => {
    inpWarna.value = inpPicker.value.toUpperCase();
  });
  inpWarna.addEventListener("input", () => {
    if (/^#[0-9A-Fa-f]{6}$/.test(inpWarna.value)) {
      inpPicker.value = inpWarna.value;
    }
  });

  const btnSave = el("button", { type: "button", class: "btn btn-primary" }, isEdit ? "Simpan" : "Tambah");
  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    buildField({ name: "nama", label: "Nama Tingkat Kejadian", required: true, control: inpNama }),
    buildField({ name: "urutan", label: "Urutan", required: true, control: inpUrutan }),
    buildField({
      name: "kode_warna",
      label: "Kode Warna Penanda (#RRGGBB)",
      required: true,
      control: el("div", { class: "color-input-row" }, inpPicker, inpWarna),
    })
  );

  const submit = async () => {
    clearFormErrors(form, errorBanner);
    const fields = {};
    if (!inpNama.value.trim()) fields.nama = "Nama tingkat wajib diisi.";
    if (!inpUrutan.value || Number.isNaN(Number(inpUrutan.value))) fields.urutan = "Urutan harus berupa angka.";
    if (!/^#[0-9A-Fa-f]{6}$/.test(inpWarna.value.trim())) {
      fields.kode_warna = "Kode warna harus berformat heksadesimal, mis. #FF9800.";
    }
    if (Object.keys(fields).length) {
      showFormErrors(form, errorBanner, { summary: Object.values(fields).join(" "), fields });
      return;
    }
    btnSave.disabled = true;
    try {
      const payload = {
        nama: inpNama.value.trim(),
        urutan: Number(inpUrutan.value),
        kode_warna: inpWarna.value.trim().toUpperCase(),
      };
      if (isEdit) await api.patch(`/tingkat-kejadian/${existing.id}/`, payload);
      else await api.post("/tingkat-kejadian/", payload);
      await loadMaster(true);
      showToast(isEdit ? "Tingkat kejadian diperbarui." : "Tingkat kejadian ditambahkan.", "success");
      closeModal();
      onSaved();
    } catch (err) {
      showFormErrors(form, errorBanner, parseApiError(err));
    } finally {
      btnSave.disabled = false;
    }
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
  });
  btnSave.addEventListener("click", submit);

  openModal({
    title: isEdit ? "Ubah Tingkat Kejadian" : "Tambah Tingkat Kejadian",
    bodyNode: form,
    footerNodes: [el("button", { type: "button", class: "btn btn-secondary", onClick: closeModal }, "Batal"), btnSave],
  });
}

function openWilayahModal(existing, provinsiList, onSaved) {
  const isEdit = Boolean(existing);
  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const inpNama = el("input", {
    id: "field-nama",
    name: "nama",
    type: "text",
    class: "input",
    value: existing?.nama || "",
    placeholder: "Contoh: Kabupaten Maros",
  });
  const selJenis = el(
    "select",
    { id: "field-jenis_wilayah", name: "jenis_wilayah", class: "select" },
    el("option", { value: "kabupaten_kota" }, "Kabupaten / Kota"),
    el("option", { value: "provinsi" }, "Provinsi")
  );
  selJenis.value = existing?.jenis_wilayah || "kabupaten_kota";

  const selInduk = el("select", { id: "field-induk_wilayah", name: "induk_wilayah", class: "select" });
  populateSelect(selInduk, provinsiList.filter((p) => !existing || p.id !== existing.id), {
    emptyLabel: "-- Pilih Provinsi Induk --",
  });
  if (existing?.induk_wilayah) selInduk.value = String(existing.induk_wilayah);

  const indukWrap = buildField({
    name: "induk_wilayah",
    label: "Provinsi Induk",
    required: true,
    control: selInduk,
  });

  const toggleInduk = () => {
    indukWrap.hidden = selJenis.value === "provinsi";
  };
  toggleInduk();
  selJenis.addEventListener("change", toggleInduk);

  const btnSave = el("button", { type: "button", class: "btn btn-primary" }, isEdit ? "Simpan" : "Tambah");
  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    buildField({ name: "nama", label: "Nama Wilayah", required: true, control: inpNama }),
    buildField({ name: "jenis_wilayah", label: "Jenis Wilayah", required: true, control: selJenis }),
    indukWrap
  );

  const submit = async () => {
    clearFormErrors(form, errorBanner);
    const fields = {};
    if (!inpNama.value.trim()) fields.nama = "Nama wilayah wajib diisi.";
    if (selJenis.value === "kabupaten_kota" && !selInduk.value) {
      fields.induk_wilayah = "Kabupaten/kota harus memilih provinsi induk.";
    }
    if (Object.keys(fields).length) {
      showFormErrors(form, errorBanner, { summary: Object.values(fields).join(" "), fields });
      return;
    }

    btnSave.disabled = true;
    try {
      const payload = {
        nama: inpNama.value.trim(),
        jenis_wilayah: selJenis.value,
        induk_wilayah: selJenis.value === "provinsi" ? null : Number(selInduk.value),
      };
      if (isEdit) await api.patch(`/wilayah/${existing.id}/`, payload);
      else await api.post("/wilayah/", payload);
      await loadMaster(true);
      showToast(isEdit ? "Wilayah diperbarui." : "Wilayah ditambahkan.", "success");
      closeModal();
      onSaved();
    } catch (err) {
      showFormErrors(form, errorBanner, parseApiError(err));
    } finally {
      btnSave.disabled = false;
    }
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
  });
  btnSave.addEventListener("click", submit);

  openModal({
    title: isEdit ? "Ubah Wilayah" : "Tambah Wilayah",
    bodyNode: form,
    footerNodes: [el("button", { type: "button", class: "btn btn-secondary", onClick: closeModal }, "Batal"), btnSave],
  });
}

export async function renderMaster(container) {
  let activeTab = "jenis"; // "jenis" | "tingkat" | "wilayah"
  let wilayahFilter = "";

  clearEl(container);

  const tabSlot = el("div");

  const deleteMasterItem = async (endpoint, nama) => {
    const ok = await confirmDialog({
      title: "Hapus Data Master",
      message: `Hapus "${nama}"? Penghapusan ditolak jika masih dipakai oleh kejadian atau peringatan.`,
      confirmText: "Hapus",
      confirmClass: "btn-danger",
    });
    if (!ok) return false;
    try {
      await api.delete(endpoint);
      await loadMaster(true);
      showToast(`"${nama}" berhasil dihapus.`, "success");
      return true;
    } catch (err) {
      showToast(parseApiError(err, "Gagal menghapus data master.").summary, "error", 5500);
      return false;
    }
  };

  const renderTabContent = async () => {
    const master = await loadMaster(true);
    clearEl(tabSlot);

    if (activeTab === "jenis") {
      const tbody = el("tbody");
      master.jenis.forEach((j) => {
        tbody.appendChild(
          el(
            "tr",
            {},
            el("td", { style: { fontWeight: "700" } }, j.nama),
            el("td", {}, j.deskripsi || "-"),
            el(
              "td",
              {},
              el(
                "div",
                { class: "table-actions" },
                el(
                  "button",
                  { type: "button", class: "btn btn-sm btn-secondary", onClick: () => openJenisModal(j, renderTabContent) },
                  "Ubah"
                ),
                el(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-danger",
                    onClick: async () => {
                      if (await deleteMasterItem(`/jenis-bencana/${j.id}/`, j.nama)) renderTabContent();
                    },
                  },
                  "Hapus"
                )
              )
            )
          )
        );
      });

      tabSlot.appendChild(
        el(
          "div",
          { class: "stack" },
          el(
            "div",
            { class: "page-toolbar" },
            el("p", { class: "muted", style: { margin: 0 } }, `Total ${master.jenis.length} jenis bencana`),
            el(
              "button",
              { type: "button", class: "btn btn-primary btn-sm", onClick: () => openJenisModal(null, renderTabContent) },
              "+ Tambah Jenis Bencana"
            )
          ),
          el(
            "div",
            { class: "table-wrap" },
            el(
              "table",
              { class: "data-table" },
              el("thead", {}, el("tr", {}, el("th", {}, "Nama"), el("th", {}, "Deskripsi"), el("th", {}, "Aksi"))),
              tbody
            )
          )
        )
      );
    } else if (activeTab === "tingkat") {
      const tbody = el("tbody");
      master.tingkat.forEach((t) => {
        tbody.appendChild(
          el(
            "tr",
            {},
            el("td", {}, String(t.urutan)),
            el("td", { style: { fontWeight: "700" } }, t.nama),
            el(
              "td",
              {},
              el(
                "span",
                { style: { display: "inline-flex", alignItems: "center", gap: "8px" } },
                el("span", { class: "color-dot", style: { backgroundColor: t.kode_warna, width: "16px", height: "16px" } }),
                el("code", {}, t.kode_warna)
              )
            ),
            el(
              "td",
              {},
              el(
                "div",
                { class: "table-actions" },
                el(
                  "button",
                  { type: "button", class: "btn btn-sm btn-secondary", onClick: () => openTingkatModal(t, renderTabContent) },
                  "Ubah"
                ),
                el(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-danger",
                    onClick: async () => {
                      if (await deleteMasterItem(`/tingkat-kejadian/${t.id}/`, t.nama)) renderTabContent();
                    },
                  },
                  "Hapus"
                )
              )
            )
          )
        );
      });

      tabSlot.appendChild(
        el(
          "div",
          { class: "stack" },
          el(
            "div",
            { class: "page-toolbar" },
            el("p", { class: "muted", style: { margin: 0 } }, "Warna penanda pada peta dan grafik mengikuti kode warna tingkat kejadian."),
            el(
              "button",
              { type: "button", class: "btn btn-primary btn-sm", onClick: () => openTingkatModal(null, renderTabContent) },
              "+ Tambah Tingkat"
            )
          ),
          el(
            "div",
            { class: "table-wrap" },
            el(
              "table",
              { class: "data-table" },
              el("thead", {}, el("tr", {}, el("th", {}, "Urutan"), el("th", {}, "Nama"), el("th", {}, "Kode Warna"), el("th", {}, "Aksi"))),
              tbody
            )
          )
        )
      );
    } else {
      const provs = master.wilayah.filter((w) => w.jenis_wilayah === "provinsi");
      const filtered = wilayahFilter
        ? master.wilayah.filter((w) => w.jenis_wilayah === wilayahFilter)
        : master.wilayah;

      const selJenisFilter = el(
        "select",
        { class: "select", style: { width: "auto" } },
        el("option", { value: "" }, "Semua Jenis Wilayah"),
        el("option", { value: "provinsi" }, "Provinsi"),
        el("option", { value: "kabupaten_kota" }, "Kabupaten / Kota")
      );
      selJenisFilter.value = wilayahFilter;
      selJenisFilter.addEventListener("change", () => {
        wilayahFilter = selJenisFilter.value;
        renderTabContent();
      });

      const tbody = el("tbody");
      filtered.forEach((w) => {
        tbody.appendChild(
          el(
            "tr",
            {},
            el("td", { style: { fontWeight: "700" } }, w.nama),
            el(
              "td",
              {},
              el("span", { class: `badge ${w.jenis_wilayah === "provinsi" ? "badge-info" : "badge-neutral"}` }, w.jenis_wilayah === "provinsi" ? "Provinsi" : "Kabupaten/Kota")
            ),
            el("td", {}, w.induk_nama || "-"),
            el(
              "td",
              {},
              el(
                "div",
                { class: "table-actions" },
                el(
                  "button",
                  { type: "button", class: "btn btn-sm btn-secondary", onClick: () => openWilayahModal(w, provs, renderTabContent) },
                  "Ubah"
                ),
                el(
                  "button",
                  {
                    type: "button",
                    class: "btn btn-sm btn-danger",
                    onClick: async () => {
                      if (await deleteMasterItem(`/wilayah/${w.id}/`, w.nama)) renderTabContent();
                    },
                  },
                  "Hapus"
                )
              )
            )
          )
        );
      });

      tabSlot.appendChild(
        el(
          "div",
          { class: "stack" },
          el(
            "div",
            { class: "page-toolbar" },
            el("div", { class: "toolbar-actions" }, selJenisFilter, el("span", { class: "muted" }, `${filtered.length} wilayah`)),
            el(
              "button",
              { type: "button", class: "btn btn-primary btn-sm", onClick: () => openWilayahModal(null, provs, renderTabContent) },
              "+ Tambah Wilayah"
            )
          ),
          el(
            "div",
            { class: "table-wrap" },
            el(
              "table",
              { class: "data-table" },
              el("thead", {}, el("tr", {}, el("th", {}, "Nama Wilayah"), el("th", {}, "Jenis"), el("th", {}, "Provinsi Induk"), el("th", {}, "Aksi"))),
              tbody
            )
          )
        )
      );
    }
  };

  const tabBtns = {
    jenis: el("button", { type: "button", class: "tab-btn active" }, "Jenis Bencana"),
    tingkat: el("button", { type: "button", class: "tab-btn" }, "Tingkat Kejadian"),
    wilayah: el("button", { type: "button", class: "tab-btn" }, "Wilayah"),
  };

  Object.entries(tabBtns).forEach(([key, btn]) => {
    btn.addEventListener("click", () => {
      activeTab = key;
      Object.entries(tabBtns).forEach(([k, b]) => b.classList.toggle("active", k === key));
      renderTabContent();
    });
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
          el("h2", { class: "card-title" }, "Pengelolaan Data Master"),
          el("p", { class: "card-subtitle" }, "Kelola referensi jenis bencana, tingkat kejadian & warna, serta data wilayah.")
        )
      ),
      el("div", { class: "tabs" }, tabBtns.jenis, tabBtns.tingkat, tabBtns.wilayah),
      tabSlot
    )
  );

  await renderTabContent();
}
