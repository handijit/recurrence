import { describe, expect, test } from "vitest";

import { describeRule, isRecurrenceError } from "../lib/index";
import type { CalendarRule, RecurrenceRule } from "../lib/index";

const calendar = (fields: Partial<CalendarRule>): CalendarRule =>
  ({
    schema: 1,
    frequency: "daily",
    start: "2026-11-12",
    ...fields,
  }) as CalendarRule;

const FROM = "12.11.2026 tarihinden başlayarak";

describe("describeRule: calendar rules", () => {
  test.each<[Partial<CalendarRule>, string]>([
    [{}, `Her gün, ${FROM}`],
    [{ interval: 3, time: "09:00" }, `3 günde bir, saat 09:00, ${FROM}`],
    [{ frequency: "weekly" }, `Her hafta Perşembe günü, ${FROM}`],
    [
      { frequency: "weekly", interval: 2, weekdays: [5, 1, 3] },
      `2 haftada bir Pazartesi, Çarşamba ve Cuma günleri, ${FROM}`,
    ],
    [
      { frequency: "weekly", weekdays: [2, 4] },
      `Her hafta Salı ve Perşembe günleri, ${FROM}`,
    ],
    [
      { frequency: "monthly", interval: 3, monthDays: ["last", 15, 1] },
      `3 ayda bir, ayın 1'inde, 15'inde ve son gününde, ${FROM}`,
    ],
    [
      { frequency: "monthly", monthDays: [31] },
      `Her ayın 31'inde (bu günü olmayan aylarda ayın son gününde), ${FROM}`,
    ],
    [
      { frequency: "monthly", start: "2026-11-30" },
      "Her ayın 30'unda (bu günü olmayan aylarda ayın son gününde), 30.11.2026 tarihinden başlayarak",
    ],
    [
      { frequency: "monthly", monthDays: ["last"] },
      `Her ayın son gününde, ${FROM}`,
    ],
    [
      { frequency: "monthly", nthWeekday: { nth: -1, weekday: 5 } },
      `Her ayın son Cuma günü, ${FROM}`,
    ],
    [
      { frequency: "monthly", interval: 2, nthWeekday: { nth: 1, weekday: 1 } },
      `2 ayda bir, ayın ilk Pazartesi günü, ${FROM}`,
    ],
    [
      { frequency: "yearly", start: "2026-10-29" },
      "Her yıl 29 Ekim'de, 29.10.2026 tarihinden başlayarak",
    ],
    [
      {
        frequency: "yearly",
        interval: 2,
        month: 3,
        nthWeekday: { nth: -1, weekday: 7 },
      },
      `2 yılda bir, Mart ayının son Pazar günü, ${FROM}`,
    ],
    [
      { frequency: "yearly", month: 4, monthDays: [15, 31] },
      `Her yıl Nisan ayının 15'inde ve son gününde, ${FROM}`,
    ],
    [
      { frequency: "yearly", month: 4, monthDays: [31] },
      `Her yıl Nisan ayının son gününde, ${FROM}`,
    ],
    [
      { frequency: "yearly", month: 2, monthDays: [29] },
      `Her yıl 29 Şubat'ta (artık yıl olmayan yıllarda 28 Şubat'ta), ${FROM}`,
    ],
    [
      { frequency: "yearly", month: 2, monthDays: [1, 29, 30] },
      `Her yıl Şubat ayının 1'inde, 29'unda ve son gününde (artık yıl olmayan yıllarda 28 Şubat'ta), ${FROM}`,
    ],
    [
      { frequency: "yearly", interval: 3, month: 6, monthDays: [6] },
      `3 yılda bir, 6 Haziran'da, ${FROM}`,
    ],
  ])("%j", (fields, sentence) => {
    expect(describeRule(calendar(fields))).toBe(sentence);
  });

  test("should put each number's case ending as Turkish reads it aloud", () => {
    const endings = Array.from({ length: 31 }, (_, index) =>
      describeRule(calendar({ frequency: "monthly", monthDays: [index + 1] }))
        .split(",")[0]
        ?.replace("Her ayın ", "")
        .replace(" (bu günü olmayan aylarda ayın son gününde)", "")
    );
    expect(endings).toEqual([
      "1'inde",
      "2'sinde",
      "3'ünde",
      "4'ünde",
      "5'inde",
      "6'sında",
      "7'sinde",
      "8'inde",
      "9'unda",
      "10'unda",
      "11'inde",
      "12'sinde",
      "13'ünde",
      "14'ünde",
      "15'inde",
      "16'sında",
      "17'sinde",
      "18'inde",
      "19'unda",
      "20'sinde",
      "21'inde",
      "22'sinde",
      "23'ünde",
      "24'ünde",
      "25'inde",
      "26'sında",
      "27'sinde",
      "28'inde",
      "29'unda",
      "30'unda",
      "31'inde",
    ]);
  });

  test("should put every month's locative as Turkish reads it", () => {
    const months = Array.from(
      { length: 12 },
      (_, index) =>
        describeRule(
          calendar({ frequency: "yearly", month: index + 1, monthDays: [1] })
        ).split(",")[0]
    );
    expect(months).toEqual([
      "Her yıl 1 Ocak'ta",
      "Her yıl 1 Şubat'ta",
      "Her yıl 1 Mart'ta",
      "Her yıl 1 Nisan'da",
      "Her yıl 1 Mayıs'ta",
      "Her yıl 1 Haziran'da",
      "Her yıl 1 Temmuz'da",
      "Her yıl 1 Ağustos'ta",
      "Her yıl 1 Eylül'de",
      "Her yıl 1 Ekim'de",
      "Her yıl 1 Kasım'da",
      "Her yıl 1 Aralık'ta",
    ]);
  });

  test("should add the end, the holiday handling and the exclusions, in that order", () => {
    expect(
      describeRule(
        calendar({
          frequency: "monthly",
          monthDays: [15],
          time: "09:00",
          end: { count: 12 },
          nonBusinessDay: { action: "forward" },
        })
      )
    ).toBe(
      `Her ayın 15'inde, saat 09:00, ${FROM}, 12 kez, hafta sonuna ya da resmî tatile denk gelirse sonraki iş gününe alınır`
    );
    expect(
      describeRule(
        calendar({
          end: { until: "2027-01-31" },
          except: ["2026-12-31", "2026-12-25", "2026-12-31"],
          nonBusinessDay: { action: "skip", weekend: [] },
        })
      )
    ).toBe(
      `Her gün, ${FROM}, 31.01.2027 tarihine kadar, resmî tatile denk gelenler atlanır, 2 tarih hariç`
    );
  });

  test.each<[CalendarRule["nonBusinessDay"], string]>([
    [
      { action: "backward", weekend: [7], halfDays: "holiday" },
      "Pazar gününe ya da resmî tatile denk gelirse önceki iş gününe alınır, arife öğleden sonrası tatil sayılır",
    ],
    [
      { action: "forward", weekend: [6, 5] },
      "Cuma ve Cumartesi günlerine ya da resmî tatile denk gelirse sonraki iş gününe alınır",
    ],
    [
      { action: "skip", weekend: [7, 6], halfDays: "workday" },
      "hafta sonuna ya da resmî tatile denk gelenler atlanır",
    ],
    [
      { action: "skip", weekend: [1, 2, 3] },
      "Pazartesi, Salı ve Çarşamba günlerine ya da resmî tatile denk gelenler atlanır",
    ],
    [
      { action: "skip", weekend: [1, 7] },
      "Pazartesi ve Pazar günlerine ya da resmî tatile denk gelenler atlanır",
    ],
  ])("the weekend %j", (nonBusinessDay, phrase) => {
    expect(describeRule(calendar({ nonBusinessDay }))).toBe(
      `Her gün, ${FROM}, ${phrase}`
    );
  });
});

describe("describeRule: meter rules", () => {
  test.each<[RecurrenceRule, string]>([
    [
      { schema: 1, meter: "km", every: 10_000, start: 0 },
      "Her 10.000 km'de bir",
    ],
    [
      {
        schema: 1,
        meter: "km",
        every: 15_000,
        start: 125_000,
        end: { until: 1_000_000 },
      },
      "Her 15.000 km'de bir, 125.000 km'den başlayarak, 1.000.000 km'ye kadar",
    ],
    [
      { schema: 1, meter: "hour", every: 500, start: 1200, end: { count: 4 } },
      "Her 500 çalışma saatinde bir, 1.200 çalışma saatinden başlayarak, 4 kez",
    ],
    [
      { schema: 1, meter: "hour", every: 250, start: 0, end: { until: 5000 } },
      "Her 250 çalışma saatinde bir, 5.000 çalışma saatine kadar",
    ],
    [
      {
        schema: 1,
        meter: "reading",
        every: 100,
        start: 12_345,
        end: { until: 999_999_999_999 },
      },
      "Sayaç her 100 arttığında, sayaç 12.345 iken başlayarak, sayaç 999.999.999.999 olana kadar",
    ],
    [
      { schema: 1, meter: "reading", every: 1_000_000_000, start: 100_000 },
      "Sayaç her 1.000.000.000 arttığında, sayaç 100.000 iken başlayarak",
    ],
  ])("%j", (rule, sentence) => {
    expect(describeRule(rule)).toBe(sentence);
  });
});

describe("describeRule: invalid rules", () => {
  test("should throw the rule's RecurrenceError", () => {
    let error: unknown;
    try {
      describeRule(calendar({ interval: 0 }));
    } catch (caught) {
      error = caught;
    }
    expect(isRecurrenceError(error)).toBe(true);
    expect(error).toMatchObject({
      code: "INVALID_RULE",
      issues: [{ path: "interval", code: "INVALID_INTERVAL" }],
    });
  });
});
