ALTER TABLE "trips" DROP CONSTRAINT IF EXISTS "trips_origin_place_id_geo_places_id_fk";
--> statement-breakpoint
ALTER TABLE "trips" DROP CONSTRAINT IF EXISTS "trips_destination_place_id_geo_places_id_fk";
--> statement-breakpoint
ALTER TABLE "trips" DROP COLUMN IF EXISTS "origin_place_id";
--> statement-breakpoint
ALTER TABLE "trips" DROP COLUMN IF EXISTS "destination_place_id";
--> statement-breakpoint
DROP TABLE IF EXISTS "geo_places";
