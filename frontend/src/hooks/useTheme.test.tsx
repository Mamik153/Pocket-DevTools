import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PREFERENCES_STORAGE_KEY,
  readPreferences,
  readSavedTheme,
  saveThemePreference,
} from "./useTheme";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("theme preferences persistence", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { localStorage: createMemoryStorage() },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "window");
  });

  it("defaults to light mode when preferences are absent or invalid", () => {
    expect(readSavedTheme()).toBe("light");

    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, "not-json");
    expect(readSavedTheme()).toBe("light");

    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(["dark"]));
    expect(readSavedTheme()).toBe("light");
  });

  it("persists theme under the 'preferences' key and preserves extra preference fields", () => {
    window.localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ soundEnabled: false, compactCards: true }),
    );

    saveThemePreference("dark");

    expect(readSavedTheme()).toBe("dark");
    expect(readPreferences()).toEqual({
      soundEnabled: false,
      compactCards: true,
      theme: "dark",
    });

    saveThemePreference("light");
    expect(readSavedTheme()).toBe("light");
    expect(readPreferences()).toEqual({
      soundEnabled: false,
      compactCards: true,
      theme: "light",
    });
  });
});
