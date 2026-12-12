import type {
  CalendarRule,
  MeterRule,
  MonthDay,
  NonBusinessDay,
  RecurrenceRule,
} from "../types";

// A checked rule rebuilt in its canonical form: a new, frozen object with the fields in a fixed
// order and its lists sorted without repeats, so equal rules are written alike.

const sortedUnique = <T extends number | string>(
  list: readonly T[],
  order: (a: T, b: T) => number
): T[] => [...new Set(list)].sort(order);

const byNumber = (a: number, b: number): number => a - b;
// Month days ascending, "last" after every number.
const byMonthDay = (a: MonthDay, b: MonthDay): number =>
  (a === "last" ? 32 : a) - (b === "last" ? 32 : b);

const freeze = <T extends object>(value: T): T => Object.freeze(value);

/** A checked end as its one field. */
const endOf = <E extends { count: number } | { until: unknown }>(end: E): E =>
  freeze("count" in end ? { count: end.count } : { until: end.until }) as E;

const normalizeNonBusinessDay = (value: NonBusinessDay): NonBusinessDay =>
  freeze({
    action: value.action,
    ...(value.weekend === undefined
      ? {}
      : { weekend: freeze(sortedUnique(value.weekend, byNumber)) }),
    ...(value.halfDays === undefined ? {} : { halfDays: value.halfDays }),
  });

const normalizeCalendar = (rule: CalendarRule): CalendarRule =>
  freeze({
    schema: 1,
    frequency: rule.frequency,
    ...(rule.interval === undefined ? {} : { interval: rule.interval }),
    start: rule.start,
    ...(rule.time === undefined ? {} : { time: rule.time }),
    ...(rule.weekdays === undefined
      ? {}
      : { weekdays: freeze(sortedUnique(rule.weekdays, byNumber)) }),
    ...(rule.monthDays === undefined
      ? {}
      : { monthDays: freeze(sortedUnique(rule.monthDays, byMonthDay)) }),
    ...(rule.nthWeekday === undefined
      ? {}
      : {
          nthWeekday: freeze({
            nth: rule.nthWeekday.nth,
            weekday: rule.nthWeekday.weekday,
          }),
        }),
    ...(rule.month === undefined ? {} : { month: rule.month }),
    ...(rule.end === undefined ? {} : { end: endOf(rule.end) }),
    ...(rule.except === undefined
      ? {}
      : // "YYYY-MM-DD" sorts by its text.
        { except: freeze([...new Set(rule.except)].sort()) }),
    ...(rule.nonBusinessDay === undefined
      ? {}
      : { nonBusinessDay: normalizeNonBusinessDay(rule.nonBusinessDay) }),
  });

const normalizeMeter = (rule: MeterRule): MeterRule =>
  freeze({
    schema: 1,
    meter: rule.meter,
    every: rule.every,
    start: rule.start,
    ...(rule.end === undefined ? {} : { end: endOf(rule.end) }),
  });

/** A checked rule (a JSON snapshot that passed `checkSnapshot`) in its canonical form. */
const normalizeRule = (rule: RecurrenceRule): RecurrenceRule =>
  "meter" in rule ? normalizeMeter(rule) : normalizeCalendar(rule);

export { normalizeRule };
