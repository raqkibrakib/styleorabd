import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOfferCountdown,
  formatCompactCountdown,
  formatCountdownUnit,
  getCycleDeadlineMs,
  getNextDhakaMidnightMs,
  resolveOfferDeadlineMs,
} from './offer-countdown';

test('getNextDhakaMidnightMs returns upcoming UTC+6 midnight', () => {
  // 2026-12-22 10:00:00 UTC === 2026-12-22 16:00:00 Asia/Dhaka
  const now = Date.UTC(2026, 11, 22, 10, 0, 0);
  const midnight = getNextDhakaMidnightMs(now);
  assert.equal(midnight, Date.UTC(2026, 11, 22, 18, 0, 0));
  assert.equal(midnight - now, 8 * 60 * 60 * 1000);
});

test('getCycleDeadlineMs produces distinct real-world Dhaka windows', () => {
  const now = Date.UTC(2026, 11, 22, 16, 0, 0); // 22:00 BST
  const today = getCycleDeadlineMs('dhaka_today', now);
  const morning = getCycleDeadlineMs('dhaka_next_morning', now);
  const noon = getCycleDeadlineMs('dhaka_next_noon', now);
  const tomorrow = getCycleDeadlineMs('dhaka_tomorrow', now);
  const twoDays = getCycleDeadlineMs('dhaka_2days', now);
  const threeDays = getCycleDeadlineMs('dhaka_3days', now);

  const unique = new Set([today, morning, noon, tomorrow, twoDays, threeDays]);
  assert.equal(unique.size, 6);
  assert.ok(today > now);
  assert.ok(morning > today);
  assert.ok(noon > morning);
  assert.ok(tomorrow > noon);
  assert.ok(twoDays > tomorrow);
  assert.ok(threeDays > twoDays);
});

test('resolveOfferDeadlineMs prefers valid expiresAt and falls back to cycle window', () => {
  const now = Date.UTC(2026, 11, 22, 10, 0, 0);
  const customIso = '2026-12-25T18:00:00.000Z';
  assert.equal(resolveOfferDeadlineMs(customIso, now, 'dhaka_today'), Date.parse(customIso));
  assert.equal(
    resolveOfferDeadlineMs(null, now, 'dhaka_2days'),
    getCycleDeadlineMs('dhaka_2days', now)
  );
  assert.equal(
    resolveOfferDeadlineMs('not-a-date', now, 'dhaka_tomorrow'),
    getCycleDeadlineMs('dhaka_tomorrow', now)
  );
});

test('computeOfferCountdown breaks down days, hours, minutes, seconds and handles expiry', () => {
  const now = Date.UTC(2026, 11, 22, 10, 0, 0);
  const deadline = now + (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000;
  const cd = computeOfferCountdown(deadline, now);
  assert.equal(cd.isExpired, false);
  assert.equal(cd.days, 2);
  assert.equal(cd.hours, 3);
  assert.equal(cd.minutes, 4);
  assert.equal(cd.seconds, 5);

  const expired = computeOfferCountdown(now - 5000, now);
  assert.equal(expired.isExpired, true);
  assert.equal(expired.totalSeconds, 0);
});

test('formatCountdownUnit and formatCompactCountdown localize cleanly', () => {
  assert.equal(formatCountdownUnit(5, 'en'), '05');
  assert.equal(formatCountdownUnit(5, 'bn'), '০৫');
  assert.equal(
    formatCompactCountdown(
      { totalSeconds: 3661, days: 0, hours: 1, minutes: 1, seconds: 1, isExpired: false },
      'en'
    ),
    '01:01:01'
  );
  assert.equal(
    formatCompactCountdown(
      { totalSeconds: 90061, days: 1, hours: 1, minutes: 1, seconds: 1, isExpired: false },
      'bn'
    ),
    '১দিন ০১:০১:০১'
  );
});
