import {
  lastStep,
  readReading,
  stepAbove,
  thresholdOf,
} from "../helpers/meter.helper";
import { resolveMeter } from "../helpers/resolve-rule.helper";
import type { MeterRule, MeterThreshold } from "../types";

const SOURCE = "nextThreshold";

/**
 * The first threshold above a reading: the service a vehicle at `reading` km has next. After a
 * service done at `reading`, the plan that counts from the service is the rule with `start` set
 * to that reading. Null when the rule has ended. Throws a `RecurrenceError` for an invalid rule.
 */
const nextThreshold = (
  rule: MeterRule,
  reading: number
): MeterThreshold | null => {
  const value = readReading(reading, SOURCE, "reading");
  const resolved = resolveMeter(rule, SOURCE);
  const step = stepAbove(resolved, value);
  return step > lastStep(resolved) ? null : thresholdOf(resolved, step);
};

export default nextThreshold;
