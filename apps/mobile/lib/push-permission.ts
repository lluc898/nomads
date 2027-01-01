export type PushPermissionStatus = "granted" | "denied" | "undetermined";
export type PushPermissionAction = "none" | "request" | "openSettings";

export function getPushPermissionAction(
  status: PushPermissionStatus,
  canAskAgain: boolean,
): PushPermissionAction {
  if (status === "granted") return "none";
  return canAskAgain ? "request" : "openSettings";
}
