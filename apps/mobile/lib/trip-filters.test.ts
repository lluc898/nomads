import { createApiClient } from "@viajeroshub/api-client";
import { removeTripFilter, tripFilterNames } from "@viajeroshub/shared";
import { describe, expect, it, vi } from "vitest";

import { parseTripFilterDraft, type TripFilterDraft } from "./trip-filters";

const everything: TripFilterDraft = {
  minBudget: "100",
  maxBudget: "900,5",
  minParticipants: "1",
  maxParticipants: "4",
  minAvailableSpots: "2",
  unlimitedCapacity: "true",
  includeExpired: "true",
};

function parsed(draft: TripFilterDraft) {
  const result = parseTripFilterDraft(draft);
  if (!result.success) throw new Error(result.error);
  return result;
}

async function requestedParams(options: object) {
  const fetcher = vi.fn(async (_url: string) =>
    Response.json({ items: [], nextCursor: null, total: 0 }),
  );
  await createApiClient({
    baseUrl: "https://example.test/api",
    fetcher: fetcher as unknown as typeof fetch,
  }).listTrips(options);
  return Object.fromEntries(
    new URL(fetcher.mock.calls[0]![0]).searchParams.entries(),
  );
}

describe("filtros de búsqueda", () => {
  it("envía a la API los nombres de parámetro de cada filtro", async () => {
    const { filters } = parsed(everything);
    expect(await requestedParams({ locale: "es", ...filters })).toEqual({
      locale: "es",
      ...everything,
      maxBudget: "900.5",
    });
    const capacity = parsed({ minCapacity: "2", maxCapacity: "8" });
    expect(await requestedParams(capacity.filters)).toEqual({
      minCapacity: "2",
      maxCapacity: "8",
    });
    expect(
      new Set([...Object.keys(everything), ...Object.keys(capacity.filters)]),
    ).toEqual(new Set(tripFilterNames));
  });

  it("sin filtros no añade nada a la petición", async () => {
    const empty = parsed({
      minBudget: " ",
      maxCapacity: "",
      includeExpired: "false",
    });
    expect(empty).toMatchObject({ draft: {}, filters: {} });
    expect(await requestedParams({ limit: 10, ...empty.filters })).toEqual({
      limit: "10",
    });
  });

  it("conserva los demás filtros al quitar un límite desde los resultados", async () => {
    const { draft } = parsed(everything);
    const next = parsed(removeTripFilter(draft, "minBudget"));

    expect(await requestedParams(next.filters)).toEqual({
      maxBudget: "900.5",
      minParticipants: "1",
      maxParticipants: "4",
      minAvailableSpots: "2",
      unlimitedCapacity: "true",
      includeExpired: "true",
    });
  });

  it.each<[TripFilterDraft, "number" | "range"]>([
    [{ minBudget: "20", maxBudget: "10" }, "range"],
    [{ minParticipants: "3", maxParticipants: "2" }, "range"],
    [{ minCapacity: "9", maxCapacity: "3" }, "range"],
    [{ unlimitedCapacity: "true", minCapacity: "3" }, "range"],
    [{ minBudget: "-1" }, "number"],
    [{ minParticipants: "1.5" }, "number"],
    [{ minAvailableSpots: "dos" }, "number"],
  ])("rechaza %o", (draft, error) => {
    expect(parseTripFilterDraft(draft)).toEqual({ success: false, error });
  });
});
