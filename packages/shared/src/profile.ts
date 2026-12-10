import { z } from "zod";

import { type ValidationErrorCode } from "./validation-errors";

const usernamePattern = /^[a-z0-9_]+$/;
const instagramUsernamePattern = /^[a-zA-Z0-9._]+$/;
const reservedUsernames = new Set([
  "admin",
  "administrador",
  "api",
  "perfil",
  "soporte",
  "viajes",
  "viajeroshub",
]);

export const usernameSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^@/, "").toLowerCase())
  .pipe(
    z
      .string()
      .min(3, { message: "username_too_short" satisfies ValidationErrorCode })
      .max(24, { message: "username_too_long" satisfies ValidationErrorCode })
      .refine((value) => usernamePattern.test(value), {
        message: "username_format" satisfies ValidationErrorCode,
      })
      .refine((value) => !reservedUsernames.has(value), {
        message: "username_reserved" satisfies ValidationErrorCode,
      }),
  );

export const usernameAvailabilitySchema = z.object({
  available: z.boolean(),
});

export type UsernameAvailability = z.infer<typeof usernameAvailabilitySchema>;

export const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PROFILE_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

class InstagramUrlError extends Error {
  readonly code = "instagram_invalid" as const;

  constructor() {
    super("instagram_invalid");
    this.name = "InstagramUrlError";
  }
}

export function normalizeInstagramUrl(value: string): string | null {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  const possibleUsername = trimmedValue.replace(/^@/, "");

  if (instagramUsernamePattern.test(possibleUsername)) {
    return `https://www.instagram.com/${possibleUsername}/`;
  }

  let url: URL;

  try {
    url = new URL(trimmedValue);
  } catch {
    throw new InstagramUrlError();
  }

  const hostname = url.hostname.toLowerCase();
  const pathParts = url.pathname.split("/").filter(Boolean);

  if (
    url.protocol !== "https:" ||
    !["instagram.com", "www.instagram.com"].includes(hostname) ||
    pathParts.length !== 1 ||
    !instagramUsernamePattern.test(pathParts[0] ?? "")
  ) {
    throw new InstagramUrlError();
  }

  return `https://www.instagram.com/${pathParts[0]}/`;
}

/**
 * Inverso de `normalizeInstagramUrl` para mostrar el valor guardado como lo
 * escribe la persona (`@usuario`). No cambia el formato almacenado. Si el
 * valor no es una URL de perfil de Instagram reconocible, lo devuelve tal cual.
 */
export function instagramHandleFromUrl(url: string | null): string {
  const value = url?.trim() ?? "";
  if (!value) return "";
  const match = /^https:\/\/(?:www\.)?instagram\.com\/([^/?#]+)\/?$/i.exec(
    value,
  );
  const username = match?.[1];
  return username && instagramUsernamePattern.test(username)
    ? `@${username}`
    : value;
}

const instagramSchema = z
  .string()
  .max(255)
  .transform((value, context) => {
    try {
      return normalizeInstagramUrl(value);
    } catch (error) {
      context.addIssue({
        code: "custom",
        message:
          error instanceof InstagramUrlError
            ? error.code
            : ("instagram_invalid" satisfies ValidationErrorCode),
      });
      return z.NEVER;
    }
  });

export const profileInputSchema = z.object({
  username: usernameSchema,
  instagram: instagramSchema,
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

export const publicProfileSchema = z.object({
  name: z.string().nullable(),
  username: usernameSchema,
  image: z.string().nullable(),
  instagramUrl: z.string().url().nullable(),
});

export type PublicProfile = z.infer<typeof publicProfileSchema>;

export const mobileProfileSchema = z.object({
  id: z.string().uuid(),
  name: z.string().nullable(),
  email: z.string().email(),
  image: z.string().nullable(),
  username: z.string().nullable(),
  instagramUrl: z.string().nullable(),
  profileComplete: z.boolean(),
});

export type MobileProfile = z.infer<typeof mobileProfileSchema>;
