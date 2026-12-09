ALTER TABLE "messages" ADD COLUMN "system_action" text;--> statement-breakpoint
UPDATE "messages"
SET "system_action" = 'joined',
    "content" = left("content", length("content") - length(' se ha unido al grupo'))
WHERE "kind" = 'system'
  AND "system_action" IS NULL
  AND "content" LIKE '% se ha unido al grupo';
--> statement-breakpoint
UPDATE "messages"
SET "system_action" = 'left',
    "content" = left("content", length("content") - length(' ha abandonado el grupo'))
WHERE "kind" = 'system'
  AND "system_action" IS NULL
  AND "content" LIKE '% ha abandonado el grupo';
