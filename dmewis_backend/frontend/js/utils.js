/**
 * Utilitas DOM aman (anti-XSS), format tanggal/waktu WIB, paginasi, toast, dan modal.
 * Seluruh teks dari API wajib dirender menggunakan textContent (el / setText), bukan innerHTML.
 */

export function clearEl(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
  return node;
}

/**
 * Buat elemen DOM secara aman tanpa innerHTML.
 * @param {string} tag
 * @param {object} [attrs]
 * @param {...(Node|string|number|null|undefined|false)} children
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class" || k === "className") {
        node.className = v;
      } else if (k === "style" && typeof v === "object") {
        Object.assign(node.style, v);
      } else if (k === "dataset" && typeof v === "object") {
        Object.assign(node.dataset, v);
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (k === "checked" || k === "disabled" || k === "selected" || k === "required" || k === "hidden" || k === "multiple") {
        node[k] = Boolean(v);
      } else if (k === "value") {
        node.value = String(v);
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  const appendChild = (item) => {
    if (item === null || item === undefined || item === false) return;
    if (Array.isArray(item)) {
      item.forEach(appendChild);
    } else if (item instanceof Node) {
      node.appendChild(item);
    } else {
      node.appendChild(document.createTextNode(String(item)));
    }
  };
  children.forEach(appendChild);
  return node;
}

const fmtTanggalWaktu = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const fmtTanggal = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export function formatWaktu(isoString) {
  if (!isoString) return "-";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  return `${fmtTanggalWaktu.format(d)} WIB`;
}

export function formatTanggal(isoOrDate) {
  if (!isoOrDate) return "-";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(isoOrDate))
    ? new Date(`${isoOrDate}T00:00:00+07:00`)
    : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return fmtTanggal.format(d);
}

/**
 * Konversi ISO timestamp ke nilai <input type="datetime-local"> zona Asia/Jakarta (UTC+7).
 */
export function toDatetimeLocalWIB(isoString) {
  const d = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  const wibMs = d.getTime() + 7 * 60 * 60 * 1000;
  const wib = new Date(wibMs);
  const pad = (n) => String(n).padStart(2, "0");
  return `${wib.getUTCFullYear()}-${pad(wib.getUTCMonth() + 1)}-${pad(wib.getUTCDate())}T${pad(wib.getUTCHours())}:${pad(wib.getUTCMinutes())}`;
}

/**
 * Konversi nilai datetime-local ke string ISO dengan offset +07:00.
 */
export function fromDatetimeLocalWIB(val) {
  if (!val) return "";
  return val.length === 16 ? `${val}:00+07:00` : `${val}+07:00`;
}

export function todayDateWIB() {
  return toDatetimeLocalWIB(new Date().toISOString()).slice(0, 10);
}

export function daysAgoDateWIB(days) {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return toDatetimeLocalWIB(d.toISOString()).slice(0, 10);
}

export function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && String(v).trim() !== "") {
      sp.set(k, String(v).trim());
    }
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/**
 * Tentukan warna teks (#0F172A atau #FFFFFF) yang kontras di atas warna latar hex.
 */
export function contrastColor(hex) {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return "#FFFFFF";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#0F172A" : "#FFFFFF";
}

export function badgeTingkat(nama, warna) {
  const bg = warna && /^#[0-9A-Fa-f]{6}$/.test(warna) ? warna : "#64748B";
  return el(
    "span",
    {
      class: "badge badge-tingkat",
      style: { backgroundColor: bg, color: contrastColor(bg) },
    },
    nama || "-"
  );
}

export function badgeStatusVerifikasi(status) {
  const terverifikasi = status === "terverifikasi";
  return el(
    "span",
    { class: `badge ${terverifikasi ? "badge-success" : "badge-warning"}` },
    terverifikasi ? "Terverifikasi" : "Belum Diverifikasi"
  );
}

const LABEL_PERINGATAN = {
  draf: ["Draf", "badge-neutral"],
  diterbitkan: ["Diterbitkan", "badge-danger"],
  dicabut: ["Dicabut", "badge-warning"],
  berakhir: ["Berakhir", "badge-muted"],
};

export function badgeStatusPeringatan(status) {
  const [label, cls] = LABEL_PERINGATAN[status] || [status || "-", "badge-neutral"];
  return el("span", { class: `badge ${cls}` }, label);
}

const LABEL_AKSI = {
  tambah: ["Tambah", "badge-info"],
  ubah: ["Ubah", "badge-warning"],
  hapus: ["Hapus", "badge-danger"],
  verifikasi: ["Verifikasi", "badge-success"],
  terbit: ["Terbit", "badge-danger"],
  cabut: ["Cabut", "badge-neutral"],
  impor: ["Impor", "badge-info"],
};

export function badgeAksiLog(aksi) {
  const [label, cls] = LABEL_AKSI[aksi] || [aksi || "-", "badge-neutral"];
  return el("span", { class: `badge ${cls}` }, label);
}

/**
 * Ekstrak pesan galat terstruktur (NFR-10) dari respons API DRF.
 */
export function parseApiError(err, fallback = "Terjadi kesalahan saat memproses permintaan.") {
  const fields = {};
  const messages = [];
  const data = err && err.data;

  if (typeof data === "string" && data.trim()) {
    messages.push(data.trim());
  } else if (data && typeof data === "object") {
    if (data.detail) {
      messages.push(Array.isArray(data.detail) ? data.detail.join(" ") : String(data.detail));
    }
    if (Array.isArray(data.non_field_errors)) {
      messages.push(data.non_field_errors.join(" "));
    }
    for (const [k, v] of Object.entries(data)) {
      if (k === "detail" || k === "non_field_errors") continue;
      const msg = Array.isArray(v) ? v.join(" ") : String(v);
      fields[k] = msg;
      messages.push(`${labelField(k)}: ${msg}`);
    }
  }

  if (messages.length === 0 && err && err.message) {
    messages.push(err.message);
  }
  return {
    summary: messages.length ? messages.join(" ") : fallback,
    fields,
  };
}

const FIELD_LABELS = {
  nama_pengguna: "Nama pengguna",
  kata_sandi: "Kata sandi",
  nama_lengkap: "Nama lengkap",
  peran: "Peran",
  status_aktif: "Status aktif",
  nama: "Nama",
  deskripsi: "Deskripsi",
  urutan: "Urutan",
  kode_warna: "Kode warna",
  jenis_wilayah: "Jenis wilayah",
  induk_wilayah: "Provinsi induk",
  jenis: "Jenis bencana",
  tingkat: "Tingkat kejadian",
  wilayah: "Wilayah",
  judul: "Judul",
  waktu_kejadian: "Waktu kejadian",
  lintang: "Lintang",
  bujur: "Bujur",
  sumber: "Sumber informasi",
  isi: "Isi peringatan",
  kejadian: "Kejadian terkait",
  berlaku_mulai: "Berlaku mulai",
  berlaku_sampai: "Berlaku sampai",
  tanggal_mulai: "Tanggal mulai",
  tanggal_akhir: "Tanggal akhir",
  berkas: "Berkas CSV",
};

export function labelField(key) {
  return FIELD_LABELS[key] || key.replace(/_/g, " ");
}

/**
 * Tampilkan pesan error ke form secara per-field + banner ringkasan.
 */
export function showFormErrors(formEl, bannerEl, parsed) {
  formEl.querySelectorAll(".field-error").forEach((n) => {
    n.textContent = "";
    n.hidden = true;
  });
  formEl.querySelectorAll(".is-invalid").forEach((n) => n.classList.remove("is-invalid"));

  if (parsed.fields) {
    for (const [key, msg] of Object.entries(parsed.fields)) {
      const input = formEl.querySelector(`[name="${key}"]`);
      const errBox = formEl.querySelector(`[data-error-for="${key}"]`);
      if (input) input.classList.add("is-invalid");
      if (errBox) {
        errBox.textContent = msg;
        errBox.hidden = false;
      }
    }
  }

  if (bannerEl) {
    clearEl(bannerEl);
    bannerEl.hidden = false;
    bannerEl.appendChild(el("strong", {}, "Periksa kembali isian berikut: "));
    bannerEl.appendChild(el("span", {}, parsed.summary));
  }
}

export function clearFormErrors(formEl, bannerEl) {
  if (formEl) {
    formEl.querySelectorAll(".field-error").forEach((n) => {
      n.textContent = "";
      n.hidden = true;
    });
    formEl.querySelectorAll(".is-invalid").forEach((n) => n.classList.remove("is-invalid"));
  }
  if (bannerEl) {
    clearEl(bannerEl);
    bannerEl.hidden = true;
  }
}

/**
 * Toast notifikasi sementara.
 */
export function showToast(message, type = "info", durationMs = 4200) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = el(
    "div",
    { class: `toast toast-${type}` },
    el("div", { class: "toast-msg" }, message),
    el(
      "button",
      {
        type: "button",
        class: "toast-close",
        "aria-label": "Tutup notifikasi",
        onClick: () => toast.remove(),
      },
      "✕"
    )
  );
  container.appendChild(toast);
  if (durationMs > 0) {
    setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, durationMs);
  }
}

/**
 * Modal global (konfirmasi atau form kustom).
 */
export function closeModal() {
  const root = document.getElementById("modal-root");
  if (!root) return;
  root.hidden = true;
  clearEl(document.getElementById("modal-body"));
  clearEl(document.getElementById("modal-footer"));
}

export function openModal({ title, bodyNode, footerNodes = [] }) {
  const root = document.getElementById("modal-root");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");
  const footerEl = document.getElementById("modal-footer");
  const closeBtn = document.getElementById("modal-close-btn");

  titleEl.textContent = title || "Dialog";
  clearEl(bodyEl);
  clearEl(footerEl);
  if (bodyNode) bodyEl.appendChild(bodyNode);
  footerNodes.forEach((n) => footerEl.appendChild(n));

  closeBtn.onclick = closeModal;
  root.onclick = (e) => {
    if (e.target === root) closeModal();
  };
  root.hidden = false;
}

export function confirmDialog({
  title = "Konfirmasi",
  message,
  confirmText = "Ya, Lanjutkan",
  confirmClass = "btn-primary",
  cancelText = "Batal",
}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(val);
    };

    const body = el("p", { class: "confirm-text" }, message);
    const btnCancel = el(
      "button",
      { type: "button", class: "btn btn-secondary", onClick: () => finish(false) },
      cancelText
    );
    const btnOk = el(
      "button",
      { type: "button", class: `btn ${confirmClass}`, onClick: () => finish(true) },
      confirmText
    );

    openModal({
      title,
      bodyNode: body,
      footerNodes: [btnCancel, btnOk],
    });

    const closeBtn = document.getElementById("modal-close-btn");
    const root = document.getElementById("modal-root");
    closeBtn.onclick = () => finish(false);
    root.onclick = (e) => {
      if (e.target === root) finish(false);
    };
  });
}

/**
 * Komponen paginasi standar DRF (?page=&ukuran=20).
 */
export function renderPagination({ count = 0, page = 1, pageSize = 20, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (count === 0) return el("div", { class: "pagination-bar" }, el("span", { class: "muted" }, "0 data"));

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(count, page * pageSize);

  const controls = el("div", { class: "pagination-controls" });
  controls.appendChild(
    el(
      "button",
      {
        type: "button",
        class: "btn btn-sm btn-secondary",
        disabled: page <= 1,
        onClick: () => onPageChange(page - 1),
      },
      "‹ Sebelumnya"
    )
  );

  const maxBtns = 5;
  let from = Math.max(1, page - 2);
  let to = Math.min(totalPages, from + maxBtns - 1);
  from = Math.max(1, to - maxBtns + 1);

  for (let p = from; p <= to; p += 1) {
    controls.appendChild(
      el(
        "button",
        {
          type: "button",
          class: `btn btn-sm ${p === page ? "btn-primary" : "btn-secondary"}`,
          onClick: () => onPageChange(p),
        },
        String(p)
      )
    );
  }

  controls.appendChild(
    el(
      "button",
      {
        type: "button",
        class: "btn btn-sm btn-secondary",
        disabled: page >= totalPages,
        onClick: () => onPageChange(page + 1),
      },
      "Berikutnya ›"
    )
  );

  return el(
    "div",
    { class: "pagination-bar" },
    el("span", { class: "muted" }, `Menampilkan ${start}–${end} dari ${count} data (Hal. ${page}/${totalPages})`),
    controls
  );
}

export function debounce(fn, delayMs = 300) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}
