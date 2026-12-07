-- Finalizar un viaje marcaba como `expired` (con acceso) también las solicitudes
-- sin responder. Pasan a `rejected` solo las que se puede demostrar que seguían
-- pendientes: el aviso de solicitud al creador sigue enlazado (aceptar o
-- rechazar lo desenlaza) y no hay rastro posterior de aceptación ni de actividad.
-- `status::text` evita usar un valor de enum añadido en esta misma transacción.
UPDATE "trip_participants" AS p
SET "status" = 'rejected'
FROM "trips" AS t
WHERE t."id" = p."trip_id"
  AND t."status" = 'archived'
  AND p."status"::text = 'expired'
  AND EXISTS (
    SELECT 1 FROM "notifications" AS n
    WHERE n."join_request_id" = p."id" AND n."type" = 'join_request'
  )
  AND NOT EXISTS (
    SELECT 1 FROM "notifications" AS n
    WHERE n."user_id" = p."user_id"
      AND n."trip_id" = p."trip_id"
      AND n."type" = 'join_accepted'
      AND n."created_at" >= p."requested_at"
  )
  AND NOT EXISTS (
    SELECT 1 FROM "messages" AS m
    INNER JOIN "conversations" AS c ON c."id" = m."conversation_id"
    WHERE c."trip_id" = p."trip_id"
      AND m."sender_id" = p."user_id"
      AND m."created_at" >= p."requested_at"
  );
