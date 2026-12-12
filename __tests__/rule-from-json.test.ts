import { describe, expect, test } from "vitest";

import { ruleFromJson, ruleToJson } from "../lib/index";
import type { RecurrenceRule } from "../lib/index";

const catchError = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("expected a throw");
};

describe("ruleFromJson", () => {
  test("should read what ruleToJson wrote", () => {
    const rule: RecurrenceRule = {
      schema: 1,
      frequency: "monthly",
      start: "2027-01-31",
      monthDays: ["last"],
      nonBusinessDay: { action: "backward" },
    };
    expect(ruleFromJson(ruleToJson(rule))).toEqual(rule);
    expect(
      ruleFromJson('{"start":0,"every":7,"meter":"hour","schema":1}')
    ).toEqual({
      schema: 1,
      meter: "hour",
      every: 7,
      start: 0,
    });
  });

  test("should refuse text that is not JSON as NOT_JSON", () => {
    const message =
      "Tekrar kuralı okunamadı: kayıtlı metin geçerli JSON değil.";
    expect(catchError(() => ruleFromJson("{"))).toMatchObject({
      name: "RecurrenceError",
      code: "INVALID_RULE",
      message,
      issues: [{ path: "", code: "NOT_JSON", message }],
    });
  });

  test("should refuse JSON that is not a valid rule", () => {
    for (const text of [
      "null",
      "[]",
      '"rule"',
      '{"schema":2,"meter":"km","every":1,"start":0}',
    ]) {
      expect(catchError(() => ruleFromJson(text))).toMatchObject({
        code: "INVALID_RULE",
      });
    }
  });

  test("should refuse a value that is not text as a programmer's error", () => {
    expect(() => ruleFromJson(null as unknown as string)).toThrow(
      new TypeError(
        "ruleFromJson: expected the stored JSON text, received null"
      )
    );
    expect(() => ruleFromJson({} as unknown as string)).toThrow(
      new TypeError(
        "ruleFromJson: expected the stored JSON text, received object"
      )
    );
  });
});
