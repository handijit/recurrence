import { ISSUE_TEXTS } from "../constants/texts.constants";
import RecurrenceError from "../core/RecurrenceError";
import type { RecurrenceRule } from "../types";
import parseRule from "./parse-rule";

/**
 * Reads a rule from the JSON text its owner stored. Throws a `RecurrenceError` (`INVALID_RULE`)
 * when the text is not JSON or the rule fails `checkRule`.
 */
const ruleFromJson = (text: string): RecurrenceRule => {
  if (typeof text !== "string") {
    throw new TypeError(
      `ruleFromJson: expected the stored JSON text, received ${text === null ? "null" : typeof text}`
    );
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new RecurrenceError(ISSUE_TEXTS.NOT_JSON, "INVALID_RULE", [
      { path: "", code: "NOT_JSON", message: ISSUE_TEXTS.NOT_JSON },
    ]);
  }
  return parseRule(value);
};

export default ruleFromJson;
