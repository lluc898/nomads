import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const databaseRoot = fileURLToPath(
  new URL("../../../../packages/database/", import.meta.url),
);

describe("airport indexes for trips", () => {
  it("declares simple origin and destination airport indexes in the schema", async () => {
    const schema = await readFile(`${databaseRoot}src/schema.ts`, "utf8");

    expect(schema).toMatch(
      /index\("trips_origin_airport_idx"\)\.on\(trip\.originAirportId\)/,
    );
    expect(schema).toMatch(
      /index\("trips_destination_airport_idx"\)\.on\(trip\.destinationAirportId\)/,
    );
  });

  it("creates only the two airport indexes in migration 0019", async () => {
    const migration = await readFile(
      `${databaseRoot}drizzle/0019_empty_dark_phoenix.sql`,
      "utf8",
    );
    const statements = migration
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean);

    expect(statements).toEqual([
      'CREATE INDEX "trips_origin_airport_idx" ON "trips" USING btree ("origin_airport_id");',
      'CREATE INDEX "trips_destination_airport_idx" ON "trips" USING btree ("destination_airport_id");',
    ]);
  });
});
