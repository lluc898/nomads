import { describe, expect, it } from "vitest";

import {
  emptyFocusList,
  focusListFor,
  loadFailed,
  loadSucceeded,
  startLoad,
  type FocusList,
} from "./focus-list";

const empty: FocusList<string> = emptyFocusList("ana");
const loaded = loadSucceeded(empty, "ana", ["trip"]);

describe("focus list", () => {
  it("has no items until the first load succeeds", () => {
    expect(startLoad(empty, "ana")).toEqual(emptyFocusList("ana"));
  });

  it("keeps the previous items while the same user reloads", () => {
    expect(focusListFor(loaded, "ana")).toBe(loaded);
    expect(startLoad(loaded, "ana")).toBe(loaded);
  });

  it("keeps the items and the error until a reload succeeds", () => {
    const failed = loadFailed(loaded, "ana");
    expect(failed).toEqual({ owner: "ana", items: ["trip"], failed: true });
    expect(startLoad(failed, "ana")).toBe(failed);
    expect(loadSucceeded(failed, "ana", ["new", "trip"])).toEqual({
      owner: "ana",
      items: ["new", "trip"],
      failed: false,
    });
  });

  it("returns to loading when retrying a failed first load", () => {
    expect(startLoad(loadFailed(empty, "ana"), "ana")).toEqual(empty);
  });

  it("hides the items as soon as the user changes or signs out", () => {
    expect(focusListFor(loaded, "bea")).toEqual(emptyFocusList("bea"));
    expect(focusListFor(loaded, null)).toEqual(emptyFocusList(null));
  });

  it("shows only the error when the new user's load fails", () => {
    const loading = startLoad(loaded, "bea");
    expect(loadFailed(loading, "bea")).toEqual({
      owner: "bea",
      items: null,
      failed: true,
    });
  });

  it("drops a late response of the previous user", () => {
    const loading = startLoad(loaded, "bea");
    expect(loadSucceeded(loading, "ana", ["trip"])).toBe(loading);
    expect(loadFailed(loading, "ana")).toBe(loading);
  });
});
