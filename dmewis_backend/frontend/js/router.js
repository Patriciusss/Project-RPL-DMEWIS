/**
 * Router hash SPA dengan penjaga hak akses berbasis peran (RBAC - FR-04).
 */
import { clearEl, el } from "./utils.js";
import { isAuthenticated, state } from "./state.js";

const routes = [];
let currentCleanup = null;

export function registerRoute(pattern, config) {
  const keys = [];
  const regexStr = pattern
    .replace(/\/+$/, "")
    .replace(/:([A-Za-z0-9_]+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    });
  const regex = new RegExp(`^${regexStr || "/"}$`);
  routes.push({ pattern, regex, keys, ...config });
}

export function getCurrentPath() {
  const raw = window.location.hash || "#/";
  const pathPart = raw.replace(/^#/, "").split("?")[0] || "/";
  return pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
}

export function getQueryParams() {
  const raw = window.location.hash || "";
  const idx = raw.indexOf("?");
  return idx >= 0 ? new URLSearchParams(raw.slice(idx + 1)) : new URLSearchParams();
}

export function navigate(path) {
  const target = path.startsWith("#") ? path : `#${path}`;
  if (window.location.hash === target) {
    handleRouteChange();
  } else {
    window.location.hash = target;
  }
}

function matchRoute(path) {
  const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path;
  for (const r of routes) {
    const m = normalized.match(r.regex);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => {
        params[k] = decodeURIComponent(m[i + 1]);
      });
      return { route: r, params };
    }
  }
  return null;
}

function renderStatusCard(code, title, message, actionBtn) {
  return el(
    "section",
    { class: "card state-card" },
    el("div", { class: "state-code" }, code),
    el("h2", { class: "state-title" }, title),
    el("p", { class: "state-desc" }, message),
    actionBtn
  );
}

export async function handleRouteChange() {
  const content = document.getElementById("app-content");
  const titleEl = document.getElementById("page-title");
  const subtitleEl = document.getElementById("page-subtitle");

  if (typeof currentCleanup === "function") {
    try {
      currentCleanup();
    } catch {
      // Abaikan cleanup error
    }
    currentCleanup = null;
  }

  const path = getCurrentPath();
  const query = getQueryParams();
  const matched = matchRoute(path);

  if (!matched) {
    titleEl.textContent = "Halaman Tidak Ditemukan";
    subtitleEl.textContent = "Alamat yang Anda tuju tidak tersedia";
    clearEl(content);
    content.appendChild(
      renderStatusCard(
        "404",
        "Halaman Tidak Ditemukan",
        "Halaman yang Anda buka tidak tersedia di aplikasi DMEWIS.",
        el("a", { href: "#/", class: "btn btn-primary" }, "Kembali ke Beranda")
      )
    );
    return;
  }

  const { route, params } = matched;

  // Penjaga autentikasi (FR-04, TC-03, TC-07)
  if (route.auth && !isAuthenticated()) {
    const nextUrl = encodeURIComponent(window.location.hash.replace(/^#/, "") || "/");
    navigate(`/login?next=${nextUrl}`);
    return;
  }

  // Penjaga peran (FR-04, TC-06, TC-50)
  if (route.roles && (!state.user || !route.roles.includes(state.user.peran))) {
    titleEl.textContent = "Akses Ditolak";
    subtitleEl.textContent = "Izin peran tidak mencukupi";
    clearEl(content);
    content.appendChild(
      renderStatusCard(
        "403",
        "Akses Ditolak",
        "Anda tidak memiliki hak akses untuk membuka halaman ini. Halaman ini khusus untuk Administrator.",
        el("a", { href: "#/", class: "btn btn-primary" }, "Kembali ke Beranda")
      )
    );
    updateActiveNav(path);
    return;
  }

  // Jika sudah login lalu membuka #/login, arahkan sesuai peran
  if (path === "/login" && isAuthenticated()) {
    navigate("/dashboard");
    return;
  }

  titleEl.textContent = route.title || "DMEWIS";
  subtitleEl.textContent = route.subtitle || "Sistem Pemantauan dan Peringatan Dini Bencana";
  updateActiveNav(route.navGroup || path);

  clearEl(content);
  content.appendChild(
    el("div", { class: "loading-box" }, el("div", { class: "spinner" }), el("p", {}, "Memuat halaman..."))
  );

  try {
    const cleanup = await route.render(content, { params, query, path });
    if (typeof cleanup === "function") {
      currentCleanup = cleanup;
    }
  } catch (err) {
    clearEl(content);
    content.appendChild(
      renderStatusCard(
        "Galat",
        "Gagal Memuat Halaman",
        err?.data?.detail || err?.message || "Terjadi gangguan saat memuat data halaman.",
        el(
          "button",
          { type: "button", class: "btn btn-primary", onClick: () => handleRouteChange() },
          "Muat Ulang"
        )
      )
    );
  }
}

export function updateActiveNav(activePath) {
  document.querySelectorAll("#sidebar-nav .nav-link").forEach((link) => {
    const href = link.getAttribute("data-nav-match") || "";
    const isActive = href === "/" ? activePath === "/" : activePath.startsWith(href);
    link.classList.toggle("active", isActive);
  });
}

export function startRouter() {
  window.addEventListener("hashchange", handleRouteChange);
  handleRouteChange();
}
