/**
 * Klien HTTP API terpusat untuk berkomunikasi dengan backend Django REST Framework.
 * Menangani cookie CSRF, sesi 401 otomatis, multipart CSV, serta unduhan PDF/Excel.
 */

const API_BASE = (window.DMEWIS_API_BASE || "/api").replace(/\/$/, "");
let memoryCsrfToken = null;
let onUnauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

export function setCsrfToken(token) {
  if (token) memoryCsrfToken = token;
}

export function getCsrfCookie() {
  const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export async function ensureCsrfToken() {
  let token = getCsrfCookie() || memoryCsrfToken;
  if (token) return token;
  const res = await fetch(`${API_BASE}/auth/csrf/`, {
    method: "GET",
    credentials: "include",
  });
  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    token = getCsrfCookie() || data.csrfToken || null;
    memoryCsrfToken = token;
  }
  return token;
}

export class ApiError extends Error {
  constructor(status, data, message) {
    super(message || `HTTP ${status}`);
    this.status = status;
    this.data = data;
  }
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export async function request(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { ...(options.headers || {}) };
  let body = options.body;

  if (MUTATING.has(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      headers["X-CSRFToken"] = csrf;
    }
  }

  if (body && !(body instanceof FormData) && typeof body === "object") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  const url = path.startsWith("http") ? path : `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body,
      credentials: "include",
    });
  } catch (networkErr) {
    throw new ApiError(0, { detail: "Tidak dapat terhubung ke server. Periksa koneksi atau status server backend." }, networkErr.message);
  }

  const contentType = res.headers.get("content-type") || "";
  let data = null;
  if (res.status !== 204) {
    if (contentType.includes("application/json")) {
      data = await res.json().catch(() => null);
    } else {
      const text = await res.text().catch(() => "");
      data = text ? { detail: text } : null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !options.skipAuthRedirect && onUnauthorizedHandler) {
      onUnauthorizedHandler(data);
    }
    const msg = (data && data.detail) || `Permintaan gagal (HTTP ${res.status})`;
    throw new ApiError(res.status, data, msg);
  }

  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => request(path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => request(path, { ...opts, method: "PUT", body }),
  patch: (path, body, opts) => request(path, { ...opts, method: "PATCH", body }),
  delete: (path, opts) => request(path, { ...opts, method: "DELETE" }),
};

/**
 * Unduh berkas biner (PDF, Excel, templat CSV) menggunakan sesi cookie saat ini.
 */
export async function downloadFile(path, defaultFilename) {
  const url = `${API_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  const res = await fetch(url, { method: "GET", credentials: "include" });
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = { detail: `Gagal mengunduh berkas (HTTP ${res.status}).` };
    }
    if (res.status === 401 && onUnauthorizedHandler) {
      onUnauthorizedHandler(data);
    }
    throw new ApiError(res.status, data, data?.detail || "Gagal mengunduh berkas.");
  }

  const blob = await res.blob();
  const disp = res.headers.get("Content-Disposition") || "";
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : defaultFilename;

  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
}
