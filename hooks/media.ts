export const WIDE_SCREEN = "(min-width: 760px)";

export function matchesMedia(query: string): boolean {
  return window.matchMedia(query).matches;
}

export function prefersReducedMotion(): boolean {
  return matchesMedia("(prefers-reduced-motion: reduce)");
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Waits only when motion is allowed, so animation never slows anyone who opted out. */
export function pause(ms: number): Promise<void> {
  return wait(prefersReducedMotion() ? 0 : ms);
}

/** Resolves when the animation ends, including when it is cancelled. */
export async function finished(animation: Animation): Promise<void> {
  await animation.finished.catch(() => undefined);
}
