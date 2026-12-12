import {
  checkSnapshot,
  notAnObject,
  snapshotOf,
} from "../helpers/rule-check.helper";
import type { RuleIssue } from "../types";

/**
 * Checks a stored or edited rule and lists every field that fails, with a Turkish sentence for
 * the form; an empty list means the rule is valid. The rule is read as its JSON (what its owner
 * stores): a field set to undefined is left out. Never throws: a value JSON cannot write (a
 * cycle, a getter or a proxy that throws) is one issue.
 */
const checkRule = (value: unknown): RuleIssue[] => {
  const snapshot = snapshotOf(value);
  return snapshot === null ? notAnObject() : checkSnapshot(snapshot.value);
};

export default checkRule;
