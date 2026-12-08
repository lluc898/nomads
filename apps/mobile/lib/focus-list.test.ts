import { describe, expect, it } from "vitest";

import {
  emptyFocusList,
  loadFailed,
  loadSucceeded,
  startLoad,
} from "./focus-list";

describe("focus list", () => {
  it("has no items until the first load succeeds", () => {
    expect(startLoad(emptyFocusList)).toEqual({ items: null, failed: false });
  });

  it("keeps the previous items while reloading", () => {
    const loaded = loadSucceeded(["trip"]);
    expect(startLoad(loaded)).toBe(loaded);
  });

  it("keeps the items and the error until a reload succeeds", () => {
    const failed = loadFailed(loadSucceeded(["trip"]));
    expect(failed).toEqual({ items: ["trip"], failed: true });
    expect(startLoad(failed)).toBe(failed);
    expect(loadSucceeded(["new", "trip"])).toEqual({
      items: ["new", "trip"],
      failed: false,
    });
  });

  it("returns to loading when retrying a failed first load", () => {
    expect(startLoad(loadFailed(emptyFocusList))).toEqual(emptyFocusList);
  });
});
