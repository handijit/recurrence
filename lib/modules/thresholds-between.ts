import {
  lastStep,
  readReading,
  stepAbove,
  thresholdOf,
} from "../helpers/meter.helper";
import { readLimit, readOptions } from "../helpers/options.helper";
import { resolveMeter } from "../helpers/resolve-rule.helper";
import type { MeterRule, MeterThreshold } from "../types";

/** Options of `thresholdsBetween`. */
type ThresholdsOptions = {
  /** At most this many thresholds, the lowest, 1 to 10 000. Default 1 000. */
  limit?: number;
};

const SOURCE = "thresholdsBetween";
const DEFAULT_LIMIT = 1_000;
const MAX_LIMIT = 10_000;

/**
 * The thresholds a meter passed from one reading to the next: above `after`, at `upTo` or
 * below, lowest first, at most `limit`. A reading that jumped over several thresholds (a meter
 * read after a long time) yields each, with its stable key. Throws a `RecurrenceError` for an
 * invalid rule.
 */
const thresholdsBetween = (
  rule: MeterRule,
  after: number,
  upTo: number,
  options?: ThresholdsOptions
): MeterThreshold[] => {
  const { limit } = readOptions(options, SOURCE);
  const max = readLimit(limit, DEFAULT_LIMIT, MAX_LIMIT, SOURCE);
  const from = readReading(after, SOURCE, "after");
  const to = readReading(upTo, SOURCE, "upTo");
  const resolved = resolveMeter(rule, SOURCE);
  const found: MeterThreshold[] = [];
  const last = Math.min(lastStep(resolved), stepAbove(resolved, to) - 1);
  for (
    let step = stepAbove(resolved, from);
    step <= last && found.length < max;
    step += 1
  ) {
    found.push(thresholdOf(resolved, step));
  }
  return found;
};

export type { ThresholdsOptions };
export default thresholdsBetween;
