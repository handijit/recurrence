import { describe, expect, test } from "vitest";

import { thresholdsBetween } from "../lib/index";
import type { MeterRule } from "../lib/index";

const service: MeterRule = {
  schema: 1,
  meter: "km",
  every: 10_000,
  start: 5_000,
};
const readings = (list: readonly { reading: number }[]): number[] =>
  list.map(({ reading }) => reading);

describe("thresholdsBetween", () => {
  test("should give every threshold above after and at upTo or below, lowest first", () => {
    expect(thresholdsBetween(service, 0, 45_000)).toEqual([
      { key: "km:15000", reading: 15_000 },
      { key: "km:25000", reading: 25_000 },
      { key: "km:35000", reading: 35_000 },
      { key: "km:45000", reading: 45_000 },
    ]);
    expect(readings(thresholdsBetween(service, 15_000, 44_999))).toEqual([
      25_000, 35_000,
    ]);
    expect(thresholdsBetween(service, 15_000, 24_999)).toEqual([]);
  });

  test("should give nothing for a reading that went back or stayed, or stays below the first", () => {
    expect(thresholdsBetween(service, 40_000, 20_000)).toEqual([]);
    expect(thresholdsBetween(service, 20_000, 20_000)).toEqual([]);
    expect(thresholdsBetween(service, 0, 4_000)).toEqual([]);
  });

  test("should stop at the rule's end", () => {
    expect(
      readings(
        thresholdsBetween({ ...service, end: { count: 2 } }, 0, 1_000_000)
      )
    ).toEqual([15_000, 25_000]);
    expect(
      readings(
        thresholdsBetween({ ...service, end: { until: 35_000 } }, 0, 1_000_000)
      )
    ).toEqual([15_000, 25_000, 35_000]);
  });

  test("should keep the lowest, at most limit of them", () => {
    const step: MeterRule = { schema: 1, meter: "reading", every: 1, start: 0 };
    expect(thresholdsBetween(step, 0, 100_000)).toHaveLength(1_000);
    expect(
      readings(thresholdsBetween(step, 10, 100_000, { limit: 2 }))
    ).toEqual([11, 12]);
    expect(thresholdsBetween(step, 0, 100_000, { limit: 10_000 })).toHaveLength(
      10_000
    );
  });

  test("should refuse bad readings and options as programmer's errors", () => {
    expect(() => thresholdsBetween(service, -1, 5)).toThrow(
      new RangeError(
        "thresholdsBetween: expected after as a whole number from 0 to 1000000000000000, received -1"
      )
    );
    expect(() =>
      thresholdsBetween(service, 0, undefined as unknown as number)
    ).toThrow(
      new TypeError(
        "thresholdsBetween: expected upTo as a number, received undefined"
      )
    );
    for (const limit of [0, 10_001, 1.5, "5"]) {
      expect(() =>
        thresholdsBetween(service, 0, 5, { limit: limit as number })
      ).toThrow(
        new RangeError(
          `thresholdsBetween: expected limit as a whole number from 1 to 10000, received ${String(limit)}`
        )
      );
    }
    expect(() =>
      thresholdsBetween(service, 0, 5, 5 as unknown as undefined)
    ).toThrow(
      new TypeError("thresholdsBetween: expected options as an object")
    );
  });
});
