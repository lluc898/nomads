import { describe, expect, it } from "vitest";

import { getTripFilterChips, removeTripFilter } from "./trip-filter-chips";

describe("chips de filtros de búsqueda", () => {
  it("muestra cada límite por separado con su valor localizado", () => {
    expect(
      getTripFilterChips(
        {
          minBudget: 0,
          maxBudget: 500.5,
          minParticipants: 2,
          maxParticipants: 6,
          minCapacity: 4,
          maxCapacity: 10,
          minAvailableSpots: 2,
          includeExpired: true,
        },
        "es",
      ),
    ).toEqual([
      { name: "minBudget", label: "Precio (Mín.) 0" },
      { name: "maxBudget", label: "Precio (Máx.) 500,5" },
      { name: "minParticipants", label: "Integrantes actuales (Mín.) 2" },
      { name: "maxParticipants", label: "Integrantes actuales (Máx.) 6" },
      { name: "minCapacity", label: "Máximo de participantes (Mín.) 4" },
      { name: "maxCapacity", label: "Máximo de participantes (Máx.) 10" },
      { name: "minAvailableSpots", label: "Plazas disponibles (mínimo) 2" },
      { name: "includeExpired", label: "Incluir viajes expirados" },
    ]);
  });

  it("usa la etiqueta localizada de un interruptor activo y omite los inactivos", () => {
    expect(
      getTripFilterChips(
        { unlimitedCapacity: true, includeExpired: false },
        "en",
      ),
    ).toEqual([
      { name: "unlimitedCapacity", label: "Only trips with no limit" },
    ]);
    expect(getTripFilterChips({ unlimitedCapacity: false }, "es")).toEqual([]);
    expect(getTripFilterChips({}, "es")).toEqual([]);
  });

  it("quita una sola clave del borrador sin modificar el original", () => {
    const draft = Object.freeze({
      minBudget: "100",
      maxBudget: "500",
      includeExpired: "true",
    });

    expect(removeTripFilter(draft, "minBudget")).toStrictEqual({
      maxBudget: "500",
      includeExpired: "true",
    });
    expect(draft.minBudget).toBe("100");
  });
});
