# @handijitcom/recurrence

[![npm](https://img.shields.io/npm/v/@handijitcom/recurrence)](https://www.npmjs.com/package/@handijitcom/recurrence)
[![downloads](https://img.shields.io/npm/dm/@handijitcom/recurrence)](https://www.npmjs.com/package/@handijitcom/recurrence)
[![license](https://img.shields.io/npm/l/@handijitcom/recurrence)](./LICENSE)

> Formerly `@handijit/recurrence` 0.1.2 (never published to npm). See
> [Migrating from @handijit/recurrence](#migrating-from-handijitrecurrence).

Recurrence rules for Han Dijit's desktop programs: the one place a reminder, an instalment plan, a
recurring transaction, a course timetable, a maintenance plan or a scheduled export works out when
something happens again. A rule is a small JSON value its owner keeps in its own table; this
package checks it, describes it in Turkish and turns it into occurrences in the company's time
zone, with Turkish public holidays skipped or moved to a business day.

- **Every shape the programs need**: every N days, weeks, months or years; weekdays; month days,
  the month's last day and its nth weekday; a count or an end date; excluded days; a time of day;
  meter thresholds (every 10 000 km, every 500 operating hours).
- **Turkish public holidays** from [`@handijitcom/tr-codes`][tr-codes] (Law 2429 and Diyanet's
  feast days): an occurrence on a weekend or a holiday is kept, skipped, or moved to the next or
  the previous business day, with the company's own weekend and the eves' half days.
- **Re-runnable generation**: every occurrence has a stable `key`, the same on every run, also
  when a holiday moves its day; `catchUp` hands back what fell due while the program was closed.
- **The company's clock**: days are calendar days (`YYYY-MM-DD`), times are wall-clock times
  (`HH:MM`) in the company's time zone (`Europe/Istanbul` by default), and every occurrence
  carries its instant in the data contract's UTC text.
- **A sentence for every rule**: "Her ayın son Cuma günü, saat 09:00, 01.01.2027 tarihinden
  başlayarak, 12 kez".
- **No tables, no I/O**: one pure entry for Electron's main, a renderer, a worker or Node. The day
  arithmetic and time zones are [`@handijitcom/date`][date]'s, the Turkish writing of dates and
  numbers [`@handijitcom/tr`][tr]'s and the holiday calendar [`@handijitcom/tr-codes`][tr-codes]'s;
  this package keeps no calendar or formatting of its own.
- **Checked against an independent reading**: 300 random rules compared day by day with a
  straightforward reference implementation on every test run.
- **563 tests, 100 % coverage** of statements, branches, functions and lines.
- **Size**: 19.15 kB gzip (unminified ESM, comments kept).

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [When to use it](#when-to-use-it)
- [The rule](#the-rule)
- [API reference](#api-reference)
- [Semantics](#semantics)
- [Guides](#guides)
- [Names in the specifications](#names-in-the-specifications)
- [Errors](#errors)
- [Bundle size](#bundle-size)
- [TypeScript](#typescript)
- [Migrating from @handijit/recurrence](#migrating-from-handijitrecurrence)
- [Contributing](#contributing)
- [Releasing](#releasing)
- [License](#license)

## Requirements

- Node.js 24 or later, or any Electron process or evergreen browser with full `Intl` time zone
  data.
- The peers [`@handijitcom/date`][date] `^1.0.0`, [`@handijitcom/tr`][tr] `^1.1.0` and
  [`@handijitcom/tr-codes`][tr-codes] `^1.0.0`.

## Installation

```sh
npm install @handijitcom/recurrence @handijitcom/date @handijitcom/tr-codes @handijitcom/tr
```

## Quick start

```ts
import {
  describeRule,
  nextOccurrence,
  occurrencesBetween,
  ruleFromJson,
  ruleToJson,
  type CalendarRule,
} from "@handijitcom/recurrence";

// Rent on the 1st of every month at 10:00; a weekend or a public holiday moves it to the next
// business day.
const rent: CalendarRule = {
  schema: 1,
  frequency: "monthly",
  start: "2027-01-01",
  time: "10:00",
  nonBusinessDay: { action: "forward" },
};

const stored = ruleToJson(rent); // the TEXT column of the owner's table
const rule = ruleFromJson(stored) as CalendarRule;

occurrencesBetween(rule, "2027-01-01", "2027-03-31").map((o) => o.date);
// ["2027-01-04", "2027-02-01", "2027-03-01"]: 1 January 2027 is a holiday (and a Friday)

nextOccurrence(rule, new Date("2027-01-04T08:00:00.000Z"))?.date; // "2027-02-01"

describeRule(rule);
// "Her ayın 1'inde, saat 10:00, 01.01.2027 tarihinden başlayarak, hafta sonuna ya da resmî
//  tatile denk gelirse sonraki iş gününe alınır"
```

## When to use it

Whenever a package or a program needs "again": `domain-reminder`'s date rules,
`domain-billing-schedule`'s instalments and recurring transactions, `domain-scheduling`'s
recurring appointments and sessions, `domain-asset`'s periodic maintenance (calendar and meter),
`domain-shift`'s rotas, `report`'s scheduled exports. The owner keeps the rule in its own table
and writes the occurrences it generates; this package keeps nothing.

Not for: business-day arithmetic on its own (`addBusinessDays` and friends are
`@handijitcom/tr-codes`'), date arithmetic (`@handijitcom/date`), running a timer (the program's
scheduler asks `catchUp` and `nextOccurrence` what to do and when).

## The rule

A rule is JSON. `schema` is the rule format (1); a rule repeats either on the calendar
(`frequency`) or on a meter (`meter`), never both. Fields a shape does not use are refused, so a
stored rule has one reading.

### Calendar rule (`CalendarRule`)

| Field            | Type                                            | Default                | Meaning                                                                                                    |
| ---------------- | ----------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `schema`         | `1`                                             | required               | The rule format.                                                                                           |
| `frequency`      | `"daily" \| "weekly" \| "monthly" \| "yearly"`  | required               | Every day, week, month or year.                                                                            |
| `interval`       | `1`–`999`                                       | `1`                    | Every how many of them.                                                                                    |
| `start`          | `"YYYY-MM-DD"` (1900–9998)                      | required               | The first day the rule may fall on; weeks, months and years are counted from here.                         |
| `time`           | `"HH:MM"`                                       | none (all day)         | The wall-clock time of every occurrence in the company's time zone.                                        |
| `weekdays`       | `(1–7)[]`, 1 Monday … 7 Sunday                  | the weekday of `start` | Weekly only.                                                                                               |
| `monthDays`      | `(1–31 \| "last")[]`                            | the day of `start`     | Monthly and yearly. A day the month lacks falls on its last day.                                           |
| `nthWeekday`     | `{ nth: 1–4 \| -1, weekday: 1–7 }`              | —                      | Monthly and yearly, instead of `monthDays`: the first to fourth, or the last (`-1`), weekday of the month. |
| `month`          | `1`–`12`                                        | the month of `start`   | Yearly only.                                                                                               |
| `end`            | `{ count: 1–10000 } \| { until: "YYYY-MM-DD" }` | never                  | How many occurrences happen, or the last planned day.                                                      |
| `except`         | `"YYYY-MM-DD"[]`, at most 1 000                 | none                   | Planned days that do not happen.                                                                           |
| `nonBusinessDay` | see below                                       | none: the day stays    | What happens to an occurrence planned on a weekend day or a public holiday.                                |

`nonBusinessDay`: `{ action: "skip" | "forward" | "backward", weekend?: (1–7)[], halfDays?: "workday" | "holiday" }`.
`weekend` defaults to Saturday and Sunday (`[6, 7]`); `[]` means public holidays only.
`halfDays: "holiday"` counts an eve (a holiday from 13:00, such as 28 October) as a day off.

### Meter rule (`MeterRule`)

| Field    | Type                                      | Default  | Meaning                                                                   |
| -------- | ----------------------------------------- | -------- | ------------------------------------------------------------------------- |
| `schema` | `1`                                       | required | The rule format.                                                          |
| `meter`  | `"km" \| "hour" \| "reading"`             | required | What the meter counts: kilometres, operating hours, any other counter.    |
| `every`  | `1`–`1 000 000 000`                       | required | The step between thresholds.                                              |
| `start`  | `0`–`1 000 000 000 000`                   | required | The reading the steps count from; the first threshold is `start + every`. |
| `end`    | `{ count: 1–10000 } \| { until: number }` | never    | How many thresholds, or the last reading one may have.                    |

Readings are whole numbers in the meter's unit; a meter with decimals is stored as a scaled
integer by its owner (data contract §4).

## API reference

Every function checks the rule it is given and throws a [`RecurrenceError`](#errors) when it is
invalid; a wrong argument type is a `TypeError`, a value out of range a `RangeError`.

### Rules

| Function             | Returns          | What it does                                                                                                                                                 |
| -------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `checkRule(value)`   | `RuleIssue[]`    | Every field that fails, each with its `path` (`"monthDays[2]"`, `"end.until"`), `code` and a Turkish `message` for the form. Empty when valid; never throws. |
| `parseRule(value)`   | `RecurrenceRule` | The rule checked and canonical: a new frozen object, fields in a fixed order, lists sorted without repeats.                                                  |
| `ruleToJson(rule)`   | `string`         | The JSON text the owner stores; equal rules give the same text.                                                                                              |
| `ruleFromJson(text)` | `RecurrenceRule` | The rule read back from that text; text that is not JSON is a `NOT_JSON` issue.                                                                              |
| `describeRule(rule)` | `string`         | The rule in a Turkish sentence.                                                                                                                              |

```ts
checkRule({
  schema: 1,
  frequency: "monthly",
  start: "2027-01-01",
  monthDays: [32],
});
// [{ path: "monthDays[0]", code: "INVALID_MONTH_DAYS",
//    message: "Ayın günlerini 1 ile 31 arasında ya da “ayın son günü” olarak seçin; en az bir gün gerekir." }]
```

### Occurrences

An `Occurrence` is `{ key, planned, date, time, at }`: `key` its stable identity (keep a unique
index on the rule and the key), `planned` the day the rule planned, `date` the day it happens
(moved by the holiday handling), `time` the wall-clock time or `null`, `at` the instant it starts
(`date` at `time`, at 00:00 for an all-day rule) as `"2027-01-04T07:00:00.000Z"`.

A search point (`Moment`) is a calendar day (`"2027-01-04"`) or an instant: a `Date`, a number of
milliseconds or the data contract's UTC text. Every function that reads or writes an instant
takes `{ timeZone }`, the company's IANA zone, default `"Europe/Istanbul"`.

| Function                                                    | Returns              | What it does                                                                                                                                 |
| ----------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `occurrencesBetween(rule, from, to, { limit?, timeZone? })` | `Occurrence[]`       | Occurrences whose day is from `from` to `to` (calendar days, both included), earliest first, at most `limit` (default 1 000, up to 100 000). |
| `nextOccurrence(rule, from, { timeZone? })`                 | `Occurrence \| null` | From a day: the first on it or later. From an instant: the first that starts after it. Null when the rule has ended.                         |
| `previousOccurrence(rule, from, { timeZone? })`             | `Occurrence \| null` | From a day: the last on it or before. From an instant: the last that started at it or before. Null before the first.                         |
| `lastOccurrence(rule, { timeZone? })`                       | `Occurrence \| null` | The last occurrence of a rule with an end; null for one that never ends.                                                                     |
| `catchUp(rule, { since, now, mode?, limit?, timeZone? })`   | `CatchUpResult`      | What started after `since` (the last run) and by `now`, and the next one after `now`. See [Catch-up](#catch-up).                             |
| `nextAfterCompletion(rule, completed, { timeZone? })`       | `Occurrence \| null` | The next occurrence counted from the day the last one was done. See [After completion](#after-completion).                                   |

### Meter thresholds

A `MeterThreshold` is `{ key, reading }`, its key `"<unit>:<reading>"` (`"km:55000"`).

| Function                                           | Returns                  | What it does                                                                                    |
| -------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------- |
| `nextThreshold(rule, reading)`                     | `MeterThreshold \| null` | The first threshold above `reading`. Null when the rule has ended.                              |
| `thresholdsBetween(rule, after, upTo, { limit? })` | `MeterThreshold[]`       | Thresholds above `after` and at or below `upTo`, lowest first, at most `limit` (default 1 000). |

## Semantics

### Planned days

- **Weekly** counts weeks from Monday (ISO 8601, as a Turkish calendar does): "every 2 weeks on
  Monday and Friday" takes both days of the week holding `start`, then of every second week.
  Weekdays of that first week before `start` do not happen.
- **Monthly and yearly** take the month days in each month; a day the month lacks (31 in April,
  29 February in another year) falls on the month's last day, and two month days that fall
  together there (30 and 31 in February) happen once.
- **The nth weekday** is always there: the first to the fourth, or the last.
- **Yearly** with `month` before the month of `start` begins a year later.
- Days go from 1900-01-01 to 9998-12-31: wide enough for a birthday and well inside what
  `@handijitcom/date` reads in every time zone. A series ends with 9998.

### End, exclusions and holidays, in that order

1. `except` drops a planned day.
2. `nonBusinessDay` keeps, drops (`skip`) or moves (`forward`, `backward`) a planned day that is a
   weekend day or a public holiday. Two planned days can move onto the same day; each keeps its
   own key. Moving never changes the order of occurrences.
3. `end.count` counts the occurrences that happen: an excluded or skipped day does not count, so
   "10 lessons, holidays skipped" runs a week longer when a holiday falls on a lesson. (This is not
   iCalendar's `COUNT`, which counts excluded instances too.)
4. `end.until` bounds the planned day: a last occurrence moved forward can land after it.

### The holiday calendar

Holidays are `@handijitcom/tr-codes`', which covers 19 March 1981 to 31 December 2035. A query
with holiday handling that needs a day outside that range is a `RecurrenceError`
(`OUTSIDE_HOLIDAY_CALENDAR`) with a Turkish sentence, not a guess; a rule without holiday
handling has no such limit. A bounded query (`occurrencesBetween`, a counted or dated rule) asks
only about the days it needs. A rule that skips holidays on days of the year the law made public
holidays after the rule began (15 July: 15 Temmuz is a holiday from 29 October 2016) happens until
then and never again: its queries answer `null` or `[]` after it instead of walking into the years
the calendar does not cover. For `lastOccurrence` it still never ends unless it has a count or an
end date.

### Time zones and instants

Days and times are the company's (data contract §5.2): an occurrence at `"09:00"` happens at
09:00 on the company's clock whatever the computer's zone. `at` is that moment in UTC, through
`@handijitcom/date`'s `zonedTimeToInstant`: a time the clocks skip moves forward by the gap, a time
that happens twice is the first of the two, and an offset with seconds (Istanbul's local mean
time before 1910) is read to the second. Searching from an instant reads its day in the same zone.

### Catch-up

`catchUp` serves the program's scheduler when a program opens (catalog: "kapalı kalınan sürenin
telafisi"). `since` is the last run, `now` is now, both instants; an occurrence at exactly `since`
belongs to that run, one at exactly `now` is due. `mode` chooses what to hand back:

| `mode`            | `due`                                              | `skipped`                     |
| ----------------- | -------------------------------------------------- | ----------------------------- |
| `"all"` (default) | every missed one, the latest `limit` (default 100) | the older ones beyond `limit` |
| `"latest"`        | only the newest                                    | the others                    |
| `"none"`          | none                                               | all of them                   |

`next` is the first occurrence after `now`: when to look again. When `since` is later than `now`
(the computer's clock moved back since the last run), nothing is due and `next` is the first
occurrence after `since`: the ones up to `since` belong to that run, whose keys the owner has
already written. Each occurrence's `key` makes the owner's write idempotent, so a crash between
generating and recording the run writes nothing twice.

### After completion

`nextAfterCompletion(rule, completed)` restarts the rule on the completion day, as if it were its
`start`, and takes the first occurrence of its next period that falls after the completion day:

- "every 6 months" from 15 January, done on 20 March, is due on 20 September: a monthly or yearly
  rule takes the month day and the month it leaves to `start` from the completion day, and keeps
  those it declares (`monthDays: [1]` is due on 1 September);
- yearly from 29 October 2020, done on 5 November 2027, is due on 5 November 2028;
- a weekly rule keeps its own weekdays (those of `start` when it lists none): "every 2 weeks on
  Monday" done on a Thursday is due on the Monday of the week two weeks later, and weekly on
  Monday, skipping weekends, done on a Saturday is due on the next Monday;
- a rule every 7, 14 … days keeps its weekday too: every 14 days from a Monday, done on a
  Thursday, is due two weeks after that week's Monday.

A day moved back onto the completion day, or before it, is the one just done and is passed over:
daily, moved back off the weekend, done on a Friday is due on Monday, not on that Friday again.
`except`, the holiday handling and `end.until` apply; `end.count` does not (the owner counts what
was done). A completion before `start` (the rule has not begun, as with a service done before the
plan was made) gives the rule's own first occurrence after the completion day: its `planned` day
is never before `start`, though a day moved back can be (monthly on the 1st from 1 February 2026,
moved back, done on 20 January: due on Friday 30 January, planned for 1 February). The result is
`null` when the occurrence would fall after `end.until`, or after the rule's days became public
holidays it skips for ever: yearly with `month: 7, monthDays: [15]` from 2010, skipping holidays,
done on 1 December 2016 or later gives `null`, as does yearly from 19 January 2000 done on 1 May
2018 (the restarted rule is on 1 May, a holiday from 2009). A monthly or yearly rule that, restarted
on the completion's day of the year, would fall only on a public holiday it skips, already one when
the rule began, is a `RecurrenceError` (`INVALID_RULE`, `NEVER_OCCURS`): yearly from 15 July 2010
done on 23 April; every 12 months from 23 January done on 23 April.

## Guides

### An instalment plan

```ts
const plan: CalendarRule = {
  schema: 1,
  frequency: "monthly",
  start: "2027-01-31",
  monthDays: ["last"],
  end: { count: 12 },
  nonBusinessDay: { action: "forward" },
};
lastOccurrence(plan)?.date; // "2027-12-31", the twelfth instalment
```

### Reminders that survive the program being closed

```ts
const result = catchUp(rule, {
  since: lastRunAt,
  now: new Date(),
  mode: "latest",
});
for (const occurrence of result.due)
  insertReminder(ruleId, occurrence.key, occurrence);
saveLastRun(now);
scheduleNextCheck(result.next?.at);
```

### A maintenance plan: every 12 months or 15 000 km, whichever comes first

Keep two rules, restart both from the last service, and take the one that comes first:

```ts
const months: CalendarRule = {
  schema: 1,
  frequency: "monthly",
  interval: 12,
  start: "2026-01-01",
};
const km: MeterRule = { schema: 1, meter: "km", every: 15_000, start: 0 };
const lastService = { date: "2027-03-10", km: 61_200 };

const byDate = nextAfterCompletion(months, lastService.date); // date "2028-03-10"
const byKm = nextThreshold({ ...km, start: lastService.km }, lastService.km); // reading 76 200

const isDue = (today: string, currentKm: number): boolean =>
  currentKm >= (byKm?.reading ?? Infinity) ||
  today >= (byDate?.date ?? "9999-12-31");
```

## Names in the specifications

The package has no tables; the owner stores the rule as JSON in its own table. The
specifications' Turkish names map to the code as follows:

| Specification                          | Code                                           |
| -------------------------------------- | ---------------------------------------------- |
| tekrar kuralı                          | `RecurrenceRule` (`CalendarRule`, `MeterRule`) |
| her N gün, hafta, ay, yıl              | `frequency`, `interval`                        |
| haftanın günleri                       | `weekdays`                                     |
| ayın n. günü, ay sonu                  | `monthDays` (`"last"`)                         |
| ayın n. haftanın günü                  | `nthWeekday`                                   |
| adet, bitiş tarihi                     | `end.count`, `end.until`                       |
| hariç günler                           | `except`                                       |
| iş günü kaydırma, resmî tatil          | `nonBusinessDay`                               |
| sayaç eşiği (km, çalışma saati, okuma) | `MeterRule` (`"km"`, `"hour"`, `"reading"`)    |
| sonraki oluşum, önceki oluşum          | `nextOccurrence`, `previousOccurrence`         |
| aralıktaki oluşumlar                   | `occurrencesBetween`                           |
| tekil oluşum anahtarı                  | `Occurrence.key`, `MeterThreshold.key`         |
| kapalı kalınan sürenin telafisi        | `catchUp`                                      |

## Errors

`RecurrenceError` is what a user can correct; its `message` is a Turkish sentence.

| `code`                     | When                                                                                           | `issues`    |
| -------------------------- | ---------------------------------------------------------------------------------------------- | ----------- |
| `INVALID_RULE`             | The rule fails `checkRule` (the message is the first issue's).                                 | every issue |
| `OUTSIDE_HOLIDAY_CALENDAR` | Holiday handling needs a day `@handijitcom/tr-codes` does not cover (before 1981, after 2035). | empty       |

`isRecurrenceError(value)` recognises one also from another copy of the package or another realm.

`RuleIssue.code` is one of `NOT_AN_OBJECT`, `NOT_JSON`, `UNKNOWN_FIELD`, `UNSUPPORTED_SCHEMA`,
`MISSING_KIND`, `BOTH_KINDS`, `INVALID_FREQUENCY`, `INVALID_INTERVAL`, `INVALID_DATE`,
`INVALID_TIME`, `INVALID_WEEKDAYS`, `INVALID_MONTH_DAYS`, `INVALID_NTH_WEEKDAY`, `INVALID_MONTH`,
`NOT_FOR_FREQUENCY`, `CONFLICTING_FIELDS`, `INVALID_END`, `INVALID_COUNT`, `UNTIL_BEFORE_START`,
`INVALID_EXCEPT`, `INVALID_NON_BUSINESS_DAY`, `NEVER_OCCURS` (see below), `INVALID_METER`,
`INVALID_EVERY`, `INVALID_READING`.

`NEVER_OCCURS` refuses a rule that skips non-business days and whose every day is skipped for
ever from its first one: every day it can fall on is a weekend day (a weekly rule on Saturdays,
the first Sunday of the month, every 14 days from a Sunday), or every year a public holiday the
law fixes to that day (a yearly rule on 1 January or 29 October; 28 October too when half days
are holidays). The first day is the first one in the rule's own years: every 2 years on 15 July
from 16 July 2015 first falls in 2017, when 15 July is already a holiday, and is refused; from
16 July 2014 it happens once, in 2016. The end does not change this: such a rule is refused with a
count or an end date too (weekly on Saturdays until 2030, yearly on 1 January until 2030), as it
would not happen with any end. It is not a promise that every valid rule happens: a rule whose
days are lost to `except`, to a religious holiday or to an end date before the first day it keeps
(monthly on the 1st from 1 January 2028 until 31 January 2028: 1 January is a holiday) is valid
and has no occurrences, so its queries return `null` or `[]`.

A programmer's mistake is a `TypeError` (a wrong type: `from` as a number of the wrong kind,
`options` that are not an object) or a `RangeError` (a value out of range: 30 February, an unknown
time zone, a `limit` of 0), with a message naming the function and the argument.

## Bundle size

Measured on the build of this version by `npm run size` (gzip level 9; brotli default):

| File              | Raw      | Gzip     | Brotli   |
| ----------------- | -------- | -------- | -------- |
| `build/index.mjs` | 70.05 kB | 19.15 kB | 16.53 kB |
| `build/index.cjs` | 70.39 kB | 19.16 kB | 16.54 kB |

The build is not minified and keeps its comments; the budget is 20.0 kB gzip for
`build/index.mjs`, which a bundled peer would go far over.

## TypeScript

The package is written in TypeScript and ships its declarations (`.d.mts` for `import`, `.d.ts`
for `require`), complete in themselves: a consumer's type check needs neither peer's types. The
rule types are read-only; `RecurrenceRule` is `CalendarRule | MeterRule`, told apart by
`"meter" in rule`.

## Migrating from @handijit/recurrence

`@handijit/recurrence` 0.1.2 was never published to npm; this is the same API under the
`@handijitcom` scope, with the same exports, signatures and results apart from the rows below.
Change the imports and the dependencies:

| `@handijit/recurrence` 0.1.2                                                                                                                                        | `@handijitcom/recurrence` 1.0.0                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `import … from "@handijit/recurrence"`                                                                                                                              | `import … from "@handijitcom/recurrence"`                                                                                                  |
| peers `@handijit/tr` and `@handijit/tr-codes`                                                                                                                       | peers `@handijitcom/date` ^1.0.0, `@handijitcom/tr` ^1.1.0 and `@handijitcom/tr-codes` ^1.0.0                                              |
| `at` under an offset with seconds (Istanbul before 1910, Monrovia before 1972) off by those seconds                                                                 | read to the second (`@handijitcom/date`'s fix): `"1905-01-01T10:03:04.000Z"` for 12:00 in Istanbul                                         |
| `nextAfterCompletion` took the weekday a weekly rule leaves to `start` from the completion day, and a rule every 7, 14 … days restarted on the completion's weekday | a weekly rule keeps its own weekdays (those of `start`), a rule every 7, 14 … days its weekday; monthly and yearly rules restart as before |
| `nextAfterCompletion` threw `NEVER_OCCURS` for a weekly rule done on a weekend day it skips (weekly from a Monday, done on Saturday)                                | the next occurrence on the rule's own weekday                                                                                              |
| `nextAfterCompletion` could answer the occurrence just done, moved back onto the completion day                                                                     | the first occurrence after the completion day                                                                                              |
| `catchUp` with a `since` or `now` that is not an instant: a message naming a calendar day as a value it takes                                                       | `expected since as an instant …`                                                                                                           |

Every other input gives the same result, value for value and error for error: a comparison of the
two builds over 401,520 random calls found no other difference (1,407 differences, every one of
them one of these rows).

## Contributing

```sh
npm install
npm run verify       # lint + Prettier, typecheck, tests with coverage, build, build checks, size, publint + attw, tarball smoke test
npm run test:smoke   # the smoke test alone: installs the packed tarball and its peers in a temporary project (needs the network)
```

The ESLint, Prettier, TypeScript and Vitest settings come from
[`@handijitcom/config`](https://github.com/handijit/config)'s library presets. CI runs the gate
on Node 24 (the engines floor) and 26 (the Active LTS).

The 563 tests run in Node; coverage must stay at 100 %. Each public function has its own test
file; `reference.test.ts` checks random rules against a day-by-day reading, `index.test.ts` pins
the exports, `types.test.ts` the type surface, `regression.test.ts` the fixed bugs and
`readme.test.ts` the examples of this README. `scripts/verify-build.mjs` checks that the build
imports its three peers and nothing else, that ES modules and CommonJS export the same names, and
that every path `package.json` promises exists.

## Releasing

1. Add the version's section to `CHANGELOG.md`.
2. Bump `version` in `package.json`.
3. Push to `master`. The publish workflow runs every gate and the tarball smoke test, publishes
   with provenance using the repository's npm token (`NPM_ACCESS_TOKEN`), tags `v<version>` and
   creates the GitHub Release from the changelog section. A push without a version bump publishes
   nothing.

Its peers, `@handijitcom/date`, `@handijitcom/tr` and `@handijitcom/tr-codes`, are on npm before it.

## License

[MIT](./LICENSE)

[date]: https://www.npmjs.com/package/@handijitcom/date
[tr]: https://www.npmjs.com/package/@handijitcom/tr
[tr-codes]: https://www.npmjs.com/package/@handijitcom/tr-codes
