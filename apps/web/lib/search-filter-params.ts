import type { TripFilterName } from "@viajeroshub/shared";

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
  for (const [name, urlName] of Object.entries(filterUrlNames)) {
    const raw = params[urlName];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value) continue;
    values[name as TripFilterName] = value;
    urlParams[urlName] = value;
  }
  return { values, urlParams };
}
