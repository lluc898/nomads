"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { deleteMobileSessionsForUser } from "@viajeroshub/database";
import { translate } from "@viajeroshub/shared";

import { requirePageAuth } from "@/lib/auth/guards";
import { getSafeCallbackUrl } from "@/lib/auth/redirects";
import { getDatabase } from "@/lib/database";
import { getRequestLocale } from "@/lib/i18n/request-locale";
import { saveProfile } from "@/lib/profile/save-profile";
import {
  checkRateLimit,
  RATE_LIMIT_KEYS,
  RATE_LIMITS,
  rateLimitKey,
} from "@/lib/rate-limit";

export type ProfileActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  imageUrl?: string;
  errors?: Partial<Record<"username" | "photo" | "instagram", string[]>>;
};

export async function updateProfileAction(
  _previousState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await requirePageAuth();
  const rate = checkRateLimit(
    rateLimitKey(RATE_LIMIT_KEYS.profileUpdate, user.id),
    RATE_LIMITS.profileUpdate,
  );
  if (!rate.allowed) {
    return {
      status: "error",
      message: translate(await getRequestLocale(), "rateLimitReached"),
    };
  }
  const result = await saveProfile(user.id, formData);

  if (!result.ok) {
    return { status: "error", message: result.message, errors: result.errors };
  }

  revalidatePath("/perfil");
  revalidatePath(`/viajeros/${result.profile.username}`);

  if (result.wasFirstSave) {
    redirect(getSafeCallbackUrl(String(formData.get("callbackUrl") ?? "")));
  }

  return {
    status: "success",
    imageUrl: result.profile.image ?? undefined,
    message: translate(await getRequestLocale(), "profileSaved"),
  };
}

export type SignOutEverywhereState = {
  status: "idle" | "error" | "success";
  message?: string;
};

/** Solo actúa sobre el usuario de la sesión web; no recibe datos del cliente. */
export async function signOutEverywhereAction(): Promise<SignOutEverywhereState> {
  const user = await requirePageAuth();
  const locale = await getRequestLocale();
  try {
    await deleteMobileSessionsForUser(getDatabase(), user.id);
  } catch (error) {
    console.error("Mobile sessions revocation failed", error);
    return { status: "error", message: translate(locale, "unexpectedError") };
  }
  return {
    status: "success",
    message: translate(locale, "signOutEverywhereDone"),
  };
}
