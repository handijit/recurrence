import { DAY_NAMES, getDaysInMonth, MONTH_NAMES } from "@handijitcom/date";
import { formatDateTr, formatLira } from "@handijitcom/tr";

import { DESCRIPTION_TEXTS as T } from "../constants/texts.constants";
import { partsOf, weekdayOf } from "../helpers/calendar-day.helper";
import type {
  CalendarDay,
  CalendarRule,
  IsoWeekday,
  MeterRule,
  MonthDay,
  NonBusinessDay,
  NthWeekday,
  RecurrenceRule,
} from "../types";
import parseRule from "./parse-rule";

// Turkish attaches the case ending to a number as it is read aloud, so "on the 15th" is
// "15'inde" and "on the 6th" "6'sında": the ending follows the last word's vowel and whether it
// ends in a vowel (possessive "-(s)I" and locative "-dA" together). The word is that of the last
// digit, or of the tens for 10, 20 and 30.
const DAY_ENDINGS: Readonly<Record<number, string>> = {
  1: "inde", // bir
  2: "sinde", // iki
  3: "ünde", // üç
  4: "ünde", // dört
  5: "inde", // beş
  6: "sında", // altı
  7: "sinde", // yedi
  8: "inde", // sekiz
  9: "unda", // dokuz
  10: "unda", // on
  20: "sinde", // yirmi
  30: "unda", // otuz
};

// The locative of each month's name ("in March": "Mart'ta"), by its last sound.
const MONTH_LOCATIVES = [
  "ta", // Ocak
  "ta", // Şubat
  "ta", // Mart
  "da", // Nisan
  "ta", // Mayıs
  "da", // Haziran
  "da", // Temmuz
  "ta", // Ağustos
  "de", // Eylül
  "de", // Ekim
  "da", // Kasım
  "ta", // Aralık
] as const;

const DEFAULT_WEEKEND: readonly IsoWeekday[] = [6, 7];

/** "15'inde", "6'sında", "30'unda": a day of the month with its ending. */
const dayWithEnding = (day: number): string =>
  `${day}'${DAY_ENDINGS[day % 10 === 0 ? day : day % 10] as string}`;

const dayName = (weekday: IsoWeekday): string =>
  DAY_NAMES[weekday - 1] as string;
const monthName = (month: number): string => MONTH_NAMES[month - 1] as string;

/**
 * A calendar day as Turkish writes it: "2026-11-12" → "12.11.2026". @handijitcom/tr writes an
 * instant on Türkiye's clock (UTC+03:00), so the day's UTC midnight is that same day there.
 */
const dottedDay = (day: CalendarDay): string =>
  formatDateTr(Date.parse(`${day}T00:00:00Z`));

/**
 * A whole number with Turkish thousands separators: 10000 → "10.000". @handijitcom/tr owns Turkish
 * number writing and groups whole lira that way; a reading is at most 10^15, so in kuruş it stays
 * an exact integer.
 */
const groupDigits = (value: number): string =>
  formatLira(value * 100, { symbol: false, fraction: false });

/** "A", "A ve B", "A, B ve C". */
const joinList = (items: readonly string[]): string =>
  items.length === 1
    ? (items[0] as string)
    : `${items.slice(0, -1).join(", ")} ${T.and} ${items.at(-1) as string}`;

/** "15'inde ve son gününde": the month days a month repeats on. */
const monthDaysPhrase = (monthDays: readonly MonthDay[]): string =>
  joinList(
    monthDays.map((day) => (day === "last" ? T.lastDay : dayWithEnding(day)))
  );

/** "ilk Pazartesi günü". */
const nthPhrase = ({ nth, weekday }: NthWeekday): string =>
  `${T.ordinals[nth]} ${dayName(weekday)} ${T.day}`;

const weeklyPhrase = (rule: CalendarRule, interval: number): string => {
  const weekdays = rule.weekdays ?? [weekdayOf(rule.start)];
  const head = interval === 1 ? T.everyWeek : T.everyNWeeks(interval);
  return `${head} ${joinList(weekdays.map(dayName))} ${weekdays.length === 1 ? T.day : T.days}`;
};

const monthlyPhrase = (rule: CalendarRule, interval: number): string => {
  const head = interval === 1 ? T.everyMonth : T.everyNMonths(interval);
  if (rule.nthWeekday !== undefined) {
    return `${head} ${nthPhrase(rule.nthWeekday)}`;
  }
  const monthDays = rule.monthDays ?? [partsOf(rule.start).day];
  // The 29th to the 31st are missing from some months, where the rule takes the last day.
  const note = monthDays.some((day) => day !== "last" && day >= 29)
    ? ` ${T.shortMonths}`
    : "";
  return `${head} ${monthDaysPhrase(monthDays)}${note}`;
};

const yearlyPhrase = (rule: CalendarRule, interval: number): string => {
  const start = partsOf(rule.start);
  const month = rule.month ?? start.month;
  const head = interval === 1 ? T.everyYear : T.everyNYears(interval);
  if (rule.nthWeekday !== undefined) {
    return `${head} ${T.ofMonth(monthName(month))} ${nthPhrase(rule.nthWeekday)}`;
  }
  // A day the month never has (31 April) always falls on its last day, and reads so. The longest
  // the month gets is its length in a leap year.
  const longest = getDaysInMonth(2024, month);
  const monthDays = [
    ...new Set(
      (rule.monthDays ?? [start.day]).map((day) =>
        day !== "last" && day > longest ? "last" : day
      )
    ),
  ];
  const note = month === 2 && monthDays.includes(29) ? ` ${T.leapDay}` : "";
  const [only] = monthDays;
  if (monthDays.length === 1 && only !== "last") {
    // "29 Ekim'de": a single date reads as one.
    return `${head} ${only} ${monthName(month)}'${MONTH_LOCATIVES[month - 1] as string}${note}`;
  }
  return `${head} ${T.ofMonth(monthName(month))} ${monthDaysPhrase(monthDays)}${note}`;
};

/** "hafta sonuna ya da resmî tatile denk gelirse sonraki iş gününe alınır". */
const nonBusinessPhrase = ({
  action,
  weekend = DEFAULT_WEEKEND,
  halfDays,
}: NonBusinessDay): string => {
  const isDefault =
    weekend.length === DEFAULT_WEEKEND.length &&
    weekend.every((day, index) => day === DEFAULT_WEEKEND[index]);
  let days: string;
  if (weekend.length === 0) {
    days = T.holidayOnly;
  } else {
    const names = weekend.map(dayName);
    const weekendWords = isDefault
      ? T.weekend
      : names.length === 1
        ? T.weekendDay(names[0] as string)
        : T.weekendDays(joinList(names));
    days = T.weekendOrHoliday(weekendWords);
  }
  const phrase = T[action](days);
  return halfDays === "holiday" ? `${phrase}, ${T.eveHoliday}` : phrase;
};

const FREQUENCY_PHRASES = {
  daily: (_rule: CalendarRule, interval: number): string =>
    interval === 1 ? T.everyDay : T.everyNDays(interval),
  weekly: weeklyPhrase,
  monthly: monthlyPhrase,
  yearly: yearlyPhrase,
} as const;

const describeCalendar = (rule: CalendarRule): string => {
  const parts = [FREQUENCY_PHRASES[rule.frequency](rule, rule.interval ?? 1)];
  if (rule.time !== undefined) parts.push(T.time(rule.time));
  parts.push(T.from(dottedDay(rule.start)));
  if (rule.end !== undefined) {
    parts.push(
      "count" in rule.end
        ? T.times(rule.end.count)
        : T.until(dottedDay(rule.end.until))
    );
  }
  if (rule.nonBusinessDay !== undefined) {
    parts.push(nonBusinessPhrase(rule.nonBusinessDay));
  }
  if (rule.except !== undefined) parts.push(T.except(rule.except.length));
  return parts.join(", ");
};

const describeMeter = (rule: MeterRule): string => {
  const parts = [T.meterEvery[rule.meter](groupDigits(rule.every))];
  if (rule.start > 0) {
    parts.push(T.meterFrom[rule.meter](groupDigits(rule.start)));
  }
  if (rule.end !== undefined) {
    parts.push(
      "count" in rule.end
        ? T.times(rule.end.count)
        : T.meterUntil[rule.meter](groupDigits(rule.end.until))
    );
  }
  return parts.join(", ");
};

/**
 * The rule in a Turkish sentence for a list or a form's summary: "Her ayın 15'inde, saat 09:00,
 * 12.11.2026 tarihinden başlayarak, 12 kez, hafta sonuna ya da resmî tatile denk gelirse sonraki
 * iş gününe alınır". Throws a `RecurrenceError` for an invalid rule.
 */
const describeRule = (rule: RecurrenceRule): string => {
  const parsed = parseRule(rule);
  return "meter" in parsed ? describeMeter(parsed) : describeCalendar(parsed);
};

export default describeRule;
