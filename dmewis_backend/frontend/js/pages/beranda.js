/**
 * Halaman Beranda Publik: peringatan dini aktif (FR-30), ringkasan situasi, dan kejadian terbaru.
 */
import { api } from "../api.js";
import { renderActiveWarningsSection } from "../components/ui.js";
import { state, refreshActiveWarnings } from "../state.js";
import { badgeTingkat, clearEl, el, formatWaktu } from "../utils.js";

export async function renderBeranda(container) {
  const [dash, latest, warnings] = await Promise.all([
    api.get("/dashboard/"),
    api.get("/riwayat/?ukuran=5"),
    refreshActiveWarnings(),
  ]);

  clearEl(container);
  const root = el("div", { class: "stack" });

  // Banner peringatan aktif simulasi (FR-30, TC-41)
  root.appendChild(
    renderActiveWarningsSection(warnings, {
      emptyMessage: "Tidak ada peringatan dini bencana aktif saat ini.",
    })
  );

  // Hero ringkasan & navigasi cepat
  const topJenis = (dash.per_jenis || []).slice().sort((a, b) => b.jumlah - a.jumlah)[0];
  const topWilayah = (dash.per_wilayah || [])[0];

  root.appendChild(
    el(
      "section",
      { class: "card" },
      el(
        "div",
        { class: "page-toolbar" },
        el(
          "div",
          {},
          el("h2", { class: "card-title", style: { fontSize: "19px" } }, "Pemantauan Kebencanaan Nasional (DMEWIS)"),
          el(
            "p",
            { class: "card-subtitle" },
            "Data kejadian terverifikasi dan informasi peringatan dini bencana berbasis data simulasi & terbuka."
          )
        ),
        el(
          "div",
          { class: "toolbar-actions" },
          el("a", { href: "#/peta", class: "btn btn-primary" }, "Buka Peta Digital"),
          el("a", { href: "#/dashboard", class: "btn btn-secondary" }, "Lihat Dashboard Statistik"),
          el("a", { href: "#/riwayat", class: "btn btn-secondary" }, "Riwayat Kejadian")
        )
      )
    )
  );

  // Kartu ringkasan KPI
  root.appendChild(
    el(
      "section",
      { class: "grid-4" },
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Total Kejadian Terverifikasi"),
        el("div", { class: "kpi-value" }, String(dash.total_kejadian ?? 0)),
        el("div", { class: "kpi-hint" }, "Seluruh kejadian berstatus Terverifikasi")
      ),
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Peringatan Dini Aktif"),
        el("div", { class: "kpi-value", style: { color: dash.peringatan_aktif > 0 ? "var(--danger)" : "var(--success)" } }, String(dash.peringatan_aktif ?? 0)),
        el("div", { class: "kpi-hint" }, "Berstatus Diterbitkan & masih berlaku")
      ),
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Jenis Bencana Terbanyak"),
        el("div", { class: "kpi-value", style: { fontSize: "20px" } }, topJenis && topJenis.jumlah > 0 ? topJenis.nama : "-"),
        el("div", { class: "kpi-hint" }, topJenis ? `${topJenis.jumlah} kejadian tercatat` : "Belum ada data")
      ),
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Wilayah Terdampak Terbanyak"),
        el("div", { class: "kpi-value", style: { fontSize: "20px" } }, topWilayah ? topWilayah.nama : "-"),
        el("div", { class: "kpi-hint" }, topWilayah ? `${topWilayah.jumlah} kejadian (${topWilayah.provinsi})` : "Belum ada data")
      )
    )
  );

  // Distribusi per tingkat
  const strip = el("div", { class: "tingkat-strip" });
  (dash.per_tingkat || []).forEach((t) => {
    strip.appendChild(
      el(
        "div",
        { class: "tingkat-pill" },
        el("span", { class: "color-dot", style: { backgroundColor: t.warna } }),
        el("span", {}, `${t.nama}: ${t.jumlah}`)
      )
    );
  });
  root.appendChild(
    el(
      "section",
      { class: "card" },
      el("div", { class: "card-header" }, el("h3", { class: "card-title" }, "Ringkasan Berdasarkan Tingkat Kejadian")),
      strip
    )
  );

  // Kejadian terverifikasi terbaru
  const rows = latest?.results || [];
  const tableBody = el("tbody");
  if (rows.length === 0) {
    tableBody.appendChild(
      el("tr", {}, el("td", { colspan: "5", class: "muted" }, "Belum ada kejadian terverifikasi."))
    );
  } else {
    rows.forEach((k) => {
      tableBody.appendChild(
        el(
          "tr",
          {},
          el("td", {}, el("a", { href: `#/kejadian/${k.id}`, style: { fontWeight: "600" } }, k.judul)),
          el("td", {}, k.jenis_nama),
          el("td", {}, badgeTingkat(k.tingkat_nama, k.tingkat_warna)),
          el("td", {}, `${k.wilayah_nama}${k.provinsi_nama && k.provinsi_nama !== k.wilayah_nama ? `, ${k.provinsi_nama}` : ""}`),
          el("td", {}, formatWaktu(k.waktu_kejadian))
        )
      );
    });
  }

  root.appendChild(
    el(
      "section",
      { class: "card" },
      el(
        "div",
        { class: "card-header" },
        el("div", {}, el("h3", { class: "card-title" }, "Kejadian Terverifikasi Terbaru"), el("p", { class: "card-subtitle" }, "5 kejadian terbaru yang telah diverifikasi petugas/administrator")),
        el("a", { href: "#/riwayat", class: "btn btn-sm btn-secondary" }, "Lihat Semua Riwayat")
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
              el("th", {}, "Judul Kejadian"),
              el("th", {}, "Jenis"),
              el("th", {}, "Tingkat"),
              el("th", {}, "Wilayah"),
              el("th", {}, "Waktu Kejadian")
            )
          ),
          tableBody
        )
      )
    )
  );

  // Ajak login untuk petugas/admin jika belum masuk
  if (!state.user) {
    root.appendChild(
      el(
        "section",
        { class: "card", style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" } },
        el("div", {}, el("strong", {}, "Anda Petugas atau Administrator? "), el("span", { class: "muted" }, "Masuk untuk mencatat kejadian, memverifikasi data, mengelola peringatan, dan mengunduh laporan.")),
        el("a", { href: "#/login", class: "btn btn-primary btn-sm" }, "Masuk ke Sistem")
      )
    );
  }

  container.appendChild(root);
}
