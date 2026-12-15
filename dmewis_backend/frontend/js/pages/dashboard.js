/**
 * Halaman Dashboard Statistik dan Grafik dengan Chart.js (FR-21..FR-25, FR-30, TC-29..TC-33).
 */
import { api } from "../api.js";
import {
  populateSelect,
  populateWilayahSelect,
  renderActiveWarningsSection,
} from "../components/ui.js";
import { loadMaster, refreshActiveWarnings } from "../state.js";
import { buildQuery, clearEl, el, parseApiError } from "../utils.js";

export async function renderDashboard(container) {
  const master = await loadMaster();
  const warnings = await refreshActiveWarnings();

  clearEl(container);

  let charts = [];
  let lastData = null;
  let wilayahMode = "kabupaten"; // "kabupaten" | "provinsi"
  let trenMode = "bulanan"; // "bulanan" | "tahunan"

  const destroyCharts = () => {
    charts.forEach((c) => {
      try {
        c.destroy();
      } catch {
        // abaikan
      }
    });
    charts = [];
  };

  // Filter controls
  const inpMulai = el("input", { type: "date", class: "input", id: "dash-mulai" });
  const inpAkhir = el("input", { type: "date", class: "input", id: "dash-akhir" });
  const selJenis = el("select", { class: "select", id: "dash-jenis" });
  const selTingkat = el("select", { class: "select", id: "dash-tingkat" });
  const selWilayah = el("select", { class: "select", id: "dash-wilayah" });

  populateSelect(selJenis, master.jenis, { emptyLabel: "Semua Jenis" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "Semua Tingkat" });
  populateWilayahSelect(selWilayah, master.wilayah, { emptyLabel: "Semua Wilayah" });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnApply = el("button", { type: "submit", class: "btn btn-primary" }, "Terapkan Filter");
  const btnReset = el("button", { type: "button", class: "btn btn-secondary" }, "Reset");

  const filterForm = el(
    "form",
    { class: "filter-bar" },
    el("div", { class: "field" }, el("label", { class: "field-label", for: "dash-mulai" }, "Tanggal Mulai"), inpMulai),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "dash-akhir" }, "Tanggal Akhir"), inpAkhir),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "dash-jenis" }, "Jenis Bencana"), selJenis),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "dash-tingkat" }, "Tingkat"), selTingkat),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "dash-wilayah" }, "Wilayah"), selWilayah),
    el("div", { class: "toolbar-actions" }, btnApply, btnReset)
  );

  // Containers
  const warningSlot = el("div");
  const warnNode = renderActiveWarningsSection(warnings);
  if (warnNode) warningSlot.appendChild(warnNode);

  const kpiSlot = el("section", { class: "grid-4" });
  const tingkatStrip = el("div", { class: "tingkat-strip" });

  const canvasJenis = el("canvas");
  const canvasTingkat = el("canvas");
  const canvasWilayah = el("canvas");
  const canvasTren = el("canvas");

  const btnKab = el("button", { type: "button", class: "segmented-btn active" }, "Kabupaten/Kota");
  const btnProv = el("button", { type: "button", class: "segmented-btn" }, "Provinsi");
  const btnBulan = el("button", { type: "button", class: "segmented-btn active" }, "Bulanan");
  const btnTahun = el("button", { type: "button", class: "segmented-btn" }, "Tahunan");

  const renderCharts = (data) => {
    destroyCharts();
    const ChartLib = window.Chart;
    if (!ChartLib) return;

    // 1. Grafik Per Jenis (FR-22)
    const jenisLabels = (data.per_jenis || []).map((x) => x.nama);
    const jenisVals = (data.per_jenis || []).map((x) => x.jumlah);
    charts.push(
      new ChartLib(canvasJenis, {
        type: "bar",
        data: {
          labels: jenisLabels,
          datasets: [
            {
              label: "Jumlah Kejadian",
              data: jenisVals,
              backgroundColor: "#2563EB",
              borderRadius: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        },
      })
    );

    // 2. Grafik Per Tingkat (FR-21)
    const tingkatLabels = (data.per_tingkat || []).map((x) => x.nama);
    const tingkatVals = (data.per_tingkat || []).map((x) => x.jumlah);
    const tingkatColors = (data.per_tingkat || []).map((x) => x.warna || "#64748B");
    charts.push(
      new ChartLib(canvasTingkat, {
        type: "doughnut",
        data: {
          labels: tingkatLabels,
          datasets: [
            {
              data: tingkatVals,
              backgroundColor: tingkatColors,
              borderWidth: 2,
              borderColor: "#FFFFFF",
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: "bottom" },
          },
        },
      })
    );

    // 3. Grafik Per Wilayah (FR-23)
    const wilSrc =
      wilayahMode === "provinsi"
        ? (data.per_provinsi || []).map((w) => ({ label: w.provinsi, jumlah: w.jumlah }))
        : (data.per_wilayah || []).slice(0, 12).map((w) => ({ label: w.nama, jumlah: w.jumlah }));

    charts.push(
      new ChartLib(canvasWilayah, {
        type: "bar",
        data: {
          labels: wilSrc.map((x) => x.label),
          datasets: [
            {
              label: "Jumlah Kejadian",
              data: wilSrc.map((x) => x.jumlah),
              backgroundColor: "#0EA5E9",
              borderRadius: 6,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
        },
      })
    );

    // 4. Grafik Tren Bulanan / Tahunan (FR-24)
    const trenSrc = trenMode === "tahunan" ? data.tren_tahunan || [] : data.tren_bulanan || [];
    charts.push(
      new ChartLib(canvasTren, {
        type: "line",
        data: {
          labels: trenSrc.map((x) => x.periode),
          datasets: [
            {
              label: trenMode === "tahunan" ? "Kejadian per Tahun" : "Kejadian per Bulan",
              data: trenSrc.map((x) => x.jumlah),
              borderColor: "#1D4ED8",
              backgroundColor: "rgba(29, 78, 216, 0.12)",
              fill: true,
              tension: 0.28,
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        },
      })
    );
  };

  const renderData = (data) => {
    lastData = data;
    clearEl(kpiSlot);
    clearEl(tingkatStrip);

    const perTingkat = data.per_tingkat || [];
    const kritisCount = perTingkat.find((t) => t.nama.toLowerCase() === "kritis")?.jumlah ?? 0;
    const tinggiCount = perTingkat.find((t) => t.nama.toLowerCase() === "tinggi")?.jumlah ?? 0;

    kpiSlot.append(
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Total Kejadian (Terverifikasi)"),
        el("div", { class: "kpi-value" }, String(data.total_kejadian ?? 0)),
        el("div", { class: "kpi-hint" }, "Sesuai filter periode & parameter")
      ),
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Peringatan Aktif"),
        el("div", { class: "kpi-value", style: { color: data.peringatan_aktif > 0 ? "var(--danger)" : "var(--success)" } }, String(data.peringatan_aktif ?? 0)),
        el("div", { class: "kpi-hint" }, "Sedang diterbitkan & berlaku")
      ),
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Kejadian Tingkat Tinggi & Kritis"),
        el("div", { class: "kpi-value" }, String(tinggiCount + kritisCount)),
        el("div", { class: "kpi-hint" }, `Tinggi: ${tinggiCount} · Kritis: ${kritisCount}`)
      ),
      el(
        "div",
        { class: "kpi-card" },
        el("div", { class: "kpi-label" }, "Provinsi Terdampak"),
        el("div", { class: "kpi-value" }, String((data.per_provinsi || []).length)),
        el("div", { class: "kpi-hint" }, `${(data.per_wilayah || []).length} kabupaten/kota`)
      )
    );

    perTingkat.forEach((t) => {
      tingkatStrip.appendChild(
        el(
          "div",
          { class: "tingkat-pill" },
          el("span", { class: "color-dot", style: { backgroundColor: t.warna } }),
          el("span", {}, `${t.nama}: ${t.jumlah}`)
        )
      );
    });

    renderCharts(data);
  };

  const fetchDashboard = async () => {
    errorBanner.hidden = true;
    const mulai = inpMulai.value;
    const akhir = inpAkhir.value;
    if (mulai && akhir && akhir < mulai) {
      errorBanner.textContent = "Tanggal akhir tidak boleh lebih awal dari tanggal mulai.";
      errorBanner.hidden = false;
      return;
    }

    const qs = buildQuery({
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
      jenis: selJenis.value,
      tingkat: selTingkat.value,
      wilayah: selWilayah.value,
    });
    btnApply.disabled = true;
    try {
      const data = await api.get(`/dashboard/${qs}`);
      renderData(data);
    } catch (err) {
      const parsed = parseApiError(err, "Gagal memuat data dashboard.");
      errorBanner.textContent = parsed.summary;
      errorBanner.hidden = false;
    } finally {
      btnApply.disabled = false;
    }
  };

  filterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    fetchDashboard();
  });

  btnReset.addEventListener("click", () => {
    inpMulai.value = "";
    inpAkhir.value = "";
    selJenis.value = "";
    selTingkat.value = "";
    selWilayah.value = "";
    fetchDashboard();
  });

  btnKab.addEventListener("click", () => {
    wilayahMode = "kabupaten";
    btnKab.classList.add("active");
    btnProv.classList.remove("active");
    if (lastData) renderCharts(lastData);
  });

  btnProv.addEventListener("click", () => {
    wilayahMode = "provinsi";
    btnProv.classList.add("active");
    btnKab.classList.remove("active");
    if (lastData) renderCharts(lastData);
  });

  btnBulan.addEventListener("click", () => {
    trenMode = "bulanan";
    btnBulan.classList.add("active");
    btnTahun.classList.remove("active");
    if (lastData) renderCharts(lastData);
  });

  btnTahun.addEventListener("click", () => {
    trenMode = "tahunan";
    btnTahun.classList.add("active");
    btnBulan.classList.remove("active");
    if (lastData) renderCharts(lastData);
  });

  const root = el(
    "div",
    { class: "stack" },
    warningSlot,
    el(
      "section",
      { class: "card" },
      el("div", { class: "card-header" }, el("div", {}, el("h2", { class: "card-title" }, "Filter Periode & Data Dashboard"), el("p", { class: "card-subtitle" }, "Hanya menghitung kejadian yang berstatus Terverifikasi"))),
      errorBanner,
      filterForm
    ),
    kpiSlot,
    el(
      "section",
      { class: "card" },
      el("div", { class: "card-header" }, el("h3", { class: "card-title" }, "Jumlah Kejadian per Tingkat")),
      tingkatStrip
    ),
    el(
      "section",
      { class: "grid-2" },
      el(
        "div",
        { class: "card" },
        el("div", { class: "card-header" }, el("h3", { class: "card-title" }, "Kejadian per Jenis Bencana")),
        el("div", { class: "chart-wrap" }, canvasJenis)
      ),
      el(
        "div",
        { class: "card" },
        el("div", { class: "card-header" }, el("h3", { class: "card-title" }, "Proporsi Tingkat Kejadian")),
        el("div", { class: "chart-wrap" }, canvasTingkat)
      ),
      el(
        "div",
        { class: "card" },
        el(
          "div",
          { class: "card-header" },
          el("h3", { class: "card-title" }, "Kejadian per Wilayah"),
          el("div", { class: "segmented" }, btnKab, btnProv)
        ),
        el("div", { class: "chart-wrap" }, canvasWilayah)
      ),
      el(
        "div",
        { class: "card" },
        el(
          "div",
          { class: "card-header" },
          el("h3", { class: "card-title" }, "Tren Jumlah Kejadian"),
          el("div", { class: "segmented" }, btnBulan, btnTahun)
        ),
        el("div", { class: "chart-wrap" }, canvasTren)
      )
    )
  );

  container.appendChild(root);
  await fetchDashboard();

  return destroyCharts;
}
