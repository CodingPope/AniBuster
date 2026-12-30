/** A value saved in this browser, as an external store, so React can read it without an effect. */
export function createLocalStore<Value>(key: string, parse: (json: string | null) => Value) {
  const listeners = new Set<() => void>();
  let current: { value: Value } | undefined;

  function read(): Value {
    try {
      return parse(localStorage.getItem(key));
    } catch {
      return parse(null); // storage is blocked, for example in private browsing
    }
  }

  return {
    get(): Value {
      return (current ??= { value: read() }).value;
    },
    set(value: Value): void {
      current = { value };
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // It still works for this visit, it just won't be remembered.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
