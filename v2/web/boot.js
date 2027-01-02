/* Runs before the page is drawn, so it never flashes in the wrong language or colours. */
(() => {
  let look = {};
  try { look = JSON.parse(localStorage.getItem("fitmate-look")) || {}; } catch { /* damaged or blocked: use the defaults */ }
  const root = document.documentElement;
  root.lang = look.lang === "en" ? "en" : "ar";
  root.dir = root.lang === "ar" ? "rtl" : "ltr";
  root.dataset.theme = look.theme === "light" ? "light" : "dark";
  root.dataset.color = /^[a-z]+$/.test(look.color) ? look.color : "lime";
  document.querySelector("meta[name=theme-color]").content = look.bar ?? (look.theme === "light" ? "#f5f7f1" : "#121417"); // bar: the ground of the chosen theme
})();
