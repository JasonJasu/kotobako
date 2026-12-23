// Light, dark, or whatever the device uses. Remembered on the device too, so app.html can apply it before anything is drawn.
export type Theme = "light" | "dark" | "system";

export function applyTheme(theme: Theme) {
  try { localStorage.setItem("theme", theme); } catch { /* private browsing: applied, not remembered */ }
  const light = theme === "light" || (theme === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#ffffff" : "#181825");
}
