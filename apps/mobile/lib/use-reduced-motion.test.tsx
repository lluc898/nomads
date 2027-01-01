import { act } from "react";
import { Text } from "react-native";
import { createRoot } from "test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useReducedMotion } from "./use-reduced-motion";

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

function MotionState() {
  return <Text>{String(useReducedMotion())}</Text>;
}

describe("useReducedMotion", () => {
  let root: ReturnType<typeof createRoot>;
  let unmounted = false;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.listener = undefined;
    mocks.remove.mockReset();
    mocks.isReduceMotionEnabled.mockReset().mockResolvedValue(false);
    unmounted = false;
    root = createRoot({ textComponentTypes: ["Text"] });
  });

  afterEach(async () => {
    if (!unmounted) await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });

  function value() {
    return root.container
      .queryAll((node) => node.type === "Text")[0]
      ?.children.join("");
  }

  it("loads the initial system preference", async () => {
    mocks.isReduceMotionEnabled.mockResolvedValueOnce(false);
    await act(async () => {
      root.render(<MotionState />);
      await Promise.resolve();
    });

    expect(value()).toBe("false");
  });

  it("reacts to setting changes and removes its listener on unmount", async () => {
    await act(async () => {
      root.render(<MotionState />);
      await Promise.resolve();
    });
    expect(value()).toBe("false");

    await act(async () => mocks.listener?.(true));
    expect(value()).toBe("true");

    await act(async () => root.unmount());
    unmounted = true;
    expect(mocks.remove).toHaveBeenCalledOnce();
  });
});
