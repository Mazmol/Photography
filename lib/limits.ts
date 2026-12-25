// Counters live in memory: right for one local process. On serverless hosting each
// instance has its own copy, so move these to shared storage before going live.
type Counter = { key: string; count: number };
const g = globalThis as unknown as { __limits?: Record<string, Counter> };
const store = (g.__limits ??= {});

/** Counts one use of `name` within `period`; false once `max` is passed. */
export function take(name: string, period: string, max: number) {
  const c = store[name]?.key === period ? store[name] : (store[name] = { key: period, count: 0 });
  if (c.count >= max) return false;
  c.count++;
  return true;
}
/** True once `max` uses have been counted, without counting one. */
export const spent = (name: string, period: string, max: number) => store[name]?.key === period && store[name].count >= max;
export const today = () => new Date().toISOString().slice(0, 10);
export const quarterHour = () => String(Math.floor(Date.now() / 900_000));
