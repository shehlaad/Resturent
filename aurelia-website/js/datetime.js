/* AURELIA date/time helpers.
 * All instants are displayed in Asia/Karachi with 12-hour AM/PM.
 * timestamps remain stored in UTC; this file only formats them.
 */
(function (root) {
  'use strict';

  var TIME_ZONE = 'Asia/Karachi';
  var DASH = '-';
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function normalizeTimestamp(value) {
    if (value === null || value === undefined) return null;
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
    }
    if (typeof value === 'number') {
      var numeric = new Date(value);
      return Number.isNaN(numeric.getTime()) ? null : numeric;
    }

    var text = String(value).trim();
    if (!text || text === DASH) return null;

    var match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(text);
    if (match) {
      var fraction = match[7] ? '.' + match[7].slice(0, 3).padEnd(3, '0') : '';
      var zone = match[8] ? match[8].toUpperCase() : 'Z';
      if (/^[+-]\d{4}$/.test(zone)) zone = zone.slice(0, 3) + ':' + zone.slice(3);
      var iso = match[1] + '-' + match[2] + '-' + match[3] + 'T' +
        (match[4] || '00') + ':' + (match[5] || '00') + ':' + (match[6] || '00') +
        fraction + zone;
      var parsed = new Date(iso);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }

    /* Anything else: Date.parse, adding Z when no explicit zone is present. */
    var hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(text);
    var fallback = new Date(hasZone ? text : text + ' Z');
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }

  function partsInKarachi(date, options) {
    var settings = { timeZone: TIME_ZONE };
    Object.keys(options || {}).forEach(function (key) { settings[key] = options[key]; });
    var formatter = new Intl.DateTimeFormat('en-GB', settings);
    var parts = {};
    formatter.formatToParts(date).forEach(function (part) {
      if (part.type !== 'literal') parts[part.type] = part.value;
    });
    return parts;
  }

  function dateTimePart(date) {
    return partsInKarachi(date, {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true
    });
  }

  function period(value) {
    return String(value || '').toUpperCase();
  }

  function formatDateTime(value) {
    var date = normalizeTimestamp(value);
    if (!date) return DASH;
    var p = dateTimePart(date);
    return p.day + ' ' + p.month + ' ' + p.year + ', ' + Number(p.hour) + ':' + p.minute + ' ' + period(p.dayPeriod);
  }

  function formatDate(value) {
    var date = normalizeTimestamp(value);
    if (!date) return DASH;
    var p = partsInKarachi(date, { day: 'numeric', month: 'short', year: 'numeric' });
    return p.day + ' ' + p.month + ' ' + p.year;
  }

  function formatTime(value) {
    var date = normalizeTimestamp(value);
    if (!date) return DASH;
    var p = partsInKarachi(date, { hour: 'numeric', minute: '2-digit', hour12: true });
    return Number(p.hour) + ':' + p.minute + ' ' + period(p.dayPeriod);
  }

  function formatShort(value) {
    var date = normalizeTimestamp(value);
    if (!date) return DASH;
    var p = partsInKarachi(date, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
    return p.day + ' ' + p.month + ', ' + Number(p.hour) + ':' + p.minute + ' ' + period(p.dayPeriod);
  }

  /* CSV needs the same instant without the comma so it stays one cell. */
  function formatCsvDateTime(value) {
    var formatted = formatDateTime(value);
    return formatted === DASH ? DASH : formatted.replace(', ', ' ');
  }

  function timeAgo(value) {
    var date = normalizeTimestamp(value);
    if (!date) return DASH;
    var diff = Math.max(0, Date.now() - date.getTime());
    var seconds = Math.floor(diff / 1000);
    if (seconds < 45) return 'just now';
    var minutes = Math.floor(diff / 60000);
    if (minutes < 60) return minutes + ' min ago';
    var hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + ' hour' + (hours === 1 ? '' : 's') + ' ago';
    return formatShort(date);
  }

  function zonedParts(date) {
    var p = partsInKarachi(date, {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    });
    return {
      year: Number(p.year), month: Number(p.month), day: Number(p.day),
      hour: Number(p.hour) % 24, minute: Number(p.minute), second: Number(p.second)
    };
  }

  /* Convert a wall-clock date/time in Karachi to the matching UTC instant.
     Iterating against Intl avoids hard-coded offsets and handles DST rules. */
  function wallTimeToUtc(year, month, day, hour, minute, second) {
    var target = Date.UTC(year, month - 1, day, hour, minute, second || 0);
    var guess = target;
    for (var i = 0; i < 4; i += 1) {
      var p = zonedParts(new Date(guess));
      var actual = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      var difference = target - actual;
      if (!difference) break;
      guess += difference;
    }
    return new Date(guess);
  }

  function addDaysToKey(key, amount) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return '';
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Number(amount || 0)))
      .toISOString().slice(0, 10);
  }

  function addMonthsToKey(key, amount) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    if (!m) return '';
    var year = Number(m[1]);
    var month = Number(m[2]) - 1 + Number(amount || 0);
    var targetYear = year + Math.floor(month / 12);
    var targetMonth = ((month % 12) + 12) % 12 + 1;
    var maxDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
    var day = Math.min(Number(m[3]), maxDay);
    return targetYear + '-' + pad2(targetMonth) + '-' + pad2(day);
  }

  function karachiWeekday(value) {
    var date = arguments.length && value !== undefined ? normalizeTimestamp(value) : new Date();
    if (!date) return 0;
    var names = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    return names[partsInKarachi(date, { weekday: 'short' }).weekday] || 0;
  }

  function karachiWeekStartKey(value) {
    var key = karachiDateKey(value);
    var weekday = karachiWeekday(value);
    return weekday ? addDaysToKey(key, -(weekday - 1)) : key;
  }

  function karachiYear() {
    return Number(karachiDateKey(new Date()).slice(0, 4));
  }

  /* HTML datetime-local inputs carry a Karachi wall clock, not a UTC value. */
  function formatDateTimeInput(value) {
    var date = normalizeTimestamp(value);
    if (!date) return '';
    var p = zonedParts(date);
    return p.year + '-' + pad2(p.month) + '-' + pad2(p.day) + 'T' + pad2(p.hour) + ':' + pad2(p.minute);
  }

  function karachiDateKey(value) {
    var date = arguments.length && value !== undefined ? normalizeTimestamp(value) : new Date();
    if (!date) return '';
    var p = partsInKarachi(date, { year: 'numeric', month: '2-digit', day: '2-digit' });
    return p.year + '-' + p.month + '-' + p.day;
  }

  function karachiDayRangeForDate(key) {
    var start = wallTimeToUtc(
      Number(String(key).slice(0, 4)), Number(String(key).slice(5, 7)), Number(String(key).slice(8, 10)), 0, 0, 0
    );
    var nextKey = addDaysToKey(key, 1);
    var end = wallTimeToUtc(
      Number(nextKey.slice(0, 4)), Number(nextKey.slice(5, 7)), Number(nextKey.slice(8, 10)), 0, 0, 0
    );
    return { startISO: start.toISOString(), endISO: end.toISOString() };
  }

  function karachiDayRange(offsetDays) {
    var offset = Number(offsetDays);
    if (!Number.isFinite(offset)) offset = 0;
    return karachiDayRangeForDate(addDaysToKey(karachiDateKey(new Date()), Math.trunc(offset)));
  }

  /* Reservation fields are plain date/time strings, not instants. */
  function formatReservationDate(value) {
    var m = /^(\d{4})-(\d{1,2})-(\d{2})$/.exec(String(value == null ? '' : value).trim());
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return DASH;
    return Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1];
  }

  function formatReservationTime(value) {
    var m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value == null ? '' : value).trim());
    if (!m) return DASH;
    var hour = Number(m[1]);
    var minute = Number(m[2]);
    if (hour > 23 || minute > 59) return DASH;
    var suffix = hour >= 12 ? 'PM' : 'AM';
    var displayHour = hour % 12 || 12;
    return displayHour + ':' + pad2(minute) + ' ' + suffix;
  }

  /* Plain date-key formatting (never shifts a calendar date). */
  function formatDateKey(value, style) {
    var m = /^(\d{4})-(\d{1,2})-(\d{2})$/.exec(String(value == null ? '' : value).trim());
    if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return DASH;
    var year = m[1];
    var month = Number(m[2]);
    var day = Number(m[3]);
    if (style === 'short') return day + ' ' + MONTHS[month - 1];
    if (style === 'month') return MONTHS[month - 1] + " '" + year.slice(-2);
    if (style === 'year') return year;
    return day + ' ' + MONTHS[month - 1] + ' ' + year;
  }

  /* Parse a Karachi wall-clock input such as "26 Nov 2026, 7:31 PM". */
  function parseDateTimeInput(value) {
    var text = String(value == null ? '' : value).trim();
    if (!text || text === DASH) return null;
    var localInput = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text);
    if (localInput) {
      var ly = Number(localInput[1]), lm = Number(localInput[2]), ld = Number(localInput[3]);
      var lh = Number(localInput[4]), lmin = Number(localInput[5]);
      if (lm < 1 || lm > 12 || ld < 1 || ld > 31 || lh > 23 || lmin > 59) return null;
      var maxDay = new Date(Date.UTC(ly, lm, 0)).getUTCDate();
      if (ld > maxDay) return null;
      return wallTimeToUtc(ly, lm, ld, lh, lmin, 0).toISOString();
    }
    var m = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4}),?\s+(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(text);
    if (m) {
      var month = MONTHS.findIndex(function (name) { return name.toLowerCase() === m[2].toLowerCase(); });
      if (month < 0) return null;
      var hour = Number(m[4]) % 12;
      if (/pm/i.test(m[6])) hour += 12;
      return wallTimeToUtc(Number(m[3]), month + 1, Number(m[1]), hour, Number(m[5]), 0).toISOString();
    }
    var parsed = normalizeTimestamp(text);
    return parsed ? parsed.toISOString() : null;
  }

  function parseDate(value) {
    return normalizeTimestamp(value);
  }

  var api = {
    formatDateTime: formatDateTime,
    formatDate: formatDate,
    formatTime: formatTime,
    formatShort: formatShort,
    formatCsvDateTime: formatCsvDateTime,
    timeAgo: timeAgo,
    karachiDayRange: karachiDayRange,
    karachiDayRangeForDate: karachiDayRangeForDate,
    karachiDateKey: karachiDateKey,
    karachiWeekday: karachiWeekday,
    karachiWeekStartKey: karachiWeekStartKey,
    karachiYear: karachiYear,
    addDaysToKey: addDaysToKey,
    addMonthsToKey: addMonthsToKey,
    formatDateTimeInput: formatDateTimeInput,
    formatReservationDate: formatReservationDate,
    formatReservationTime: formatReservationTime,
    formatDateKey: formatDateKey,
    parseDateTimeInput: parseDateTimeInput,
    parseDate: parseDate
  };

  root.AureliaDateTime = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
