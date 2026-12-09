// Solo para tests: no se exporta desde el índice del paquete.
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type { Database } from "./client";
import * as schema from "./schema";

export { eq, sql } from "drizzle-orm";

/** PostgreSQL en memoria con las migraciones reales aplicadas. */
export async function createTestDatabase() {
  const client = new PGlite({ extensions: { pg_trgm } });
  const database = drizzle(client, { schema });
  await migrate(database, {
    migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)),
  });

  // Las consultas usan dos detalles de postgres-js que PGlite no comparte:
  // `execute` devuelve las filas directamente y el cliente tiene `notify`.
  // (`listen` sí tiene la misma forma en los dos.)
  const execute = database.execute.bind(database);
  Object.assign(database, {
    execute: async (query: Parameters<typeof execute>[0]) =>
      (await execute(query)).rows,
  });
  Object.assign(client, {
    notify: async (channel: string, payload: string) => {
      await client.query("select pg_notify($1, $2)", [channel, payload]);
    },
  });

  return {
    database: database as unknown as Database,
    /** Vuelve a ejecutar una migración de datos sobre las filas del test. */
    runMigration: async (tag: string) => {
      const file = new URL(`../drizzle/${tag}.sql`, import.meta.url);
      await client.exec(await readFile(file, "utf8"));
    },
    close: () => client.close(),
  };
}
