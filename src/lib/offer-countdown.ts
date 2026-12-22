import { toBengaliDigits } from './bangladesh';

export interface OfferCountdown {
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

export type OfferCycleWindow =
  | 'dhaka_today'
  | 'dhaka_next_morning'
  | 'dhaka_next_noon'
  | 'dhaka_tomorrow'
  | 'dhaka_tomorrow_noon'
  | 'dhaka_2days'
  | 'dhaka_3days';

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * Returns the timestamp (UTC ms) of the upcoming midnight in Asia/Dhaka (UTC+6).
 * Deterministic across page reloads so daily flash offers always count down to the same real boundary.
 */
export function getNextDhakaMidnightMs(nowMs: number): number {
  const shifted = nowMs + DHAKA_OFFSET_MS;
  const nextShiftedMidnight = (Math.floor(shifted / DAY_MS) + 1) * DAY_MS;
  return nextShiftedMidnight - DHAKA_OFFSET_MS;
}

/**
 * Returns the timestamp (UTC ms) of the next occurrence of a Dhaka wall-clock hour (0–23).
 */
export function getNextDhakaHourMs(nowMs: number, hour: number): number {
  const shifted = nowMs + DHAKA_OFFSET_MS;
  const dayStartShifted = Math.floor(shifted / DAY_MS) * DAY_MS;
  let candidateShifted = dayStartShifted + hour * HOUR_MS;
  if (candidateShifted <= shifted) {
    candidateShifted += DAY_MS;
  }
  return candidateShifted - DHAKA_OFFSET_MS;
}

/**
 * Resolves a deterministic real-world Asia/Dhaka deadline for a given cycle window.
 * Each window maps to a distinct calendar boundary across all 24 hours of the day.
 */
export function getCycleDeadlineMs(cycle: OfferCycleWindow, nowMs: number): number {
  const nextMidnight = getNextDhakaMidnightMs(nowMs);
  switch (cycle) {
    case 'dhaka_today':
      return nextMidnight;
    case 'dhaka_next_morning':
      return getNextDhakaHourMs(nowMs, 6);
    case 'dhaka_next_noon':
      return getNextDhakaHourMs(nowMs, 12);
    case 'dhaka_tomorrow':
      return nextMidnight + DAY_MS;
    case 'dhaka_tomorrow_noon':
      return nextMidnight + DAY_MS + 12 * HOUR_MS;
    case 'dhaka_2days':
      return nextMidnight + 2 * DAY_MS;
    case 'dhaka_3days':
      return nextMidnight + 3 * DAY_MS;
  }
}

/**
 * Resolves the target deadline (UTC ms) for an offer.
 * Prefers a real server-configured ISO `expiresAt` when valid; falls back to its assigned Dhaka cycle window.
 */
export function resolveOfferDeadlineMs(
  expiresAt: string | null | undefined,
  nowMs: number,
  cycle: OfferCycleWindow = 'dhaka_today'
): number {
  if (typeof expiresAt === 'string' && expiresAt.trim().length > 0) {
    const parsed = Date.parse(expiresAt);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return getCycleDeadlineMs(cycle, nowMs);
}

/**
 * Computes structured remaining time for a countdown display.
 */
export function computeOfferCountdown(deadlineMs: number, nowMs: number): OfferCountdown {
  const diffMs = deadlineMs - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return { totalSeconds: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalSeconds, days, hours, minutes, seconds, isExpired: false };
}

/**
 * Formats a countdown unit as zero-padded two-digit text in Bengali or English digits.
 */
export function formatCountdownUnit(value: number, lang: 'bn' | 'en'): string {
  const padded = String(Math.max(0, Math.floor(value))).padStart(2, '0');
  return lang === 'bn' ? toBengaliDigits(padded) : padded;
}

/**
 * Formats a full countdown into a concise single-line string for per-offer schedule rows.
 */
export function formatCompactCountdown(countdown: OfferCountdown, lang: 'bn' | 'en'): string {
  if (countdown.isExpired) {
    return lang === 'bn' ? 'শেষ' : 'Ended';
  }
  const hh = formatCountdownUnit(countdown.hours, lang);
  const mm = formatCountdownUnit(countdown.minutes, lang);
  const ss = formatCountdownUnit(countdown.seconds, lang);
  if (countdown.days > 0) {
    const d = lang === 'bn' ? toBengaliDigits(countdown.days) : String(countdown.days);
    return lang === 'bn' ? `${d}দিন ${hh}:${mm}:${ss}` : `${d}d ${hh}:${mm}:${ss}`;
  }
  return `${hh}:${mm}:${ss}`;
}
