import { tripLinkInputSchema, type TripLinkInput } from "@viajeroshub/shared";

export type LinkFieldErrors = { name: boolean; url: boolean };

/** Per-field validity of a booking link, using the same rules as the API. */
export function linkFieldErrors(
  link: Pick<TripLinkInput, "name" | "url">,
): LinkFieldErrors {
  return {
    name: !tripLinkInputSchema.shape.name.safeParse(link.name).success,
    url: !tripLinkInputSchema.shape.url.safeParse(link.url).success,
  };
}

const stepByField: Record<string, number> = {
  origin: 0,
  destination: 0,
  departureDate: 0,
  returnDate: 0,
  description: 1,
  budget: 1,
  maxParticipants: 1,
  links: 2,
  visibility: 3,
};

/**
 * Maps the API's Zod field errors (`{ field: string[] }`) to the first
 * create-trip step that needs fixing. Returns null when there are none.
 */
export function createTripErrorStep(
  error: unknown,
): { step: number; message: string } | null {
  if (typeof error !== "object" || error === null || !("errors" in error))
    return null;
  const { errors } = error;
  if (typeof errors !== "object" || errors === null) return null;
  let first: { step: number; message: string } | null = null;
  for (const [field, messages] of Object.entries(errors)) {
    const step = stepByField[field];
    const message = Array.isArray(messages) ? messages[0] : undefined;
    if (step === undefined || typeof message !== "string") continue;
    if (!first || step < first.step) first = { step, message };
  }
  return first;
}
