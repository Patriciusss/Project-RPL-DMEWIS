/**
 * Komponen UI bersama: banner peringatan aktif (FR-30), pengisi opsi dropdown master,
 * dan pembangun field formulir dengan pesan galat per-isian (NFR-10).
 */
import { badgeTingkat, el, formatWaktu } from "../utils.js";

export function renderActiveWarningsSection(warnings, { emptyMessage = null } = {}) {
  if (!warnings || warnings.length === 0) {
    if (!emptyMessage) return null;
    return el(
      "div",
      { class: "alert-box alert-info" },
      el("strong", {}, "Status Peringatan: "),
      emptyMessage
    );
  }

  const stack = el("div", { class: "warning-stack" });
  warnings.forEach((w) => {
    const daerah = (w.wilayah_terdampak || []).map((x) => x.nama).join(", ") || "-";
    const accent = w.tingkat_warna && /^#[0-9A-Fa-f]{6}$/.test(w.tingkat_warna)
      ? w.tingkat_warna
      : "#DC2626";

    stack.appendChild(
      el(
        "article",
        { class: "warning-banner", style: { borderLeftColor: accent } },
        el(
          "div",
          { class: "warning-banner-head" },
          el(
            "div",
            { class: "warning-banner-title" },
            el("span", { class: "badge badge-danger" }, "PERINGATAN AKTIF (SIMULASI)"),
            badgeTingkat(w.tingkat_nama, w.tingkat_warna),
            el("span", {}, w.judul)
          ),
          el("span", { class: "muted" }, `Berlaku s.d. ${formatWaktu(w.berlaku_sampai)}`)
        ),
        el("p", { style: { margin: "2px 0 4px" } }, w.isi),
        el(
          "div",
          { class: "warning-banner-meta" },
          el("span", {}, `Wilayah terdampak: ${daerah}`),
          w.kejadian_judul ? el("span", {}, `Kejadian terkait: ${w.kejadian_judul}`) : null
        )
      )
    );
  });
  return stack;
}

export function populateSelect(selectEl, items, { emptyLabel = "Semua", valueKey = "id", labelFn } = {}) {
  while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
  if (emptyLabel !== null) {
    selectEl.appendChild(el("option", { value: "" }, emptyLabel));
  }
  items.forEach((item) => {
    const label = labelFn ? labelFn(item) : item.nama;
    selectEl.appendChild(el("option", { value: String(item[valueKey]) }, label));
  });
}

export function populateWilayahSelect(selectEl, wilayahList, { emptyLabel = "Semua Wilayah", onlyKabKota = false } = {}) {
  while (selectEl.firstChild) selectEl.removeChild(selectEl.firstChild);
  if (emptyLabel !== null) {
    selectEl.appendChild(el("option", { value: "" }, emptyLabel));
  }

  const provs = wilayahList
    .filter((w) => w.jenis_wilayah === "provinsi")
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  const kabs = wilayahList
    .filter((w) => w.jenis_wilayah === "kabupaten_kota")
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  if (!onlyKabKota && provs.length) {
    const grpProv = el("optgroup", { label: "Provinsi (mencakup seluruh kab/kota)" });
    provs.forEach((p) => {
      grpProv.appendChild(el("option", { value: String(p.id) }, `${p.nama} (Provinsi)`));
    });
    selectEl.appendChild(grpProv);
  }

  if (kabs.length) {
    const grpKab = el("optgroup", { label: "Kabupaten / Kota" });
    kabs.forEach((k) => {
      const suffix = k.induk_nama ? ` — ${k.induk_nama}` : "";
      grpKab.appendChild(el("option", { value: String(k.id) }, `${k.nama}${suffix}`));
    });
    selectEl.appendChild(grpKab);
  }
}

export function buildField({ name, label, required = false, control, hint = null, fullWidth = false }) {
  return el(
    "div",
    { class: `field ${fullWidth ? "form-full" : ""}` },
    el(
      "label",
      { class: "field-label", for: `field-${name}` },
      label,
      required ? el("span", { class: "req-star" }, "*") : null
    ),
    control,
    hint ? el("div", { class: "field-hint" }, hint) : null,
    el("div", { class: "field-error", dataset: { errorFor: name }, hidden: true })
  );
}
