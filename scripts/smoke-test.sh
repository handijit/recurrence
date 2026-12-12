#!/bin/sh
# The gate measures the source; this measures the tarball a consumer installs. It packs the built
# package, installs the tarball into an empty project with its three peers from npm, and loads
# it by its published name as an ES module and as CommonJS, then runs a rule through the holiday
# calendar, the time zone and the Turkish description in each.
# Run it after `npm run build`. Network access is needed for the peers.
set -e

ROOT="$(pwd)"
TARBALL="$ROOT/$(npm pack --silent | tail -n 1)"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"; rm -f "$TARBALL"' EXIT
cd "$WORK"
npm init -y >/dev/null
npm install --ignore-scripts --no-audit --no-fund --loglevel=error \
  "$TARBALL" @handijitcom/date@^1.0.0 @handijitcom/tr-codes@^1.0.0 @handijitcom/tr@^1.1.0

cat > esm.mjs <<'JS'
import { describeRule, nextOccurrence, occurrencesBetween } from "@handijitcom/recurrence";

const rent = { schema: 1, frequency: "monthly", start: "2027-01-01", nonBusinessDay: { action: "forward" } };
const [first] = occurrencesBetween(rent, "2027-01-01", "2027-01-31");
if (first?.date !== "2027-01-04" || first.at !== "2027-01-03T21:00:00.000Z") {
  throw new Error("ESM: the holiday calendar or the time zone is broken");
}
if (nextOccurrence(rent, "2027-05-02")?.date !== "2027-05-03") {
  throw new Error("ESM: nextOccurrence is broken");
}
if (!describeRule(rent).startsWith("Her ayın 1'inde, 01.01.2027 tarihinden başlayarak")) {
  throw new Error("ESM: the description is broken");
}
console.log("@handijitcom/recurrence: ESM OK");
JS

cat > cjs.cjs <<'JS'
const { checkRule, isRecurrenceError, nextThreshold, parseRule } = require("@handijitcom/recurrence");

if (checkRule({ schema: 1, frequency: "weekly", start: "2027-01-02", nonBusinessDay: { action: "skip" } })[0]?.code !== "NEVER_OCCURS") {
  throw new Error("CJS: the rule check is broken");
}
try {
  parseRule({ schema: 1, frequency: "daily", start: "2027-02-30" });
  throw new Error("CJS: parseRule accepted 30 February");
} catch (error) {
  if (!isRecurrenceError(error)) throw error;
}
if (nextThreshold({ schema: 1, meter: "km", every: 10000, start: 0 }, 12000)?.key !== "km:20000") {
  throw new Error("CJS: the meter thresholds are broken");
}
console.log("@handijitcom/recurrence: CJS OK");
JS

node esm.mjs
node cjs.cjs
