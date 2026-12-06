const inFlight = new Map<string, Promise<unknown>>();

export function debouncedFetch<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const pending = load().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, pending);
  return pending;
}
