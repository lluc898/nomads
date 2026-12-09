export const SESSION_KEY = "viajeroshub.mobile-session";

export type UnauthorizedHandler = {
  handle: () => Promise<void>;
  reset: () => void;
};

export function createUnauthorizedHandler(options: {
  clearLocalSession: () => Promise<void>;
  setSignedOut: () => void;
  notifySessionExpired: () => void;
}): UnauthorizedHandler {
  let handling: Promise<void> | null = null;

  return {
    handle() {
      if (handling) return handling;
      options.setSignedOut();
      options.notifySessionExpired();
      handling = options.clearLocalSession();
      return handling;
    },
    reset() {
      handling = null;
    },
  };
}

export async function withUnauthorized<T>(
  request: () => Promise<T>,
  onUnauthorized: () => Promise<void>,
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (getHttpStatus(error) === 401) await onUnauthorized();
    throw error;
  }
}

export function getHttpStatus(error: unknown): number | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  )
    return error.status;
  return undefined;
}
