import { and, eq, gt, lte } from "drizzle-orm";

import type { Database } from "./client";
import { mobileAuthCodes, mobileSessions, pushDevices, users } from "./schema";

export async function createMobileAuthCode(
  database: Database,
  input: {
    codeHash: string;
    userId: string;
    pkceChallenge: string;
    expiresAt: Date;
  },
) {
  await database.insert(mobileAuthCodes).values(input);
}

export async function exchangeMobileAuthCode(
  database: Database,
  input: {
    codeHash: string;
    pkceChallenge: string;
    tokenHash: string;
    sessionExpiresAt: Date;
  },
) {
  return database.transaction(async (transaction) => {
    const [authorizationCode] = await transaction
      .delete(mobileAuthCodes)
      .where(
        and(
          eq(mobileAuthCodes.codeHash, input.codeHash),
          eq(mobileAuthCodes.pkceChallenge, input.pkceChallenge),
          gt(mobileAuthCodes.expiresAt, new Date()),
        ),
      )
      .returning({ userId: mobileAuthCodes.userId });

    if (!authorizationCode) {
      return null;
    }

    await transaction.insert(mobileSessions).values({
      tokenHash: input.tokenHash,
      userId: authorizationCode.userId,
      expiresAt: input.sessionExpiresAt,
    });

    return authorizationCode.userId;
  });
}

export async function getUserByMobileSession(
  database: Database,
  tokenHash: string,
) {
  const [user] = await database
    .select({
      id: users.id,
      mobileSessionId: mobileSessions.id,
      name: users.name,
      email: users.email,
      image: users.image,
      username: users.username,
      instagramUrl: users.instagramUrl,
    })
    .from(mobileSessions)
    .innerJoin(users, eq(mobileSessions.userId, users.id))
    .where(
      and(
        eq(mobileSessions.tokenHash, tokenHash),
        gt(mobileSessions.expiresAt, new Date()),
      ),
    )
    .limit(1);

  return user ?? null;
}

export async function deleteMobileSession(
  database: Database,
  tokenHash: string,
) {
  await database
    .delete(mobileSessions)
    .where(eq(mobileSessions.tokenHash, tokenHash));
}

/**
 * Cierra todas las sesiones de la app de este usuario y le quita los
 * dispositivos de notificaciones (un móvil perdido no debe seguir recibiendo
 * avisos). Devuelve cuántas sesiones había.
 */
export async function deleteMobileSessionsForUser(
  database: Database,
  userId: string,
) {
  return database.transaction(async (transaction) => {
    const deleted = await transaction
      .delete(mobileSessions)
      .where(eq(mobileSessions.userId, userId))
      .returning({ id: mobileSessions.id });
    await transaction.delete(pushDevices).where(eq(pushDevices.userId, userId));
    return deleted.length;
  });
}

/** Borra solo lo que ya ha caducado: sesiones y códigos de acceso. */
export async function deleteExpiredMobileAuthData(database: Database) {
  const now = new Date();
  await database
    .delete(mobileSessions)
    .where(lte(mobileSessions.expiresAt, now));
  await database
    .delete(mobileAuthCodes)
    .where(lte(mobileAuthCodes.expiresAt, now));
}
