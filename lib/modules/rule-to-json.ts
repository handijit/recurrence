import type { RecurrenceRule } from "../types";
import parseRule from "./parse-rule";

/** Writes a rule as the JSON text its owner stores: checked, canonical, the same text for equal rules. */
const ruleToJson = (rule: RecurrenceRule): string =>
  JSON.stringify(parseRule(rule));

export default ruleToJson;
