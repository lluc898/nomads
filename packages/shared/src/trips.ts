import { z } from "zod";

import { originLocationIdSchema, selectedLocationIdSchema } from "./locations";
import { type ValidationErrorCode } from "./validation-errors";

export const tripVisibilitySchema = z.enum(["public", "private"]);
export const tripStatusSchema = z.enum([
  "draft",
  "published",
  "closed",
  "archived",
]);

export const tripLinkTypeSchema = z.enum(["flight", "accommodation"]);
export const tripMembershipStatusSchema = z.enum([
  "none",
  "owner",
  "pending",
  "approved",
  "rejected",
  "expired",
  "left",
]);
export const tripJoinReviewSchema = z.object({
  action: z.enum(["accept", "reject"]),
});
export const tripJoinReviewResultSchema = z.object({
  status: z.enum(["approved", "rejected"]),
});
export const tripJoinRequestIdSchema = z.uuid();

export const tripLinkInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  type: tripLinkTypeSchema,
  url: z
    .url()
    .max(2_000)
    .refine(
      (value) => {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      },
      {
        message: "trip_link_https_required" satisfies ValidationErrorCode,
      },
    ),
});

const supportedYear = (value: string) => {
  const year = Number(value.slice(0, 4));
  return year >= 1900 && year <= 2100;
};

export const isoDateSchema = z.iso.date().refine(supportedYear);
export const isoMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .refine(supportedYear);

const optionalSearchParam = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    schema.optional(),
  );

/** Validates the independently optional fields accepted by trip search. */
export const searchTripParamsSchema = z
  .object({
    origin: optionalSearchParam(originLocationIdSchema),
    destination: optionalSearchParam(selectedLocationIdSchema),
    departureDate: optionalSearchParam(isoDateSchema),
    returnDate: optionalSearchParam(isoDateSchema),
    flexibleMonth: optionalSearchParam(isoMonthSchema),
  })
  .superRefine(({ departureDate, returnDate }, context) => {
    if (
      departureDate !== undefined &&
      returnDate !== undefined &&
      returnDate < departureDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["returnDate"],
        message: "trip_return_before_departure" satisfies ValidationErrorCode,
      });
    }
  });

export const tripDateSelectionSchema = z.discriminatedUnion("dateMode", [
  z
    .object({
      dateMode: z.literal("exact"),
      departureDate: isoDateSchema,
      returnDate: isoDateSchema,
    })
    .refine(({ departureDate, returnDate }) => returnDate >= departureDate, {
      message: "trip_return_before_departure" satisfies ValidationErrorCode,
      path: ["returnDate"],
    }),
  z.object({
    dateMode: z.literal("flexible"),
    flexibleMonth: isoMonthSchema,
  }),
]);

export const searchTripsSchema = searchTripParamsSchema;

export const createTripInputSchema = z
  .object({
    origin: originLocationIdSchema,
    destination: originLocationIdSchema,
    departureDate: isoDateSchema,
    returnDate: isoDateSchema,
    description: z.string().trim().max(3_000).default(""),
    visibility: tripVisibilitySchema.default("public"),
    budget: z
      .number()
      .finite()
      .positive()
      .max(1_000_000)
      .nullable()
      .default(null),
    maxParticipants: z.number().int().min(2).max(50).nullable().default(null),
    links: z.array(tripLinkInputSchema).max(20).default([]),
  })
  .refine(({ departureDate, returnDate }) => returnDate >= departureDate, {
    message: "trip_return_before_departure" satisfies ValidationErrorCode,
    path: ["returnDate"],
  })
  .refine(({ origin, destination }) => origin !== destination, {
    message: "trip_origin_equals_destination" satisfies ValidationErrorCode,
    path: ["destination"],
  });

export const createdTripSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
});

const destinationImageSchema = z.object({
  url: z.url(),
  alt: z.string().min(1),
  author: z.string().min(1),
  license: z.string().min(1),
  sourceUrl: z.url(),
  licenseUrl: z.url().nullable(),
});

const tripViewerRoleSchema = z.enum(["owner", "member", "pending"]);

export const tripCardSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  status: tripStatusSchema,
  origin: z.string().min(1),
  destination: z.string().min(1),
  dateLabel: z.string().min(1),
  priceFrom: z.number().nonnegative().nullable(),
  currency: z.string().length(3),
  availablePlaces: z.number().int().nonnegative().nullable(),
  visibility: tripVisibilitySchema,
  viewerRole: tripViewerRoleSchema.optional(),
  tags: z.array(z.string()),
  creator: z.object({
    name: z.string().min(1),
    initials: z.string().min(1).max(3),
  }),
  publishedLabel: z.string().min(1),
  tone: z.enum(["sea", "sunset", "forest"]),
  destinationImage: destinationImageSchema.nullable(),
});

export const tripCardPageSchema = z.object({
  items: z.array(tripCardSchema),
  nextCursor: z.string().min(1).nullable(),
  total: z.number().int().nonnegative().nullable(),
});

export const tripDetailSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  status: tripStatusSchema,
  origin: z.string().min(1),
  destination: z.string().min(1),
  destinationImage: destinationImageSchema.nullable(),
  departureDate: isoDateSchema,
  returnDate: isoDateSchema,
  returnDateIsPast: z.boolean().default(false),
  description: z.string(),
  visibility: tripVisibilitySchema,
  budget: z.number().nonnegative().nullable(),
  currency: z.string().length(3),
  maxParticipants: z.number().int().min(2).nullable(),
  availablePlaces: z.number().int().nonnegative().nullable(),
  isFull: z.boolean(),
  canViewPrivateContent: z.boolean(),
  viewerMembershipStatus: tripMembershipStatusSchema,
  viewerJoinAvailableAt: z.iso.datetime().nullable().default(null),
  creator: z
    .object({
      name: z.string().nullable(),
      username: z.string().nullable(),
    })
    .nullable(),
  links: z.array(
    z.object({
      id: z.uuid(),
      name: z.string().min(1),
      type: tripLinkTypeSchema,
      href: z.string().startsWith("/go/"),
    }),
  ),
  participants: z.array(
    z.object({
      userId: z.uuid(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      image: z.string().nullable(),
      role: z.enum(["owner", "participant"]),
    }),
  ),
  pendingRequests: z.array(
    z.object({
      id: z.uuid(),
      userId: z.uuid(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      image: z.string().nullable(),
      requestedAt: z.iso.datetime(),
    }),
  ),
});

export const tripJoinResultSchema = z.object({
  status: z.enum(["pending", "approved"]),
});

export const tripLifecycleResultSchema = z.object({
  status: z.enum(["archived", "left"]),
});

export type SearchTripsInput = z.infer<typeof searchTripsSchema>;
export type SearchTripParams = z.infer<typeof searchTripParamsSchema>;
export type TripDateSelection = z.infer<typeof tripDateSelectionSchema>;
export type TripViewerRole = z.infer<typeof tripViewerRoleSchema>;
export type TripCard = z.infer<typeof tripCardSchema>;
export type TripCardPage = z.infer<typeof tripCardPageSchema>;
export type TripDetail = z.infer<typeof tripDetailSchema>;
export type TripMembershipStatus = z.infer<typeof tripMembershipStatusSchema>;
export type TripJoinResult = z.infer<typeof tripJoinResultSchema>;
export type TripLifecycleResult = z.infer<typeof tripLifecycleResultSchema>;
export type TripJoinReview = z.infer<typeof tripJoinReviewSchema>;
export type TripJoinReviewResult = z.infer<typeof tripJoinReviewResultSchema>;
export type CreateTripInput = z.infer<typeof createTripInputSchema>;
export type CreatedTrip = z.infer<typeof createdTripSchema>;
export type TripLinkInput = z.infer<typeof tripLinkInputSchema>;
