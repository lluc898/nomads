import {
  tripFilterNames,
  tripFiltersSchema,
  type TripFilterName,
  type TripFilters,
} from "@viajeroshub/shared";

/** Lo que hay escrito en el panel: texto, y "true" en los interruptores. */
export type TripFilterDraft = Partial<Record<TripFilterName, string>>;

type ParsedDraft =
  | { success: true; draft: TripFilterDraft; filters: TripFilters }
  | { success: false; error: "number" | "range" };

/**
 * Valida el panel con el mismo esquema que la API. `draft` y `filters` solo
 * conservan los filtros activos.
 */
export function parseTripFilterDraft(input: TripFilterDraft): ParsedDraft {
  const draft: TripFilterDraft = {};
  for (const name of tripFilterNames) {
    // Los teclados decimales de muchos idiomas escriben coma.
    const value = input[name]?.trim().replace(",", ".");
    if (value && value !== "false") draft[name] = value;
  }
  const parsed = tripFiltersSchema.safeParse(draft);
  if (!parsed.success) {
    // Las reglas entre campos son `custom`; el resto, formato de un número.
    const badNumber = parsed.error.issues.some(
      (issue) => issue.code !== "custom",
    );
    return { success: false, error: badNumber ? "number" : "range" };
  }
  const filters = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  ) as TripFilters;
  return { success: true, draft, filters };
}

export function countActiveTripFilters(draft: TripFilterDraft) {
  return Object.keys(draft).length;
}
