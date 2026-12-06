import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function fakeEvent(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: string }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

describe("install prompt", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.restoreAllMocks());

  it("keeps the browser's event, hides its banner and spends it once", async () => {
    const { promptInstall } = await import("./installPrompt");
    const event = fakeEvent();
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    await promptInstall();
    expect(event.prompt).toHaveBeenCalledTimes(1);

    await promptInstall();
    expect(event.prompt).toHaveBeenCalledTimes(1);
  });

  it("does nothing when the browser never offered", async () => {
    const { promptInstall } = await import("./installPrompt");
    await expect(promptInstall()).resolves.toBeUndefined();
  });

  it("forgets the event once the app is installed", async () => {
    const { promptInstall } = await import("./installPrompt");
    const event = fakeEvent();
    window.dispatchEvent(event);
    window.dispatchEvent(new Event("appinstalled"));

    await promptInstall();
    expect(event.prompt).not.toHaveBeenCalled();
  });
});
