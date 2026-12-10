import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const databaseRoot = fileURLToPath(
  new URL("../../../../packages/database/", import.meta.url),
);

describe("legacy trip places removal", () => {
  it("does not define geo_places or legacy place columns in the schema", async () => {
    const schema = await readFile(`${databaseRoot}src/schema.ts`, "utf8");

    expect(schema).not.toMatch(/pgTable\("geo_places"/);
    expect(schema).not.toMatch(/originPlaceId:\s*uuid\("origin_place_id"/);
    expect(schema).not.toMatch(
      /destinationPlaceId:\s*uuid\("destination_place_id"/,
    );
  });

  it("drops only the legacy foreign keys, columns, and table idempotently", async () => {
    const migration = await readFile(
      `${databaseRoot}drizzle/0020_breezy_machine_man.sql`,
      "utf8",
    );
    const statements = migration
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean);

    expect(statements).toEqual([
      'ALTER TABLE "trips" DROP CONSTRAINT IF EXISTS "trips_origin_place_id_geo_places_id_fk";',
      'ALTER TABLE "trips" DROP CONSTRAINT IF EXISTS "trips_destination_place_id_geo_places_id_fk";',
      'ALTER TABLE "trips" DROP COLUMN IF EXISTS "origin_place_id";',
      'ALTER TABLE "trips" DROP COLUMN IF EXISTS "destination_place_id";',
      'DROP TABLE IF EXISTS "geo_places";',
    ]);
  });
});
