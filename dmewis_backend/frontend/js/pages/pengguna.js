/**
 * Halaman Pengelolaan Akun Pengguna (FR-03, TC-04, TC-05 — khusus Administrator).
 */
import { api } from "../api.js";
import { buildField } from "../components/ui.js";
import { state } from "../state.js";
import {
  clearEl,
  clearFormErrors,
  closeModal,
  confirmDialog,
  el,
  openModal,
  parseApiError,
  renderPagination,
  showFormErrors,
  showToast,
} from "../utils.js";

function openUserModal(existing, onSaved) {
  const isEdit = Boolean(existing);
  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });

  const inpUsername = el("input", {
    id: "field-nama_pengguna",
    name: "nama_pengguna",
    type: "text",
    class: "input",
    value: existing?.nama_pengguna || "",
    placeholder: "Contoh: petugas3",
  });
  const inpNama = el("input", {
    id: "field-nama_lengkap",
    name: "nama_lengkap",
    type: "text",
    class: "input",
    value: existing?.nama_lengkap || "",
    placeholder: "Nama lengkap pengguna",
  });
  const selPeran = el(
    "select",
    { id: "field-peran", name: "peran", class: "select" },
    el("option", { value: "petugas" }, "Petugas"),
    el("option", { value: "administrator" }, "Administrator")
  );
  selPeran.value = existing?.peran || "petugas";

  const inpSandi = el("input", {
    id: "field-kata_sandi",
    name: "kata_sandi",
    type: "password",
    class: "input",
    placeholder: isEdit ? "Kosongkan jika tidak mengubah sandi" : "Minimal 8 karakter",
  });

  const cbAktif = el("input", {
    id: "field-status_aktif",
    name: "status_aktif",
    type: "checkbox",
    checked: existing ? Boolean(existing.status_aktif) : true,
  });

  const btnSave = el("button", { type: "submit", class: "btn btn-primary" }, isEdit ? "Simpan Perubahan" : "Buat Akun");

  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    buildField({ name: "nama_pengguna", label: "Nama Pengguna", required: true, control: inpUsername }),
    buildField({ name: "nama_lengkap", label: "Nama Lengkap", required: true, control: inpNama }),
    buildField({ name: "peran", label: "Peran", required: true, control: selPeran }),
    buildField({
      name: "kata_sandi",
      label: isEdit ? "Kata Sandi Baru (Opsional)" : "Kata Sandi",
      required: !isEdit,
      control: inpSandi,
      hint: "Minimal 8 karakter.",
    }),
    el(
      "label",
      { class: "checkbox-item" },
      cbAktif,
      el("span", {}, "Akun Aktif (dapat login)")
    ),
    el("div", { class: "field-error", dataset: { errorFor: "status_aktif" }, hidden: true })
  );

  const submitForm = async () => {
    clearFormErrors(form, errorBanner);
    const fields = {};
    if (!inpUsername.value.trim()) fields.nama_pengguna = "Nama pengguna wajib diisi.";
    if (!inpNama.value.trim()) fields.nama_lengkap = "Nama lengkap wajib diisi.";
    if (!isEdit && inpSandi.value.length < 8) {
      fields.kata_sandi = "Kata sandi wajib diisi minimal 8 karakter.";
    } else if (isEdit && inpSandi.value && inpSandi.value.length < 8) {
      fields.kata_sandi = "Kata sandi minimal 8 karakter.";
    }
    if (Object.keys(fields).length) {
      showFormErrors(form, errorBanner, { summary: Object.values(fields).join(" "), fields });
      return;
    }

    const payload = {
      nama_pengguna: inpUsername.value.trim(),
      nama_lengkap: inpNama.value.trim(),
      peran: selPeran.value,
      status_aktif: cbAktif.checked,
    };
    if (inpSandi.value) {
      payload.kata_sandi = inpSandi.value;
    }

    btnSave.disabled = true;
    btnSave.textContent = "Menyimpan...";
    try {
      if (isEdit) {
        await api.patch(`/pengguna/${existing.id}/`, payload);
        showToast("Akun pengguna berhasil diperbarui.", "success");
      } else {
        await api.post("/pengguna/", payload);
        showToast("Akun pengguna baru berhasil dibuat.", "success");
      }
      closeModal();
      onSaved();
    } catch (err) {
      showFormErrors(form, errorBanner, parseApiError(err, "Gagal menyimpan akun pengguna."));
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = isEdit ? "Simpan Perubahan" : "Buat Akun";
    }
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitForm();
  });
  btnSave.addEventListener("click", submitForm);

  openModal({
    title: isEdit ? `Ubah Akun: ${existing.nama_pengguna}` : "Tambah Akun Pengguna",
    bodyNode: form,
    footerNodes: [
      el("button", { type: "button", class: "btn btn-secondary", onClick: closeModal }, "Batal"),
      btnSave,
    ],
  });
}

export async function renderPengguna(container) {
  clearEl(container);
  let currentPage = 1;
  const pageSize = 20;

  const tbody = el("tbody");
  const paginationSlot = el("div");
  const countBadge = el("span", { class: "badge badge-info" }, "0 akun");

  const loadData = async (page = 1) => {
    currentPage = page;
    const data = await api.get(`/pengguna/?page=${page}&ukuran=${pageSize}`);
    const results = data?.results || [];
    countBadge.textContent = `${data?.count ?? 0} akun`;

    clearEl(tbody);
    clearEl(paginationSlot);

    if (results.length === 0) {
      tbody.appendChild(el("tr", {}, el("td", { colspan: "5", class: "empty-state" }, "Belum ada data pengguna.")));
    } else {
      results.forEach((u) => {
        const isSelf = state.user && u.id === state.user.id;
        const aksi = el(
          "div",
          { class: "table-actions" },
          el(
            "button",
            {
              type: "button",
              class: "btn btn-sm btn-secondary",
              onClick: () => openUserModal(u, () => loadData(currentPage)),
            },
            "Ubah"
          )
        );

        if (!isSelf) {
          aksi.appendChild(
            el(
              "button",
              {
                type: "button",
                class: `btn btn-sm ${u.status_aktif ? "btn-warning" : "btn-success"}`,
                onClick: async () => {
                  const targetState = !u.status_aktif;
                  const ok = await confirmDialog({
                    title: targetState ? "Aktifkan Akun" : "Nonaktifkan Akun",
                    message: targetState
                      ? `Aktifkan kembali akun "${u.nama_pengguna}"?`
                      : `Nonaktifkan akun "${u.nama_pengguna}"? Akun yang dinonaktifkan tidak dapat login.`,
                    confirmText: targetState ? "Aktifkan" : "Nonaktifkan",
                    confirmClass: targetState ? "btn-success" : "btn-warning",
                  });
                  if (!ok) return;
                  try {
                    await api.patch(`/pengguna/${u.id}/`, { status_aktif: targetState });
                    showToast(
                      targetState ? "Akun berhasil diaktifkan." : "Akun berhasil dinonaktifkan.",
                      "success"
                    );
                    loadData(currentPage);
                  } catch (err) {
                    showToast(parseApiError(err).summary, "error");
                  }
                },
              },
              u.status_aktif ? "Nonaktifkan" : "Aktifkan"
            )
          );
        }

        tbody.appendChild(
          el(
            "tr",
            {},
            el("td", { style: { fontWeight: "700" } }, u.nama_pengguna, isSelf ? " (Anda)" : ""),
            el("td", {}, u.nama_lengkap),
            el(
              "td",
              {},
              el("span", { class: `badge ${u.peran === "administrator" ? "badge-info" : "badge-neutral"}` }, u.peran)
            ),
            el(
              "td",
              {},
              el("span", { class: `badge ${u.status_aktif ? "badge-success" : "badge-muted"}` }, u.status_aktif ? "Aktif" : "Nonaktif")
            ),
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
        onPageChange: (next) => loadData(next),
      })
    );
  };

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
            el("h2", { class: "card-title" }, "Pengelolaan Akun Pengguna"),
            el("p", { class: "card-subtitle" }, "Tambah akun petugas/administrator, ubah peran, atau nonaktifkan akun.")
          ),
          el(
            "div",
            { class: "toolbar-actions" },
            countBadge,
            el(
              "button",
              {
                type: "button",
                class: "btn btn-primary btn-sm",
                onClick: () => openUserModal(null, () => loadData(1)),
              },
              "+ Tambah Pengguna"
            )
          )
        ),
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
                el("th", {}, "Nama Pengguna"),
                el("th", {}, "Nama Lengkap"),
                el("th", {}, "Peran"),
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
