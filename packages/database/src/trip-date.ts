import { sql, type SQLWrapper } from "drizzle-orm";

/**
 * A trip has passed once its return date is before today's date in Madrid.
 * Keep this PostgreSQL expression shared by listing, joining, and chat writes.
 */
export function tripReturnDateIsPast(returnDate: SQLWrapper) {
  // Use Europe/Madrid so the product's trip day changes at local midnight.
  return sql<boolean>`${returnDate} < (now() at time zone 'Europe/Madrid')::date`;
}
