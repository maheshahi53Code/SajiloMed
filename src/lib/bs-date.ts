/**
 * Bikram Sambat (BS) ↔ Gregorian (AD) date utility.
 *
 * Calendar tables cover BS 2080–2084 (AD ≈ 2023–2028), enough for the
 * seeded fiscal years. Anchor: 2080-01-01 BS = 2023-04-14 AD.
 * Verified against Nepali New Year dates: 2081→2024-04-13,
 * 2082→2025-04-14, 2083→2026-04-14.
 */

export type BsDate = { y: number; m: number; d: number }; // m, d are 1-based

const ANCHOR_BS_YEAR = 2080;
const ANCHOR_AD_UTC = Date.UTC(2023, 3, 14); // 2023-04-14

/** Days in each BS month, per year. */
const BS_MONTH_DAYS: Record<number, number[]> = {
  2080: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 365
  2081: [31, 31, 32, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 366
  2082: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30], // 365
  2083: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 365
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30], // 365
};

export const BS_MONTHS = [
  "Baishakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
  "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra",
] as const;

const MS_PER_DAY = 86_400_000;

export function daysInBsMonth(y: number, m: number): number {
  const months = BS_MONTH_DAYS[y];
  if (!months || m < 1 || m > 12) throw new RangeError(`BS date out of supported range: ${y}-${m}`);
  return months[m - 1];
}

export function isValidBs({ y, m, d }: BsDate): boolean {
  if (!BS_MONTH_DAYS[y] || m < 1 || m > 12) return false;
  return d >= 1 && d <= daysInBsMonth(y, m);
}

/** Serial day offset of a BS date from the anchor (2080-01-01). */
function bsToSerial({ y, m, d }: BsDate): number {
  if (!isValidBs({ y, m, d })) throw new RangeError(`invalid BS date ${y}-${m}-${d}`);
  let days = 0;
  for (let yy = ANCHOR_BS_YEAR; yy < y; yy++) {
    days += BS_MONTH_DAYS[yy].reduce((a, b) => a + b, 0);
  }
  for (let mm = 1; mm < m; mm++) days += daysInBsMonth(y, mm);
  return days + (d - 1);
}

/** BS → AD (Date at UTC midnight). */
export function bsToAd(bs: BsDate): Date {
  return new Date(ANCHOR_AD_UTC + bsToSerial(bs) * MS_PER_DAY);
}

/** AD → BS. Uses the UTC calendar date of the given Date. */
export function adToBs(ad: Date): BsDate {
  const adUtc = Date.UTC(ad.getUTCFullYear(), ad.getUTCMonth(), ad.getUTCDate());
  let serial = Math.floor((adUtc - ANCHOR_AD_UTC) / MS_PER_DAY);
  if (serial < 0) throw new RangeError(`AD date before supported BS range: ${ad.toISOString()}`);
  let y = ANCHOR_BS_YEAR;
  for (;;) {
    const months = BS_MONTH_DAYS[y];
    if (!months) throw new RangeError(`AD date after supported BS range: ${ad.toISOString()}`);
    const yearDays = months.reduce((a, b) => a + b, 0);
    if (serial < yearDays) break;
    serial -= yearDays;
    y++;
  }
  let m = 1;
  while (serial >= daysInBsMonth(y, m)) {
    serial -= daysInBsMonth(y, m);
    m++;
  }
  return { y, m, d: serial + 1 };
}

/** "2083-03-27" */
export function formatMiti(bs: BsDate): string {
  return `${bs.y}-${String(bs.m).padStart(2, "0")}-${String(bs.d).padStart(2, "0")}`;
}

export function parseMiti(miti: string): BsDate {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(miti);
  if (!m) throw new Error(`bad miti string: ${miti}`);
  const bs = { y: +m[1], m: +m[2], d: +m[3] };
  if (!isValidBs(bs)) throw new RangeError(`invalid miti: ${miti}`);
  return bs;
}

export function bsMonthName(m: number): string {
  if (m < 1 || m > 12) throw new RangeError(`bad BS month ${m}`);
  return BS_MONTHS[m - 1];
}

/**
 * Nepali fiscal year runs Shrawan (month 4) → Ashadh (month 3).
 * Ashadh 2083 falls in FY "2082/83".
 */
export function fiscalYearOf(bs: BsDate): string {
  const startYear = bs.m >= 4 ? bs.y : bs.y - 1;
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export function todayBs(now: Date = new Date()): BsDate {
  return adToBs(now);
}
