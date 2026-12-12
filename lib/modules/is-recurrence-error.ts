import type RecurrenceError from "../core/RecurrenceError";

const CODES: ReadonlySet<unknown> = new Set([
  "INVALID_RULE",
  "OUTSIDE_HOLIDAY_CALENDAR",
]);

/**
 * True for a `RecurrenceError`, also one from another copy of the package or another realm,
 * where `instanceof` cannot see it: read by its name and code.
 */
const isRecurrenceError = (value: unknown): value is RecurrenceError => {
  if (typeof value !== "object" || value === null) return false;
  try {
    const { name, message, code, issues } = value as Record<string, unknown>;
    return (
      name === "RecurrenceError" &&
      typeof message === "string" &&
      CODES.has(code) &&
      Array.isArray(issues)
    );
  } catch {
    // A getter or a proxy trap that throws: not an error this package made.
    return false;
  }
};

export default isRecurrenceError;
