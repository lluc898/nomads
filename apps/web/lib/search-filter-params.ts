import {
  searchTripParamsSchema,
  type TripFilterName,
} from "@viajeroshub/shared";

/** Nombre de cada filtro en la URL de /buscar (en español, como `origen`). */
export const filterUrlNames: Record<TripFilterName, string> = {
  minBudget: "precioMin",
  maxBudget: "precioMax",
  minParticipants: "integrantesMin",
  maxParticipants: "integrantesMax",
  minCapacity: "cupoMin",
  maxCapacity: "cupoMax",
  unlimitedCapacity: "sinLimite",
  minAvailableSpots: "plazasMin",
  includeExpired: "expirados",
};

export function searchFilterRemovalHref(
  params: Record<string, string | string[] | undefined>,
  filter: TripFilterName,
) {
  const query = new URLSearchParams();
  for (const [name, raw] of Object.entries(params)) {
    if (name === filterUrlNames[filter] || raw === undefined) continue;
    for (const value of Array.isArray(raw) ? raw : [raw]) {
      query.append(name, value);
    }
  }
  return query.size ? `/buscar?${query}` : "/buscar";
}

/**
 * Separa los filtros de la URL: `values` usa los nombres de la API y
 * `urlParams` los de la página. Ignora los vacíos y se queda con el primero si
 * un parámetro se repite.
 */
export function readFilterParams(
  params: Record<string, string | string[] | undefined>,
) {
  const values: Partial<Record<TripFilterName, string>> = {};
  const urlParams: Record<string, string> = {};
  let invalid = false;
  for (const [name, urlName] of Object.entries(filterUrlNames)) {
    const raw = params[urlName];
    if (Array.isArray(raw) && raw.length > 1) {
      invalid = true;
      continue;
    }
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value) continue;
    values[name as TripFilterName] = value;
    urlParams[urlName] = value;
  }
  return { values, urlParams, invalid };
}

const searchUrlNames = {
  origin: "origen",
  destination: "destino",
  departureDate: "departureDate",
  returnDate: "returnDate",
  flexibleMonth: "flexibleMonth",
} as const;

/** Keeps only single, valid search values so malformed URLs never reach SQL. */
export function readSearchParams(
  params: Record<string, string | string[] | undefined>,
) {
  const input: Record<string, string | undefined> = {};
  let invalid = false;
  for (const [field, urlName] of Object.entries(searchUrlNames)) {
    const raw = params[urlName];
    if (Array.isArray(raw)) {
      if (raw.length > 1) invalid = true;
      input[field] = raw.length === 1 ? raw[0] : undefined;
    } else {
      input[field] = raw;
    }
  }

  let parsed = searchTripParamsSchema.safeParse(input);
  while (!parsed.success) {
    invalid = true;
    const fields = new Set(
      parsed.error.issues
        .map((issue) => issue.path[0])
        .filter((field): field is string => typeof field === "string"),
    );
    if (fields.size === 0) break;
    // Drop invalid fields and retry so independent valid filters can still apply.
    for (const field of fields) delete input[field];
    parsed = searchTripParamsSchema.safeParse(input);
  }

  const values = parsed.success
    ? (Object.fromEntries(
        Object.entries(parsed.data).filter(([, value]) => value !== undefined),
      ) as typeof parsed.data)
    : {};
  const urlParams: Record<string, string> = {};
  for (const [field, urlName] of Object.entries(searchUrlNames)) {
    const value = values[field as keyof typeof values];
    if (value) urlParams[urlName] = value;
  }

  for (const [label, locationField] of [
    ["origenLabel", "origin"],
    ["destinoLabel", "destination"],
  ] as const) {
    const raw = params[label];
    const value = Array.isArray(raw)
      ? raw.length === 1
        ? raw[0]
        : undefined
      : raw;
    if (Array.isArray(raw) && raw.length > 1) invalid = true;
    if (value && value.length <= 200 && values[locationField] !== undefined) {
      urlParams[label] = value;
    }
  }

  return { values, urlParams, invalid };
}
