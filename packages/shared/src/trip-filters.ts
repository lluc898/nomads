import { z } from "zod";

// Los formularios GET envían los campos vacíos como "": equivalen a no filtrar.
const optionalParam = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    schema.optional(),
  );

const amount = optionalParam(
  z
    .string()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, "Debe ser un importe no negativo.")
    .transform(Number),
);
const wholeNumber = optionalParam(
  z
    .string()
    .regex(/^\d{1,6}$/, "Debe ser un número entero no negativo.")
    .transform(Number),
);
const flag = optionalParam(
  z.enum(["true", "false"]).transform((value) => value === "true"),
);

const ranges = [
  ["minBudget", "maxBudget"],
  ["minParticipants", "maxParticipants"],
  ["minCapacity", "maxCapacity"],
] as const;

export const tripFiltersSchema = z
  .object({
    minBudget: amount,
    maxBudget: amount,
    /** Integrantes actuales, contando a quien creó el viaje. */
    minParticipants: wholeNumber,
    maxParticipants: wholeNumber,
    /** Máximo de participantes configurado en el viaje. */
    minCapacity: wholeNumber,
    maxCapacity: wholeNumber,
    /** Solo viajes sin máximo de participantes. */
    unlimitedCapacity: flag,
    minAvailableSpots: wholeNumber,
    includeExpired: flag,
  })
  .superRefine((filters, context) => {
    for (const [min, max] of ranges) {
      const from = filters[min];
      const to = filters[max];
      if (from !== undefined && to !== undefined && from > to) {
        context.addIssue({
          code: "custom",
          path: [min],
          message: "El mínimo no puede ser mayor que el máximo.",
        });
      }
    }
    if (
      filters.unlimitedCapacity &&
      (filters.minCapacity !== undefined || filters.maxCapacity !== undefined)
    ) {
      context.addIssue({
        code: "custom",
        path: ["unlimitedCapacity"],
        message: "«Sin límite» no se puede combinar con un rango de máximo.",
      });
    }
  });

export type TripFilters = z.infer<typeof tripFiltersSchema>;
export type TripFilterName = keyof TripFilters;

export const tripFilterNames = Object.keys(
  tripFiltersSchema.shape,
) as TripFilterName[];
