import RecurrenceError from "../core/RecurrenceError";
import { normalizeRule } from "../helpers/normalize-rule.helper";
import { checkSnapshot, snapshotOf } from "../helpers/rule-check.helper";
import type { RecurrenceRule } from "../types";

/**
 * Checks a rule and returns it in its canonical form: a new, frozen object with the fields in a
 * fixed order and its lists sorted without repeats, so equal rules are written alike. Throws a
 * `RecurrenceError` (`INVALID_RULE`, every issue in `issues`, the first one's sentence as the
 * message) when the rule fails `checkRule`.
 */
const parseRule = (value: unknown): RecurrenceRule => {
  // One reading of the value: the snapshot is checked and the snapshot is normalized.
  const snapshot = snapshotOf(value);
  const issues = checkSnapshot(snapshot?.value);
  const [first] = issues;
  if (first !== undefined) {
    throw new RecurrenceError(first.message, "INVALID_RULE", issues);
  }
  return normalizeRule((snapshot as { readonly value: RecurrenceRule }).value);
};

export default parseRule;
