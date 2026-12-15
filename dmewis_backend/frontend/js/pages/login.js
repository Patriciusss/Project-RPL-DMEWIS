/**
 * Halaman Login (FR-01, TC-01, TC-02).
 */
import { navigate } from "../router.js";
import { login, refreshActiveWarnings } from "../state.js";
import { clearEl, clearFormErrors, el, parseApiError, showFormErrors, showToast } from "../utils.js";

export async function renderLogin(container, { query }) {
  clearEl(container);

  const errorBanner = el("div", { class: "alert-box alert-error", hidden: true });
  const inputUser = el("input", {
    id: "field-nama_pengguna",
    name: "nama_pengguna",
    type: "text",
    class: "input",
    autocomplete: "username",
    placeholder: "Masukkan nama pengguna",
    required: true,
  });

  const inputPass = el("input", {
    id: "field-kata_sandi",
    name: "kata_sandi",
    type: "password",
    class: "input",
    autocomplete: "current-password",
    placeholder: "Masukkan kata sandi",
    required: true,
  });

  const toggleBtn = el(
    "button",
    {
      type: "button",
      class: "password-toggle",
      onClick: () => {
        const show = inputPass.type === "password";
        inputPass.type = show ? "text" : "password";
        toggleBtn.textContent = show ? "Sembunyikan" : "Tampilkan";
      },
    },
    "Tampilkan"
  );

  const submitBtn = el("button", { type: "submit", class: "btn btn-primary", style: { width: "100%" } }, "Masuk");

  const form = el(
    "form",
    { class: "stack", novalidate: true },
    errorBanner,
    el(
      "div",
      { class: "field" },
      el("label", { class: "field-label", for: "field-nama_pengguna" }, "Nama Pengguna", el("span", { class: "req-star" }, "*")),
      inputUser,
      el("div", { class: "field-error", dataset: { errorFor: "nama_pengguna" }, hidden: true })
    ),
    el(
      "div",
      { class: "field" },
      el("label", { class: "field-label", for: "field-kata_sandi" }, "Kata Sandi", el("span", { class: "req-star" }, "*")),
      el("div", { class: "password-row" }, inputPass, toggleBtn),
      el("div", { class: "field-error", dataset: { errorFor: "kata_sandi" }, hidden: true })
    ),
    submitBtn
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors(form, errorBanner);

    const nama = inputUser.value.trim();
    const sandi = inputPass.value;
    const clientFields = {};
    if (!nama) clientFields.nama_pengguna = "Nama pengguna wajib diisi.";
    if (!sandi) clientFields.kata_sandi = "Kata sandi wajib diisi.";
    if (Object.keys(clientFields).length) {
      showFormErrors(form, errorBanner, {
        summary: Object.values(clientFields).join(" "),
        fields: clientFields,
      });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Memeriksa...";
    try {
      const user = await login(nama, sandi);
      await refreshActiveWarnings();
      showToast(`Selamat datang, ${user.nama_lengkap} (${user.peran}).`, "success");
      const next = query.get("next");
      if (next && next.startsWith("/") && !next.startsWith("/login")) {
        navigate(next);
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      const parsed = parseApiError(err, "Login gagal. Periksa nama pengguna dan kata sandi.");
      showFormErrors(form, errorBanner, parsed);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Masuk";
    }
  });

  const card = el(
    "div",
    { class: "login-wrap" },
    el(
      "section",
      { class: "card login-card" },
      el(
        "div",
        { class: "login-header" },
        el("div", { class: "brand-mark", style: { margin: "0 auto" } }, "DW"),
        el("h2", { class: "login-title" }, "Masuk ke DMEWIS"),
        el("p", { class: "muted" }, "Khusus Petugas dan Administrator sistem")
      ),
      form,
      el(
        "div",
        { class: "alert-box alert-info", style: { marginTop: "16px", fontSize: "12px" } },
        el("div", {}, el("strong", {}, "Akun Demo (seed.sql):")),
        el("div", {}, "Administrator: admin / admin12345"),
        el("div", {}, "Petugas: petugas1 / petugas12345")
      )
    )
  );

  container.appendChild(card);
}
