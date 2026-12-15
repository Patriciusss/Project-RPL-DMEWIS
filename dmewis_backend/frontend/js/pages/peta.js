/**
 * Halaman Peta Digital Kejadian dengan Leaflet (FR-17..FR-20, TC-10, TC-25..TC-28, NFR-06).
 * Menggunakan Canvas renderer (preferCanvas: true) agar 1.000+ penanda tetap responsif,
 * serta membangun popup memakai DOM node (textContent) untuk mencegah XSS.
 */
import { api } from "../api.js";
import { populateSelect, populateWilayahSelect } from "../components/ui.js";
import { loadMaster } from "../state.js";
import { badgeTingkat, buildQuery, clearEl, el, formatWaktu, parseApiError } from "../utils.js";

export async function renderPeta(container) {
  // Muat ulang master agar perubahan warna tingkat kejadian langsung terlihat (TC-10)
  const master = await loadMaster(true);

  clearEl(container);

  const selJenis = el("select", { class: "select", id: "peta-jenis" });
  const selTingkat = el("select", { class: "select", id: "peta-tingkat" });
  const selWilayah = el("select", { class: "select", id: "peta-wilayah" });
  const inpMulai = el("input", { type: "date", class: "input", id: "peta-mulai" });
  const inpAkhir = el("input", { type: "date", class: "input", id: "peta-akhir" });

  populateSelect(selJenis, master.jenis, { emptyLabel: "Semua Jenis" });
  populateSelect(selTingkat, master.tingkat, { emptyLabel: "Semua Tingkat" });
  populateWilayahSelect(selWilayah, master.wilayah, { emptyLabel: "Semua Wilayah" });

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const btnApply = el("button", { type: "submit", class: "btn btn-primary" }, "Terapkan Filter");
  const btnReset = el("button", { type: "button", class: "btn btn-secondary" }, "Reset");

  const filterForm = el(
    "form",
    { class: "filter-bar" },
    el("div", { class: "field" }, el("label", { class: "field-label", for: "peta-jenis" }, "Jenis Bencana"), selJenis),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "peta-tingkat" }, "Tingkat"), selTingkat),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "peta-wilayah" }, "Wilayah"), selWilayah),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "peta-mulai" }, "Tanggal Mulai"), inpMulai),
    el("div", { class: "field" }, el("label", { class: "field-label", for: "peta-akhir" }, "Tanggal Akhir"), inpAkhir),
    el("div", { class: "toolbar-actions" }, btnApply, btnReset)
  );

  // Legenda warna sesuai tingkat kejadian
  const legendRow = el("div", { class: "legend-row" }, el("span", { class: "muted", style: { fontWeight: "700" } }, "Legenda Tingkat:"));
  master.tingkat.forEach((t) => {
    legendRow.appendChild(
      el(
        "span",
        { class: "legend-item" },
        el("span", { class: "color-dot", style: { backgroundColor: t.kode_warna } }),
        t.nama
      )
    );
  });

  const mapBox = el("div", { class: "map-canvas", id: "leaflet-peta" });
  const countEl = el("span", { class: "badge badge-info" }, "0 kejadian");
  const sideList = el("div", { class: "map-list" });

  const root = el(
    "div",
    { class: "stack" },
    el(
      "section",
      { class: "card" },
      el(
        "div",
        { class: "card-header" },
        el("div", {}, el("h2", { class: "card-title" }, "Filter Peta Kejadian Terverifikasi"), el("p", { class: "card-subtitle" }, "Klik penanda pada peta atau daftar di samping untuk melihat ringkasan & detail kejadian")),
        countEl
      ),
      errorBanner,
      filterForm,
      el("div", { style: { marginTop: "12px" } }, legendRow)
    ),
    el(
      "section",
      { class: "map-layout" },
      mapBox,
      el(
        "aside",
        { class: "card map-side" },
        el("h3", { class: "card-title" }, "Daftar Ringkasan"),
        sideList
      )
    )
  );

  container.appendChild(root);

  // Inisialisasi peta Leaflet setelah node terpasang di DOM
  let map = null;
  let markerLayer = null;

  if (window.L) {
    map = window.L.map(mapBox, { preferCanvas: true }).setView([-2.5, 118.0], 5);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);
    markerLayer = window.L.layerGroup().addTo(map);
  } else {
    mapBox.appendChild(el("div", { class: "empty-state" }, "Pustaka peta Leaflet gagal dimuat. Periksa koneksi internet Anda."));
  }

  const buildPopupNode = (props) =>
    el(
      "div",
      { class: "popup-box" },
      el("h4", { class: "popup-title" }, props.judul),
      el("div", {}, badgeTingkat(props.tingkat, props.warna)),
      el(
        "div",
        { class: "popup-meta" },
        el("span", {}, `Jenis: ${props.jenis}`),
        el("span", {}, `Wilayah: ${props.wilayah}`),
        el("span", {}, `Waktu: ${formatWaktu(props.waktu_kejadian)}`)
      ),
      el("a", { href: `#/kejadian/${props.id}`, class: "btn btn-sm btn-primary", style: { color: "#ffffff", marginTop: "4px" } }, "Lihat Detail")
    );

  const loadMarkers = async () => {
    errorBanner.hidden = true;
    const mulai = inpMulai.value;
    const akhir = inpAkhir.value;
    if (mulai && akhir && akhir < mulai) {
      errorBanner.textContent = "Tanggal akhir tidak boleh lebih awal dari tanggal mulai.";
      errorBanner.hidden = false;
      return;
    }

    const qs = buildQuery({
      jenis: selJenis.value,
      tingkat: selTingkat.value,
      wilayah: selWilayah.value,
      tanggal_mulai: mulai,
      tanggal_akhir: akhir,
    });

    btnApply.disabled = true;
    try {
      const geojson = await api.get(`/peta/${qs}`);
      const features = geojson?.features || [];
      countEl.textContent = `${features.length} kejadian`;

      if (markerLayer) markerLayer.clearLayers();
      clearEl(sideList);

      if (features.length === 0) {
        sideList.appendChild(el("div", { class: "empty-state" }, "Tidak ada kejadian terverifikasi yang sesuai filter."));
        return;
      }

      const latLngs = [];
      const maxSidebar = 80;

      features.forEach((feat, idx) => {
        const coords = feat?.geometry?.coordinates || [];
        const lon = Number(coords[0]);
        const lat = Number(coords[1]);
        const p = feat.properties || {};
        if (Number.isNaN(lat) || Number.isNaN(lon)) return;

        latLngs.push([lat, lon]);
        let marker = null;
        if (map && markerLayer && window.L) {
          const fill = p.warna && /^#[0-9A-Fa-f]{6}$/.test(p.warna) ? p.warna : "#1D4ED8";
          marker = window.L.circleMarker([lat, lon], {
            radius: 8,
            color: "#0F172A",
            weight: 1.5,
            fillColor: fill,
            fillOpacity: 0.9,
          });
          marker.bindPopup(buildPopupNode(p));
          marker.addTo(markerLayer);
        }

        if (idx < maxSidebar) {
          sideList.appendChild(
            el(
              "button",
              {
                type: "button",
                class: "map-item",
                onClick: () => {
                  if (map && marker) {
                    map.setView([lat, lon], Math.max(map.getZoom(), 9), { animate: true });
                    marker.openPopup();
                  }
                },
              },
              el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", marginBottom: "4px" } },
                badgeTingkat(p.tingkat, p.warna),
                el("span", { class: "muted", style: { fontSize: "11px" } }, p.jenis)
              ),
              el("div", { style: { fontWeight: "700", fontSize: "13px", marginBottom: "2px" } }, p.judul),
              el("div", { class: "muted", style: { fontSize: "11.5px" } }, `${p.wilayah} · ${formatWaktu(p.waktu_kejadian)}`)
            )
          );
        }
      });

      if (features.length > maxSidebar) {
        sideList.appendChild(
          el("p", { class: "muted", style: { textAlign: "center" } }, `Menampilkan ${maxSidebar} terbaru di daftar samping dari ${features.length} penanda di peta.`)
        );
      }

      if (map && latLngs.length > 0 && window.L) {
        const bounds = window.L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
      }
    } catch (err) {
      const parsed = parseApiError(err, "Gagal memuat data peta.");
      errorBanner.textContent = parsed.summary;
      errorBanner.hidden = false;
    } finally {
      btnApply.disabled = false;
    }
  };

  filterForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loadMarkers();
  });

  btnReset.addEventListener("click", () => {
    selJenis.value = "";
    selTingkat.value = "";
    selWilayah.value = "";
    inpMulai.value = "";
    inpAkhir.value = "";
    loadMarkers();
  });

  await loadMarkers();

  return () => {
    if (map) {
      map.remove();
      map = null;
    }
  };
}
