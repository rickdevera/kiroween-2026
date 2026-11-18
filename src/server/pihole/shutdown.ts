/**
 * Copyright (c) 2025 Richard Devera. All rights reserved.
 * This file is part of kiroween-2026, a proprietary software product.
 * Unauthorized copying, distribution, or modification is strictly prohibited.
 */
/**
 * Ends the Pi-hole session when the process is asked to stop (SIGINT, SIGTERM).
 * Pi-hole v6 caps concurrent API sessions, so an unreleased session costs a seat.
 */
export interface LogoutTarget {
  logout(): Promise<void>;
}

export interface SignalSource {
  on(signal: "SIGINT" | "SIGTERM", handler: () => void): unknown;
}

/** Upper bound on logout, under tsx's 5 s kill window, so exit never hangs. */
export const LOGOUT_TIMEOUT_MS = 2000;
/**
 * Handlers stay registered (`on`). Under `tsx watch` Ctrl-C arrives twice (terminal process
 * group, then tsx relaying it). A `once` handler would leave the second signal to Node's
 * default action, which kills the process before DELETE /api/auth completes. The `done`
 * guard makes repeat signals no-ops.
 */
export function registerShutdown(
  client: LogoutTarget,
  source: SignalSource,
  exit: (code: number) => void,
  timeoutMs: number = LOGOUT_TIMEOUT_MS,
): void {
  let done = false;
  const handler = (): void => {
    if (done) return;
    done = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, timeoutMs);
    });
    void Promise.race([client.logout().catch(() => undefined), timeout]).then(() => {
      clearTimeout(timer);
      exit(0);
    });
  };
  source.on("SIGINT", handler);
  source.on("SIGTERM", handler);
}
