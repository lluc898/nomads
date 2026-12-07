// Sustituye a `@/auth`: la sesión web la decide cada test.
import { vi } from "vitest";

type TestSession = {
  user: { id: string; name: string; email: string; image: string | null };
} | null;

export const auth = vi.fn<() => Promise<TestSession>>(async () => null);
