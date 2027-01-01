import { afterEach, describe, expect, it, vi } from "vitest";

import { scrollBehavior } from "./scroll-behavior";

describe("scrollBehavior", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("disables smooth scrolling when reduced motion is requested", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
    });

    expect(scrollBehavior()).toBe("auto");
  });

  it("keeps smooth scrolling when reduced motion is not requested", () => {
    vi.stubGlobal("window", {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
    });

    expect(scrollBehavior()).toBe("smooth");
  });

  it("uses immediate scrolling when matchMedia is unavailable", () => {
    vi.stubGlobal("window", {});

    expect(scrollBehavior()).toBe("auto");
  });

  it("is safe to call without window", () => {
    vi.stubGlobal("window", undefined);

    expect(scrollBehavior()).toBe("auto");
  });
});
