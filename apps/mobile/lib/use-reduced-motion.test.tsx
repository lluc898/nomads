import type { act as actType } from "react";
import type { createRoot as createRootType } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listener: undefined as ((enabled: boolean) => void) | undefined,
  remove: vi.fn(),
  isReduceMotionEnabled: vi.fn(),
}));

vi.mock("react-native", () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: mocks.isReduceMotionEnabled,
    addEventListener: vi.fn(
      (_event: string, listener: (enabled: boolean) => void) => {
        mocks.listener = listener;
        return { remove: mocks.remove };
      },
    ),
  },
  Text: "Text",
}));

describe("useReducedMotion", () => {
  let act: typeof actType;
  let createElement: typeof import("react").createElement;
  let createRoot: typeof createRootType;
  let useReducedMotion: typeof import("./use-reduced-motion").useReducedMotion;
  let preloadReducedMotionPreference: typeof import("./use-reduced-motion").preloadReducedMotionPreference;
  let root: ReturnType<typeof createRootType>;
  let unmounted = false;

  beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.listener = undefined;
    mocks.remove.mockReset();
    mocks.isReduceMotionEnabled.mockReset().mockResolvedValue(false);

    const React = await import("react");
    const renderer = await import("test-renderer");
    const motion = await import("./use-reduced-motion");
    act = React.act;
    createElement = React.createElement;
    createRoot = renderer.createRoot;
    useReducedMotion = motion.useReducedMotion;
    preloadReducedMotionPreference = motion.preloadReducedMotionPreference;
    root = createRoot({ textComponentTypes: ["Text"] });
    unmounted = false;
  });

  afterEach(async () => {
    if (!unmounted) await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  it("uses the preloaded preference on the first render", async () => {
    const renders: boolean[] = [];
    function MotionState() {
      const reduceMotion = useReducedMotion();
      renders.push(reduceMotion);
      return null;
    }

    mocks.isReduceMotionEnabled.mockResolvedValueOnce(false);
    await preloadReducedMotionPreference();
    await act(async () => root.render(createElement(MotionState)));

    expect(renders[0]).toBe(false);
  });

  it("uses a safe first render without preload, then reads the preference", async () => {
    const renders: boolean[] = [];
    function MotionState() {
      const reduceMotion = useReducedMotion();
      renders.push(reduceMotion);
      return null;
    }

    await act(async () => {
      root.render(createElement(MotionState));
      await Promise.resolve();
    });

    expect(renders[0]).toBe(true);
    expect(renders.at(-1)).toBe(false);
  });

  it("reacts to setting changes and removes its listener on unmount", async () => {
    const renders: boolean[] = [];
    function MotionState() {
      renders.push(useReducedMotion());
      return null;
    }

    let resolvePreference: ((enabled: boolean) => void) | undefined;
    mocks.isReduceMotionEnabled.mockImplementationOnce(
      () => new Promise<boolean>((resolve) => (resolvePreference = resolve)),
    );
    await act(async () => root.render(createElement(MotionState)));
    await act(async () => mocks.listener?.(true));
    await act(async () => resolvePreference?.(false));
    expect(renders.at(-1)).toBe(true);

    await act(async () => root.unmount());
    unmounted = true;
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
});
