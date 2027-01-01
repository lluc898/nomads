import { describe, expect, it } from "vitest";

import { getPushPermissionAction } from "./push-permission";

describe("getPushPermissionAction", () => {
  it("does nothing when permission is already granted", () => {
    expect(getPushPermissionAction("granted", true)).toBe("none");
    expect(getPushPermissionAction("granted", false)).toBe("none");
  });

  it("offers the system prompt while it can still be requested", () => {
    expect(getPushPermissionAction("undetermined", true)).toBe("request");
    expect(getPushPermissionAction("denied", true)).toBe("request");
  });

  it("opens system settings when the permission cannot be requested again", () => {
    expect(getPushPermissionAction("denied", false)).toBe("openSettings");
    expect(getPushPermissionAction("undetermined", false)).toBe("openSettings");
  });
});
