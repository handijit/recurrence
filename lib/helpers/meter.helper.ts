import type { MeterThreshold } from "../types";
import type { ResolvedMeter } from "./resolve-rule.helper";

/** The largest reading the meter functions take: far above any odometer, still exact in a double. */
const MAX_READING_ARGUMENT = 1_000_000_000_000_000;

/** Checks a reading argument: a whole number from 0; throws a programmer's error naming `source`. */
const readReading = (value: unknown, source: string, name: string): number => {
  if (typeof value !== "number") {
    throw new TypeError(
      `${source}: expected ${name} as a number, received ${value === null ? "null" : typeof value}`
    );
  }
  if (!Number.isInteger(value) || value < 0 || value > MAX_READING_ARGUMENT) {
    throw new RangeError(
      `${source}: expected ${name} as a whole number from 0 to ${MAX_READING_ARGUMENT}, received ${String(value)}`
    );
  }
  // `+ 0` turns -0 into 0.
  return value + 0;
};

/** The step number of the first threshold above `reading`: 1 for a reading below the first one. */
const stepAbove = (rule: ResolvedMeter, reading: number): number =>
  reading < rule.start
    ? 1
    : Math.floor((reading - rule.start) / rule.every) + 1;

/** The last step the rule has, or Infinity when it never ends. */
const lastStep = (rule: ResolvedMeter): number => {
  if (rule.count !== null) return rule.count;
  if (rule.until !== null)
    return Math.floor((rule.until - rule.start) / rule.every);
  return Number.POSITIVE_INFINITY;
};

/** The threshold of a step. */
const thresholdOf = (rule: ResolvedMeter, step: number): MeterThreshold => {
  const reading = rule.start + step * rule.every;
  return Object.freeze({ key: `${rule.unit}:${reading}`, reading });
};

export { lastStep, readReading, stepAbove, thresholdOf };
