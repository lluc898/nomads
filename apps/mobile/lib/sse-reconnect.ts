import { getHttpStatus } from "./auth-session";

const INITIAL_RETRY_MS = 3_000;
const MAX_RETRY_MS = 60_000;

export function startSseReconnect(options: {
  connect: (onConnected: () => void) => Promise<void>;
  signal: AbortSignal;
  onUnauthorized: () => Promise<void>;
  schedule?: typeof setTimeout;
  cancel?: typeof clearTimeout;
}) {
  const schedule = options.schedule ?? setTimeout;
  const cancel = options.cancel ?? clearTimeout;
  let retryMs = INITIAL_RETRY_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const stop = () => {
    stopped = true;
    if (timer !== undefined) cancel(timer);
    timer = undefined;
  };
  const onAbort = () => stop();
  options.signal.addEventListener("abort", onAbort, { once: true });

  const connect = () => {
    if (stopped || options.signal.aborted) return;
    void options
      .connect(() => {
        retryMs = INITIAL_RETRY_MS;
      })
      .catch((error: unknown) => {
        if (stopped || options.signal.aborted) return;
        if (getHttpStatus(error) === 401) {
          stop();
          void options.onUnauthorized();
          return;
        }
        const delay = retryMs;
        retryMs = Math.min(retryMs * 2, MAX_RETRY_MS);
        timer = schedule(connect, delay);
      });
  };

  connect();
  return () => {
    stop();
    options.signal.removeEventListener("abort", onAbort);
  };
}
