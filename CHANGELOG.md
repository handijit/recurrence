# Changelog

All notable changes to this package are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-12

First release under the `@handijitcom` scope: previously `@handijit/recurrence` 0.1.2,
unpublished. The exports, signatures and results are 0.1.2's apart from the changes below;
[the README's migration table](./README.md#migrating-from-handijitrecurrence) lists them. A
comparison of the two builds over 401,520 random calls found 1,407 differences, each one of them,
and no other.

### Changed

- **Renamed** to `@handijitcom/recurrence`.
- **Peers:** `@handijit/tr` and `@handijit/tr-codes` give way to `@handijitcom/date` ^1.0.0 (day
  arithmetic, weekdays, month lengths, time zones, `isTimeOfDay`, the Turkish day and month
  names), `@handijitcom/tr` ^1.1.0 (`formatDateTr` and `formatLira` write the dates and the
  grouped numbers of `describeRule`, with the same text as before) and `@handijitcom/tr-codes`
  ^1.0.0 (the holiday calendar and business days).
- **`nextAfterCompletion` keeps a weekly rule's weekdays** (owner's decision, 12 December 2026).
  The rule still restarts on the completion day, but a weekly rule that lists no weekdays keeps
  the weekday of `start` instead of taking the completion's, and a rule every 7, 14 … days keeps
  its weekday (it restarts on the last day of that weekday on or before the completion): weekly
  from a Monday done on a Thursday is due on the next Monday (was the next Thursday). Monthly and
  yearly rules restart as before: "every 6 months" from 15 January done on 20 March is due on
  20 September. 832 of the differences are this change, each answer on the rule's own weekday.
- An occurrence's `at` under a time zone offset with seconds (Istanbul's local mean time before
  1910, Monrovia's before 1972) is now exact to the second, `@handijitcom/date`'s fix of
  `zonedTimeToInstant`: 12:00 on 1 January 1905 in Istanbul is `1905-01-01T10:03:04.000Z` (was
  `10:04:00`). 291 of the differences.
- The source follows the house layout (one public unit per module, internal helpers apart). The
  barrel, missing from the source, is written again from 0.1.2's declarations; the declarations
  are the same.
- The development tooling comes from `@handijitcom/config`; the data contract gate
  (`program-tools verify contract`), dependency-cruiser, the Electron smoke test, `vendor/` and
  the peer range test are gone from the package. The archive's tests, out of step with its source
  (a series ending in 9999, rules from the year 1, a holiday calendar of an older tr-codes), are
  brought to the source's behaviour.
- Tests: 563 (the archive kept 4 test files), 100 % coverage, among them 300 random rules checked
  day by day against a plain reference reading.
- The size budget of `build/index.mjs` is 20.0 kB gzip (19.15 kB measured).

### Fixed

- `nextAfterCompletion` threw `NEVER_OCCURS` for a weekly rule done on a weekend day it skips:
  weekly on the start's weekday, Monday, skipping weekends, done on a Saturday, restarted on
  Saturdays. It now answers the next Monday (the change above; 40 of its differences). A monthly
  or yearly rule restarted on a day of the year that was a holiday it skips when it began still
  throws it (every 12 months from 23 January, done on 23 April).
- `nextAfterCompletion` could hand back the occurrence just done: when the holiday handling moved
  the restarted rule's next day back onto the completion day (or before it), that day was the
  answer. Daily, moved back off the weekend, done on Friday 8 January 2027 answered Saturday's
  occurrence dated that Friday; it now answers Monday the 11th. Monthly on the 1st, done on
  Friday 30 April 2027 (May's occurrence, moved back from Labour Day), now answers 1 June, not May
  again. 75 of the differences.
- `catchUp` refused a `since` or a `now` that is not an instant with a message naming a calendar
  day as a value it takes (`expected since as a calendar day, a Date or a timestamp …`), then
  refused a calendar day. The messages now say an instant: `expected since as an instant (a Date,
a timestamp or "2026-11-12T07:05:31.123Z"), received undefined`. 201 of the differences.

### Removed

- Dead code: the holiday walk's re-throw of an error other than tr-codes' `RangeError`, which no
  checked rule can reach; the sort order of excluded days (plain text order sorts "YYYY-MM-DD");
  and, in `nextAfterCompletion`, the error path for a weekly restart on weekend days, which the
  rule's own weekdays make unreachable.

[Unreleased]: https://github.com/handijit/recurrence/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/handijit/recurrence/releases/tag/v1.0.0
