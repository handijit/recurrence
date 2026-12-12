import { describe, expect, test } from "vitest";

import { isRecurrenceError, RecurrenceError } from "../lib/index";

describe("RecurrenceError", () => {
  test("should carry its name, code and a frozen copy of its issues", () => {
    const issues = [
      { path: "interval", code: "INVALID_INTERVAL", message: "x" },
    ] as const;
    const error = new RecurrenceError("Tekrar aralığı", "INVALID_RULE", issues);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("RecurrenceError");
    expect(error.message).toBe("Tekrar aralığı");
    expect(error.code).toBe("INVALID_RULE");
    expect(error.issues).toEqual(issues);
    expect(error.issues).not.toBe(issues);
    expect(Object.isFrozen(error.issues)).toBe(true);
    expect(new RecurrenceError("x", "OUTSIDE_HOLIDAY_CALENDAR").issues).toEqual(
      []
    );
  });
});

describe("isRecurrenceError", () => {
  test("should know an error of this package, also one from another copy or realm", () => {
    expect(isRecurrenceError(new RecurrenceError("x", "INVALID_RULE"))).toBe(
      true
    );
    const lookAlike = Object.assign(new Error("x"), {
      name: "RecurrenceError",
      code: "OUTSIDE_HOLIDAY_CALENDAR",
      issues: [],
    });
    expect(isRecurrenceError(lookAlike)).toBe(true);
  });

  test("should refuse anything else", () => {
    const base = {
      name: "RecurrenceError",
      message: "x",
      code: "INVALID_RULE",
      issues: [],
    };
    for (const value of [
      null,
      undefined,
      "RecurrenceError",
      new Error("x"),
      { ...base, name: "Error" },
      { ...base, message: 1 },
      { ...base, code: "OTHER" },
      { ...base, code: 1 },
      { ...base, issues: {} },
    ]) {
      expect(isRecurrenceError(value)).toBe(false);
    }
  });

  test("should answer false for a getter or a proxy that throws", () => {
    const throwing = Object.defineProperty({}, "name", {
      enumerable: true,
      get: () => {
        throw new Error("boom");
      },
    });
    const proxy = new Proxy(
      {},
      {
        get: () => {
          throw new Error("boom");
        },
      }
    );
    expect(isRecurrenceError(throwing)).toBe(false);
    expect(isRecurrenceError(proxy)).toBe(false);
  });
});
