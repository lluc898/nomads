import { describe, expect, it } from "vitest";

import { readFilterParams, readSearchParams } from "./search-filter-params";

describe("lectura de parámetros de búsqueda web", () => {
  it("descarta parámetros de búsqueda malformados y conserva los válidos", () => {
    const result = readSearchParams({
      origen: "country:invalid",
      destino: "anywhere",
      departureDate: "2027-02-29",
      returnDate: "2027-03-01",
      destinoLabel: "Cualquier lugar",
    });
    expect(result).toEqual({
      values: { destination: "anywhere", returnDate: "2027-03-01" },
      urlParams: {
        destino: "anywhere",
        returnDate: "2027-03-01",
        destinoLabel: "Cualquier lugar",
      },
      invalid: true,
    });
  });

  it("descarta valores repetidos en vez de elegir uno arbitrariamente", () => {
    expect(readSearchParams({ origen: ["country:ES", "country:IT"] })).toEqual({
      values: {},
      urlParams: {},
      invalid: true,
    });
    expect(readFilterParams({ precioMin: ["10", "20"] })).toEqual({
      values: {},
      urlParams: {},
      invalid: true,
    });
  });

  it("quita la vuelta anterior a la ida y marca el aviso", () => {
    expect(
      readSearchParams({
        departureDate: "2027-06-11",
        returnDate: "2027-06-10",
      }),
    ).toEqual({
      values: { departureDate: "2027-06-11" },
      urlParams: { departureDate: "2027-06-11" },
      invalid: true,
    });
  });

  it.each([
    { departureDate: "0000-01-01" },
    { flexibleMonth: "0000-01" },
    { origen: "airport:99999999999" },
  ])("descarta filtros no admitidos y marca el aviso: %o", (params) => {
    expect(readSearchParams(params)).toEqual({
      values: {},
      urlParams: {},
      invalid: true,
    });
  });
});
