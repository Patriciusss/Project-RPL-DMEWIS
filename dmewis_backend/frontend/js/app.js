/**
 * Titik masuk aplikasi frontend DMEWIS: registrasi rute, navigasi per peran,
 * manajemen sesi & CSRF, serta kontrol bilah sisi responsif.
 */
import { ensureCsrfToken, setUnauthorizedHandler } from "./api.js";
import { renderBeranda } from "./pages/beranda.js";
import { renderDashboard } from "./pages/dashboard.js";
import {
  renderKejadianDetail,
  renderKejadianForm,
  renderKejadianList,
} from "./pages/kejadian.js";
import { renderLaporan } from "./pages/laporan.js";
import { renderLogAktivitas } from "./pages/log.js";
import { renderLogin } from "./pages/login.js";
import { renderMaster } from "./pages/master.js";
import { renderPengguna } from "./pages/pengguna.js";
import { renderPeringatanForm, renderPeringatanList } from "./pages/peringatan.js";
import { renderPeta } from "./pages/peta.js";
import { renderRiwayat } from "./pages/riwayat.js";
import {
  getCurrentPath,
  navigate,
  registerRoute,
  startRouter,
  updateActiveNav,
} from "./router.js";
import {
  isAdmin,
  isPetugasOrAdmin,
  loadSession,
  logout,
  refreshActiveWarnings,
  setUser,
  state,
  subscribe,
} from "./state.js";
import { clearEl, el, showToast } from "./utils.js";

// SVG ikon sederhana untuk sidebar
const ICONS = {
  home: "M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10z",
  chart: "M4 19V5m0 14h16M8 15v-4m4 4V7m4 8v-6",
  map: "M9 4l6 2 6-2v14l-6 2-6-2-6 2V6l6-2zm0 0v14m6-12v14",
  clock: "M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  alert: "M12 9v4m0 4h.01M10.3 3.9L1.8 18.5A2 2 0 0 0 3.5 21h17a2 2 0 0 0 1.7-2.5L13.7 3.9a2 2 0 0 0-3.4 0z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm0 0v6h6M8 13h8m-8 4h5",
  users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.87m-4-12a4 4 0 0 1 0 7.75",
  layers: "M12 2L2 7l10 5 10-5-10-5zm0 10L2 17l10 5 10-5m-10-5l10 5",
  log: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2",
};

function makeIcon(pathD) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", pathD);
  svg.appendChild(p);
  return el("span", { class: "nav-icon", "aria-hidden": "true" }, svg);
}

function closeSidebar() {
  document.getElementById("sidebar")?.classList.remove("open");
  const bd = document.getElementById("sidebar-backdrop");
  if (bd) bd.hidden = true;
}

function openSidebar() {
  document.getElementById("sidebar")?.classList.add("open");
  const bd = document.getElementById("sidebar-backdrop");
  if (bd) bd.hidden = false;
}

function renderSidebarNav() {
  const nav = document.getElementById("sidebar-nav");
  if (!nav) return;
  clearEl(nav);

  const addSection = (label, items) => {
    if (items.length === 0) return;
    nav.appendChild(el("div", { class: "nav-section-label" }, label));
    items.forEach((item) => {
      const link = el(
        "a",
        {
          href: `#${item.path}`,
          class: "nav-link",
          dataset: { navMatch: item.match || item.path },
          onClick: () => closeSidebar(),
        },
        makeIcon(ICONS[item.icon] || ICONS.list),
        el("span", {}, item.label)
      );
      nav.appendChild(link);
    });
  };

  addSection("Pemantauan Publik", [
    { path: "/", label: "Beranda", icon: "home", match: "/" },
    { path: "/dashboard", label: "Dashboard & Grafik", icon: "chart" },
    { path: "/peta", label: "Peta Digital", icon: "map" },
    { path: "/riwayat", label: "Riwayat Kejadian", icon: "clock" },
  ]);

  const opsItems = [
    { path: "/kejadian", label: isPetugasOrAdmin() ? "Kelola Kejadian" : "Daftar Kejadian", icon: "list" },
    { path: "/peringatan", label: isPetugasOrAdmin() ? "Kelola Peringatan" : "Peringatan Aktif", icon: "alert" },
  ];
  if (isPetugasOrAdmin()) {
    opsItems.push({ path: "/laporan", label: "Laporan Wilayah", icon: "file" });
  }
  addSection(isPetugasOrAdmin() ? "Operasional Petugas" : "Informasi", opsItems);

  if (isAdmin()) {
    addSection("Administrasi Sistem", [
      { path: "/pengguna", label: "Pengguna", icon: "users" },
      { path: "/master", label: "Data Master", icon: "layers" },
      { path: "/log", label: "Log Aktivitas", icon: "log" },
    ]);
  }

  updateActiveNav(getCurrentPath());
}

function renderTopbarControls() {
  const userBox = document.getElementById("topbar-user");
  const alertPill = document.getElementById("topbar-alert-pill");
  const alertCount = document.getElementById("topbar-alert-count");

  if (alertPill && alertCount) {
    const n = state.activeWarnings.length;
    alertPill.hidden = n === 0;
    alertCount.textContent = `${n} Peringatan Aktif`;
  }

  if (!userBox) return;
  clearEl(userBox);

  if (state.user) {
    userBox.appendChild(
      el(
        "div",
        { class: "user-chip" },
        el("span", { class: "user-name" }, state.user.nama_lengkap || state.user.nama_pengguna),
        el("span", { class: "user-role" }, state.user.peran)
      )
    );
    userBox.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "btn btn-sm btn-secondary",
          onClick: async () => {
            await logout();
            showToast("Anda telah keluar dari sistem.", "info");
            navigate("/login");
          },
        },
        "Keluar"
      )
    );
  } else {
    userBox.appendChild(el("a", { href: "#/login", class: "btn btn-sm btn-primary" }, "Masuk"));
  }
}

function registerAllRoutes() {
  registerRoute("/", {
    title: "Beranda",
    subtitle: "Ringkasan Pemantauan & Peringatan Dini Bencana",
    navGroup: "/",
    render: renderBeranda,
  });

  registerRoute("/login", {
    title: "Masuk Sistem",
    subtitle: "Autentikasi Petugas dan Administrator",
    navGroup: "/login",
    render: renderLogin,
  });

  registerRoute("/dashboard", {
    title: "Dashboard & Grafik",
    subtitle: "Statistik, distribusi, dan tren kejadian bencana terverifikasi",
    navGroup: "/dashboard",
    render: renderDashboard,
  });

  registerRoute("/peta", {
    title: "Peta Digital Kejadian",
    subtitle: "Sebaran spasial kejadian bencana terverifikasi (Leaflet & OpenStreetMap)",
    navGroup: "/peta",
    render: renderPeta,
  });

  registerRoute("/riwayat", {
    title: "Riwayat Kejadian",
    subtitle: "Arsip kronologis kejadian bencana terverifikasi",
    navGroup: "/riwayat",
    render: renderRiwayat,
  });

  registerRoute("/kejadian", {
    title: "Kejadian Bencana",
    subtitle: "Daftar, pencarian, verifikasi, dan pengelolaan kejadian",
    navGroup: "/kejadian",
    render: renderKejadianList,
  });

  registerRoute("/kejadian/tambah", {
    title: "Tambah Kejadian",
    subtitle: "Pencatatan kejadian bencana baru",
    navGroup: "/kejadian",
    auth: true,
    roles: ["administrator", "petugas"],
    render: renderKejadianForm,
  });

  registerRoute("/kejadian/:id/edit", {
    title: "Ubah Kejadian",
    subtitle: "Perbarui data kejadian bencana",
    navGroup: "/kejadian",
    auth: true,
    roles: ["administrator", "petugas"],
    render: renderKejadianForm,
  });

  registerRoute("/kejadian/:id", {
    title: "Detail Kejadian",
    subtitle: "Informasi lengkap dan lokasi kejadian bencana",
    navGroup: "/kejadian",
    render: renderKejadianDetail,
  });

  registerRoute("/peringatan", {
    title: "Peringatan Dini",
    subtitle: "Informasi peringatan aktif, draf, dan riwayat penerbitan",
    navGroup: "/peringatan",
    render: renderPeringatanList,
  });

  registerRoute("/peringatan/tambah", {
    title: "Buat Draf Peringatan",
    subtitle: "Penyusunan draf peringatan dini bencana",
    navGroup: "/peringatan",
    auth: true,
    roles: ["administrator", "petugas"],
    render: renderPeringatanForm,
  });

  registerRoute("/peringatan/:id/edit", {
    title: "Ubah Draf Peringatan",
    subtitle: "Perbarui isi draf peringatan sebelum diterbitkan",
    navGroup: "/peringatan",
    auth: true,
    roles: ["administrator", "petugas"],
    render: renderPeringatanForm,
  });

  registerRoute("/laporan", {
    title: "Laporan Kejadian",
    subtitle: "Rekapitulasi per wilayah dan periode dengan unduhan PDF & Excel",
    navGroup: "/laporan",
    auth: true,
    roles: ["administrator", "petugas"],
    render: renderLaporan,
  });

  registerRoute("/pengguna", {
    title: "Pengelolaan Pengguna",
    subtitle: "Manajemen akun Petugas dan Administrator",
    navGroup: "/pengguna",
    auth: true,
    roles: ["administrator"],
    render: renderPengguna,
  });

  registerRoute("/master", {
    title: "Data Master",
    subtitle: "Jenis bencana, tingkat kejadian & warna, serta data wilayah",
    navGroup: "/master",
    auth: true,
    roles: ["administrator"],
    render: renderMaster,
  });

  registerRoute("/log", {
    title: "Log Aktivitas",
    subtitle: "Audit jejak aktivitas perubahan data di sistem",
    navGroup: "/log",
    auth: true,
    roles: ["administrator"],
    render: renderLogAktivitas,
  });
}

async function bootstrap() {
  document.getElementById("menu-toggle")?.addEventListener("click", openSidebar);
  document.getElementById("sidebar-close")?.addEventListener("click", closeSidebar);
  document.getElementById("sidebar-backdrop")?.addEventListener("click", closeSidebar);

  setUnauthorizedHandler(() => {
    const wasLoggedIn = Boolean(state.user);
    setUser(null);
    showToast(
      wasLoggedIn
        ? "Sesi Anda telah berakhir. Silakan masuk kembali."
        : "Silakan masuk terlebih dahulu untuk mengakses fitur tersebut.",
      "warning"
    );
    const next = encodeURIComponent(window.location.hash.replace(/^#/, "") || "/");
    navigate(`/login?next=${next}`);
  });

  subscribe(() => {
    renderSidebarNav();
    renderTopbarControls();
  });

  registerAllRoutes();

  await Promise.all([ensureCsrfToken().catch(() => null), loadSession(), refreshActiveWarnings()]);
  renderSidebarNav();
  renderTopbarControls();
  startRouter();
}

bootstrap();
