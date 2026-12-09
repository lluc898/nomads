import {
  createPublishedTrip,
  trips,
  TripCreationRateLimitError,
  type Database,
} from "@viajeroshub/database";
import { eq } from "@viajeroshub/database/testing";
import { describe, expect, it, vi } from "vitest";

import { people, setupTestWorld } from "@/test/api-helpers";

vi.mock("@/auth", () => import("@/test/mocks/auth"));
vi.mock("@/lib/database", () => import("@/test/mocks/database"));

const world = setupTestWorld();
const newTrip = {
  origin: "country:ES",
  destination: "country:IT",
  departureDate: "2099-06-01",
  returnDate: "2099-06-05",
  description: "Nuevo",
  visibility: "public" as const,
  budget: null,
  maxParticipants: null,
  links: [],
};

describe("trip creation quota", () => {
  it("serializes concurrent creations at 10/day and counts inside the transaction", async () => {
    const database = world.database();
    const creatorId = people.outsider.id;
    await database.insert(trips).values(
      Array.from({ length: 9 }, (_, index) => ({
        creatorId,
        title: `Existing ${index}`,
        slug: `existing-${index}`,
        description: "Existing",
      })),
    );

    const countObservedInTransaction = { value: false };
    const instrumentedDatabase = instrumentTransactionTripSelects(
      database,
      countObservedInTransaction,
    );
    const results = await Promise.allSettled([
      createPublishedTrip(instrumentedDatabase, creatorId, newTrip, {
        maxPerDay: 10,
      }),
      createPublishedTrip(instrumentedDatabase, creatorId, newTrip, {
        maxPerDay: 10,
      }),
    ]);

    expect(countObservedInTransaction.value).toBe(true);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.status).toBe("rejected");
    if (rejected?.status === "rejected") {
      expect(rejected.reason).toBeInstanceOf(TripCreationRateLimitError);
      expect(rejected.reason.retryAfter).toBeGreaterThan(0);
    }
    const createdTrips = await database
      .select()
      .from(trips)
      .where(eq(trips.creatorId, creatorId));
    expect(createdTrips).toHaveLength(10);
  });
});

function instrumentTransactionTripSelects(
  database: Database,
  observed: { value: boolean },
): Database {
  return new Proxy(database, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (property !== "transaction" || typeof value !== "function") {
        return typeof value === "function" ? value.bind(target) : value;
      }
      return (callback: (transaction: unknown) => unknown) =>
        Reflect.apply(value, target, [
          (transaction: object) =>
            callback(
              new Proxy(transaction, {
                get(
                  transactionTarget,
                  transactionProperty,
                  transactionReceiver,
                ) {
                  const transactionValue = Reflect.get(
                    transactionTarget,
                    transactionProperty,
                    transactionReceiver,
                  );
                  if (
                    transactionProperty !== "select" ||
                    typeof transactionValue !== "function"
                  ) {
                    return typeof transactionValue === "function"
                      ? transactionValue.bind(transactionTarget)
                      : transactionValue;
                  }
                  return (...args: unknown[]) => {
                    const builder = Reflect.apply(
                      transactionValue,
                      transactionTarget,
                      args,
                    );
                    return new Proxy(builder as object, {
                      get(builderTarget, builderProperty, builderReceiver) {
                        const builderValue = Reflect.get(
                          builderTarget,
                          builderProperty,
                          builderReceiver,
                        );
                        if (
                          builderProperty === "from" &&
                          typeof builderValue === "function"
                        ) {
                          return (table: unknown) => {
                            if (table === trips) observed.value = true;
                            return Reflect.apply(builderValue, builderTarget, [
                              table,
                            ]);
                          };
                        }
                        return typeof builderValue === "function"
                          ? builderValue.bind(builderTarget)
                          : builderValue;
                      },
                    });
                  };
                },
              }),
            ),
        ]);
    },
  });
}
