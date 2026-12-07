// Sustituye a `@/lib/database`: los handlers usan la base en memoria del test.
import type { Database } from "@viajeroshub/database";

let current: Database | undefined;

export function setDatabase(database: Database | undefined) {
  current = database;
}

export function getDatabase() {
  if (!current) throw new Error("Llama a setupTestWorld() en el test.");
  return current;
}
