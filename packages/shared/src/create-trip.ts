import { tripLinkInputSchema, type TripLinkInput } from "./trips";

/** Create-trip wizard steps: route, details, links, privacy, review. */
export const CREATE_TRIP_STEP_BY_FIELD: Readonly<Record<string, number>> = {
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

/**
 * Earliest wizard step among the fields of an API `errors` object
 * (`{ field: string[] }`), or null when no known field is present.
 */
export function createTripFieldErrorStep(errors: unknown): number | null {
  if (typeof errors !== "object" || errors === null) return null;
  const steps = Object.keys(errors)
    .map((field) => CREATE_TRIP_STEP_BY_FIELD[field])
    .filter((step): step is number => step !== undefined);
  return steps.length ? Math.min(...steps) : null;
}

/**
 * Maps a thrown API error carrying Zod field errors to the first step that
 * needs fixing and its first message. Returns null when there are none.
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
    const step = CREATE_TRIP_STEP_BY_FIELD[field];
    const message: unknown = Array.isArray(messages) ? messages[0] : undefined;
    if (step === undefined || typeof message !== "string") continue;
    if (!first || step < first.step) first = { step, message };
  }
  return first;
}
