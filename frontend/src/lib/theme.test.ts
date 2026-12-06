import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The module keeps the chosen preference in memory, so each test loads a fresh copy.
async function load(systemIsLight: boolean) {
  vi.resetModules();
  vi.stubGlobal("matchMedia", () => ({ matches: systemIsLight, addEventListener() {}, removeEventListener() {} }));
  return import("./theme");
}

describe("theme preference", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="theme-color" content="#0C0E0D">';
    delete document.documentElement.dataset.mode;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("saves an explicit choice, applies it and updates the browser colour", async () => {
    const { setThemePreference } = await load(false);
    setThemePreference("light");
    expect(document.documentElement.dataset.mode).toBe("light");
    expect(localStorage.getItem("jyo-theme")).toBe("light");
    expect(document.querySelector("meta[name=theme-color]")?.getAttribute("content")).toBe("#EAEFEC");
  });

  it("follows the device when set to system, and forgets the saved choice", async () => {
    localStorage.setItem("jyo-theme", "dark");
    const { setThemePreference } = await load(true);
    setThemePreference("system");
    expect(document.documentElement.dataset.mode).toBe("light");
    expect(localStorage.getItem("jyo-theme")).toBeNull();
  });

  it("still applies the choice when storage is blocked", async () => {
    const { setThemePreference } = await load(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    setThemePreference("light");
    expect(document.documentElement.dataset.mode).toBe("light");
  });
});
