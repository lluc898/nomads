import type { TranslationKey } from "@viajeroshub/shared";

type Translate = (key: TranslationKey) => string;

export function getPhotoPermissionAlert(
  t: Translate,
  canAskAgain: boolean,
): { title: string; message: string; action: "close" | "openSettings" } {
  return {
    title: t("photoPermissionTitle"),
    message: t("photoPermissionMessage"),
    action: canAskAgain ? "close" : "openSettings",
  };
}
