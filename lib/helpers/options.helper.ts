/**
 * Reads a `limit` option: a whole number from 1 to `max`, `fallback` when absent. Anything else
 * is a programmer's error naming `source`.
 */
const readLimit = (
  limit: unknown,
  fallback: number,
  max: number,
  source: string
): number => {
  if (limit === undefined) return fallback;
  if (
    typeof limit !== "number" ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > max
  ) {
    throw new RangeError(
      `${source}: expected limit as a whole number from 1 to ${max}, received ${String(limit)}`
    );
  }
  return limit;
};

/** Reads an options argument: undefined or an object. */
const readOptions = <T extends object>(
  options: T | undefined,
  source: string
): Partial<T> => {
  if (options === undefined) return {};
  if (typeof options !== "object" || options === null) {
    throw new TypeError(`${source}: expected options as an object`);
  }
  return options;
};

export { readLimit, readOptions };
