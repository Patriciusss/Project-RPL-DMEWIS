/**
 * State global aplikasi: sesi pengguna aktif, cache data master, dan peringatan aktif.
 */
import { api, ensureCsrfToken, setCsrfToken } from "./api.js";

const listeners = new Set();

export const state = {
  user: null,
  authLoaded: false,
  master: {
    jenis: [],
    tingkat: [],
    wilayah: [],
    loaded: false,
  },
  activeWarnings: [],
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (err) {
      console.error(err);
    }
  });
}

export function isAuthenticated() {
  return Boolean(state.user);
}

export function isAdmin() {
  return state.user?.peran === "administrator";
}

export function isPetugasOrAdmin() {
  return state.user?.peran === "administrator" || state.user?.peran === "petugas";
}

export function setUser(user) {
  state.user = user || null;
  state.authLoaded = true;
  notify();
}

export async function loadSession() {
  try {
    const me = await api.get("/auth/me/", { skipAuthRedirect: true });
    state.user = me;
  } catch {
    state.user = null;
  } finally {
    state.authLoaded = true;
    notify();
  }
  return state.user;
}

export async function login(nama_pengguna, kata_sandi) {
  await ensureCsrfToken();
  const res = await api.post(
    "/auth/login/",
    { nama_pengguna, kata_sandi },
    { skipAuthRedirect: true }
  );
  if (res.csrfToken) {
    setCsrfToken(res.csrfToken);
  }
  state.user = {
    id: res.id,
    nama_pengguna: res.nama_pengguna,
    nama_lengkap: res.nama_lengkap,
    peran: res.peran,
  };
  state.authLoaded = true;
  notify();
  return state.user;
}

export async function logout() {
  try {
    await ensureCsrfToken();
    await api.post("/auth/logout/", {}, { skipAuthRedirect: true });
  } finally {
    state.user = null;
    state.authLoaded = true;
    notify();
  }
}

export async function loadMaster(force = false) {
  if (state.master.loaded && !force) return state.master;
  const [jenis, tingkat, wilayah] = await Promise.all([
    api.get("/jenis-bencana/"),
    api.get("/tingkat-kejadian/"),
    api.get("/wilayah/"),
  ]);
  state.master = {
    jenis: jenis || [],
    tingkat: (tingkat || []).slice().sort((a, b) => a.urutan - b.urutan),
    wilayah: wilayah || [],
    loaded: true,
  };
  return state.master;
}

export async function refreshActiveWarnings() {
  try {
    const list = await api.get("/peringatan/aktif/", { skipAuthRedirect: true });
    state.activeWarnings = Array.isArray(list) ? list : [];
    notify();
  } catch {
    // Biarkan state sebelumnya jika gagal sementara
  }
  return state.activeWarnings;
}
