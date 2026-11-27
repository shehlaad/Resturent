/* Run with: node scripts/test-datetime.cjs */
'use strict';

const assert = require('node:assert/strict');
const dt = require('../js/datetime.js');

const cases = [
  ['2026-11-26T14:31:00Z', '26 Nov 2026, 7:31 PM'],
  ['2026-11-26T19:05:00Z', '27 Nov 2026, 12:05 AM'],
  ['2026-11-26T07:00:00Z', '26 Nov 2026, 12:00 PM'],
  ['2026-11-26T19:00:00Z', '27 Nov 2026, 12:00 AM'],
  ['2026-11-26T14:31:00.123456+00:00', '26 Nov 2026, 7:31 PM'],
  ['2026-11-26T14:31:00', '26 Nov 2026, 7:31 PM'],
  [null, '-'],
  ['not-a-date', '-']
];

for (const [input, expected] of cases) {
  assert.equal(dt.formatDateTime(input), expected, `formatDateTime(${String(input)})`);
}

assert.equal(dt.formatDate('2026-11-26T14:31:00Z'), '26 Nov 2026');
assert.equal(dt.formatTime('2026-11-26T14:31:00Z'), '7:31 PM');
assert.equal(dt.formatShort('2026-11-26T14:31:00Z'), '26 Nov, 7:31 PM');
assert.equal(dt.formatCsvDateTime('2026-11-26T14:31:00Z'), '26 Nov 2026 7:31 PM');
assert.equal(dt.timeAgo(null), '-');

assert.equal(dt.formatReservationDate('2026-11-26'), '26 Nov 2026');
assert.equal(dt.formatDateKey('2026-11-26', 'short'), '26 Nov');
assert.equal(dt.formatDateKey('2026-11-26', 'month'), "Nov '26");
assert.equal(dt.formatReservationTime('19:30:00'), '7:30 PM');
assert.equal(dt.formatReservationTime('12:00:00'), '12:00 PM');
assert.equal(dt.formatReservationTime('00:00:00'), '12:00 AM');
assert.equal(dt.formatReservationDate(null), '-');
assert.equal(dt.formatReservationTime(null), '-');

const range = dt.karachiDayRangeForDate('2026-11-26');
assert.equal(range.startISO, '2026-11-25T19:00:00.000Z');
assert.equal(range.endISO, '2026-11-26T19:00:00.000Z');

const parsed = dt.parseDateTimeInput('26 Nov 2026, 7:31 PM');
assert.equal(dt.formatDateTime(parsed), '26 Nov 2026, 7:31 PM');
assert.equal(dt.formatDateTimeInput(parsed), '2026-11-26T19:31');
assert.equal(dt.parseDateTimeInput('2026-11-26T19:31'), '2026-11-26T14:31:00.000Z');
assert.equal(dt.parseDateTimeInput('2026-02-30T19:31'), null);
assert.equal(dt.addDaysToKey('2026-11-26', 5), '2026-12-01');
assert.equal(dt.addMonthsToKey('2026-11-26', 2), '2027-01-26');
assert.equal(dt.karachiWeekStartKey('2026-11-26T14:31:00Z'), '2026-11-23');
assert.equal(dt.karachiWeekday('2026-11-26T14:31:00Z'), 4);

console.log('datetime helper tests passed');
