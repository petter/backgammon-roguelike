import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Haptics from "../src/audio/haptics.ts";

const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0 Mobile";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) Safari/605.1.15";

interface Device {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  vibrate?: boolean;
  pressed?: boolean;
  stored?: Record<string, string>;
}

describe("haptics", () => {
  let haptics: typeof Haptics;
  let buzzes: unknown[];
  let items: Map<string, string>;

  const load = async ({
    userAgent = ANDROID,
    platform = "Linux armv8l",
    maxTouchPoints = 5,
    vibrate = true,
    pressed = true,
    stored = {},
  }: Device = {}) => {
    vi.resetModules();
    buzzes = [];
    items = new Map(Object.entries(stored));
    vi.stubGlobal("navigator", {
      userAgent,
      platform,
      maxTouchPoints,
      userActivation: { hasBeenActive: pressed },
      ...(vibrate && { vibrate: (pattern: unknown) => buzzes.push(pattern) }),
    });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    });
    haptics = await import("../src/audio/haptics.ts");
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("buzzes on Android, a landing when the checker lands", async () => {
    await load();
    haptics.haptics.select();
    expect(buzzes).toEqual([8]);
    haptics.haptics.checkerLands(0.3);
    expect(buzzes).toHaveLength(1);
    vi.advanceTimersByTime(300);
    expect(buzzes).toEqual([8, 12]);
  });

  it("is quiet once turned off, and remembers that", async () => {
    await load();
    haptics.setHapticsOn(false);
    haptics.haptics.denied();
    expect(buzzes).toEqual([]);
    await load({ stored: Object.fromEntries(items) });
    expect(haptics.hapticsOn()).toBe(false);
    haptics.haptics.hit(0);
    expect(buzzes).toEqual([]);
  });

  it("drops a delayed buzz turned off before it is due", async () => {
    await load();
    haptics.haptics.result(true, 1);
    haptics.setHapticsOn(false);
    vi.advanceTimersByTime(1000);
    expect(buzzes).toEqual([]);
  });

  it("waits for the first press, as Chrome refuses before it", async () => {
    await load({ pressed: false });
    haptics.haptics.select();
    expect(buzzes).toEqual([]);
  });

  it("leaves iPhone to the tap ticks, and offers the switch there", async () => {
    await load({ userAgent: IPHONE, platform: "iPhone", vibrate: false });
    expect(haptics.hapticsSupported()).toBe(true);
    haptics.haptics.select();
    expect(buzzes).toEqual([]);
  });

  it("knows an iPad by its touch screen, though it calls itself a Mac", async () => {
    await load({ userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", vibrate: false });
    expect(haptics.isIos()).toBe(true);
  });

  describe("iPhone tap ticks", () => {
    type Listener = (event: { preventDefault: () => void }) => void;
    let label: { on: Record<string, Listener> };

    /** The few DOM calls `tapTicks` makes, keeping hold of the label it lays down. */
    const fakeDom = () => {
      const made = (tag: string) => {
        const on: Record<string, Listener> = {};
        const el = {
          style: { cssText: "", setProperty: () => {} },
          on,
          setAttribute: () => {},
          append: () => {},
          remove: () => {},
          addEventListener: (type: string, listener: Listener) => void (on[type] = listener),
        };
        if (tag === "label") label = el;
        return el;
      };
      vi.stubGlobal("document", { createElement: made });
      vi.stubGlobal("getComputedStyle", () => ({ position: "fixed" }));
      return made("div") as unknown as HTMLElement;
    };
    /** A tap on the board: the press, what the game makes of it, then whether it ticked. */
    const tap = (valid: () => void = () => {}) => {
      label.on.pointerdown?.({ preventDefault: () => {} });
      valid();
      let cancelled = false;
      label.on.click?.({ preventDefault: () => (cancelled = true) });
      return !cancelled;
    };

    it("ticks only for a tap the game vouched for", async () => {
      await load({ userAgent: IPHONE, platform: "iPhone", vibrate: false });
      const ticks = haptics.tapTicks(fakeDom());
      expect(tap()).toBe(false);
      expect(tap(ticks.tick)).toBe(true);
      // The vouching lasts for that one tap.
      expect(tap()).toBe(false);
    });

    it("forgets a vouched tap that turned into a scroll", async () => {
      await load({ userAgent: IPHONE, platform: "iPhone", vibrate: false });
      const ticks = haptics.tapTicks(fakeDom());
      label.on.pointerdown?.({ preventDefault: () => {} });
      ticks.tick();
      // No click: the finger moved on. The next tap is judged afresh.
      expect(tap()).toBe(false);
    });

    it("stays quiet when turned off", async () => {
      await load({ userAgent: IPHONE, platform: "iPhone", vibrate: false });
      const ticks = haptics.tapTicks(fakeDom());
      haptics.setHapticsOn(false);
      expect(tap(ticks.tick)).toBe(false);
    });
  });

  it("offers no switch on a desktop with nothing to vibrate", async () => {
    await load({ userAgent: "Mozilla/5.0 (Windows NT 10.0)", maxTouchPoints: 0 });
    expect(haptics.hapticsSupported()).toBe(false);
    await load({ userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 0 });
    expect(haptics.hapticsSupported()).toBe(false);
  });
});
