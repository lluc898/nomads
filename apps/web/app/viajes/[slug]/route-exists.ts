import { cache } from "react";

import { hasViewableTripWithSlug as hasViewableTrip } from "@viajeroshub/database";

import { getDatabase } from "@/lib/database";

export const hasViewableTripWithSlug = cache(async (slug: string) => {
  return hasViewableTrip(getDatabase(), slug);
});
