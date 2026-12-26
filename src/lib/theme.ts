// Light, dark, or whatever the device uses. Remembered on the device too, so app.html can apply it before anything is drawn.
export type Theme = "light" | "dark" | "system";

// The one last used on this device, or "" if there is none
export const usedTheme = () => { try { return localStorage.getItem("theme") ?? ""; } catch { return ""; } };

// Says whether that made it light
export function applyTheme(theme: Theme): boolean {
  try { localStorage.setItem("theme", theme); } catch { /* private browsing: applied, not remembered */ }
  const light = theme === "light" || (theme === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#ffffff" : "#181825");
  return light;
}
