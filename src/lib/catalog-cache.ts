// Keep just one public snapshot per warm server. Each request checks a small
// Firestore revision document so separate Vercel instances agree on freshness.
export function catalogCache<T>(load: () => Promise<T>, ttlMs = 60_000) {
  let current:
    { revision: string; expires: number; value: Promise<T> } | undefined;
  return (revision: string) => {
    const now = Date.now();
    if (current?.revision === revision && current.expires > now)
      return current.value;
    const value = load().catch((error: unknown) => {
      if (current?.value === value) current = undefined;
      throw error;
    });
    current = { revision, expires: now + ttlMs, value };
    return value;
  };
}
