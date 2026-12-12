import { describe, expect, test } from "vitest";

import { isRecurrenceError, nextThreshold } from "../lib/index";
import type { MeterRule } from "../lib/index";

// Service every 10 000 km, counted from 5 000 km: 15 000, 25 000, 35 000 …
const service: MeterRule = {
  schema: 1,
  meter: "km",
  every: 10_000,
  start: 5_000,
};

describe("nextThreshold", () => {
  test("should give the first threshold above the reading, with its stable key", () => {
    expect(nextThreshold(service, 0)).toEqual({
      key: "km:15000",
      reading: 15_000,
    });
    expect(nextThreshold(service, 5_000)).toEqual({
      key: "km:15000",
      reading: 15_000,
    });
    expect(nextThreshold(service, 14_999)?.reading).toBe(15_000);
    // At a threshold, the next one: that one is due now.
    expect(nextThreshold(service, 15_000)?.reading).toBe(25_000);
    expect(nextThreshold(service, 1_000_000_000_000_000)?.reading).toBe(
      1_000_000_000_005_000
    );
    expect(Object.isFrozen(nextThreshold(service, 0))).toBe(true);
    expect(
      nextThreshold({ schema: 1, meter: "hour", every: 250, start: 0 }, 260)
    ).toEqual({
      key: "hour:500",
      reading: 500,
    });
  });

  test("should give null once the rule has ended", () => {
    const counted: MeterRule = { ...service, end: { count: 2 } };
    expect(nextThreshold(counted, 15_000)?.reading).toBe(25_000);
    expect(nextThreshold(counted, 25_000)).toBeNull();
    const until: MeterRule = { ...service, end: { until: 34_999 } };
    expect(nextThreshold(until, 15_000)?.reading).toBe(25_000);
    expect(nextThreshold(until, 25_000)).toBeNull();
  });

  test("should read -0 as 0", () => {
    expect(
      nextThreshold({ schema: 1, meter: "reading", every: 1, start: 0 }, -0)
    ).toEqual({
      key: "reading:1",
      reading: 1,
    });
  });

  test("should refuse a bad reading as a programmer's error and a bad rule as a RecurrenceError", () => {
    expect(() => nextThreshold(service, "1" as unknown as number)).toThrow(
      new TypeError(
        "nextThreshold: expected reading as a number, received string"
      )
    );
    expect(() => nextThreshold(service, null as unknown as number)).toThrow(
      new TypeError(
        "nextThreshold: expected reading as a number, received null"
      )
    );
    for (const reading of [
      -1,
      1.5,
      Number.NaN,
      1_000_000_000_000_001,
      Number.POSITIVE_INFINITY,
    ]) {
      expect(() => nextThreshold(service, reading)).toThrow(
        new RangeError(
          `nextThreshold: expected reading as a whole number from 0 to 1000000000000000, received ${String(reading)}`
        )
      );
    }
    expect(() =>
      nextThreshold(
        {
          schema: 1,
          frequency: "daily",
          start: "2027-01-01",
        } as unknown as MeterRule,
        0
      )
    ).toThrow(
      new TypeError(
        "nextThreshold: expected a meter rule (one with a meter), received a calendar rule"
      )
    );
    let error: unknown;
    try {
      nextThreshold({ ...service, every: 0 }, 0);
    } catch (caught) {
      error = caught;
    }
    expect(isRecurrenceError(error) && error.issues[0]?.code).toBe(
      "INVALID_EVERY"
    );
  });
});
