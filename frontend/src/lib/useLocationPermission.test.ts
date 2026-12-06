import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useLocationPermission } from "./useLocationPermission";

function stubBrowser(permission: PermissionState | "none", geo: (ok: () => void, fail: (e: object) => void) => void) {
  const listeners: Array<() => void> = [];
  const status = {
    state: permission,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: vi.fn(),
  };
  vi.stubGlobal("navigator", {
    permissions: permission === "none" ? undefined : { query: vi.fn().mockResolvedValue(status) },
    geolocation: { getCurrentPosition: (ok: () => void, fail: (e: object) => void) => geo(ok, fail) },
  });
  return { status, listeners };
}

describe("useLocationPermission", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reports what the browser says and follows changes", async () => {
    const { status, listeners } = stubBrowser("prompt", () => {});
    const { result } = renderHook(() => useLocationPermission());
    await waitFor(() => expect(result.current.state).toBe("prompt"));

    status.state = "denied";
    act(() => listeners.forEach((fn) => fn()));
    expect(result.current.state).toBe("denied");
  });

  it("asking and being allowed marks it granted", async () => {
    stubBrowser("none", (ok) => ok());
    const { result } = renderHook(() => useLocationPermission());
    act(() => result.current.ask());
    expect(result.current.state).toBe("granted");
    expect(result.current.asking).toBe(false);
  });

  it("being refused marks it denied, other failures give a message", async () => {
    const denied = { code: 1, PERMISSION_DENIED: 1 };
    stubBrowser("none", (_, fail) => fail(denied));
    const first = renderHook(() => useLocationPermission());
    act(() => first.result.current.ask());
    expect(first.result.current.state).toBe("denied");

    stubBrowser("none", (_, fail) => fail({ code: 2, PERMISSION_DENIED: 1 }));
    const second = renderHook(() => useLocationPermission());
    act(() => second.result.current.ask());
    expect(second.result.current.state).toBeNull();
    expect(second.result.current.error).toMatch(/couldn't find your location/i);
  });
});
