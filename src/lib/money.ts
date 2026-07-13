/**
 * All money is stored as integer paisa (1 NPR = 100 paisa).
 * VAT is 13% throughout (Nepal IRD).
 */

export const VAT_RATE_PCT = 13;

/** Output/input VAT on a taxable amount, rounded to the nearest paisa. */
export function vat13(taxablePaisa: number): number {
  assertInt(taxablePaisa);
  return Math.round((taxablePaisa * VAT_RATE_PCT) / 100);
}

/** taxable + VAT */
export function withVat(taxablePaisa: number): number {
  return taxablePaisa + vat13(taxablePaisa);
}

/** Extract the taxable part from a VAT-inclusive total (13%). */
export function taxableFromGross(grossPaisa: number): number {
  assertInt(grossPaisa);
  return Math.round((grossPaisa * 100) / (100 + VAT_RATE_PCT));
}

function assertInt(n: number) {
  if (!Number.isInteger(n)) {
    throw new Error(`money must be integer paisa, got ${n}`);
  }
}

/** Nepali digit grouping: last 3 digits, then groups of 2 → 2,93,150 */
export function groupNepali(rupees: number | string): string {
  const s = String(rupees);
  if (s.length <= 3) return s;
  const head = s.slice(0, -3);
  const tail = s.slice(-3);
  return head.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + tail;
}

export type MoneyFormat = {
  /** "auto" hides ".00"; "always" keeps two decimals */
  decimals?: "auto" | "always";
  /** prefix with "NPR " */
  npr?: boolean;
};

/** 29154 → "291.54" · 3646000 → "36,460" (auto) or "36,460.00" (always) */
export function formatMoney(paisa: number, opts: MoneyFormat = {}): string {
  assertInt(paisa);
  const { decimals = "auto", npr = false } = opts;
  const sign = paisa < 0 ? "−" : "";
  const abs = Math.abs(paisa);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;
  let out = groupNepali(rupees);
  if (decimals === "always" || p !== 0) {
    out += "." + String(p).padStart(2, "0");
  }
  return `${npr ? "NPR " : ""}${sign}${out}`;
}

/** 43400000 paisa (NPR 4,34,000) → "NPR 4.34L" */
export function formatLakh(paisa: number): string {
  assertInt(paisa);
  const lakh = paisa / 100 / 100000;
  return `NPR ${lakh.toFixed(2)}L`;
}

// ── Amount in words (Nepali/Indian numbering: crore, lakh) ─────────

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const TENS = [
  "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy",
  "Eighty", "Ninety",
];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return TENS[t] + (o ? " " + ONES[o] : "");
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (h) parts.push(ONES[h] + " Hundred");
  if (rest) parts.push(twoDigits(rest));
  return parts.join(" ");
}

/** Integer rupees → words in the crore/lakh system. */
export function rupeesInWords(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new Error(`bad rupee amount ${n}`);
  if (n === 0) return "Zero";
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (crore) parts.push(rupeesInWords(crore) + " Crore");
  if (lakh) parts.push(twoDigits(lakh) + " Lakh");
  if (thousand) parts.push(twoDigits(thousand) + " Thousand");
  if (rest) parts.push(threeDigits(rest));
  return parts.join(" ");
}

/**
 * 29154 → "Two Hundred Ninety One Rupees and Fifty Four Paisa only."
 * Matches the wording on the prototype tax invoice.
 */
export function amountInWords(paisa: number): string {
  assertInt(paisa);
  if (paisa < 0) throw new Error("amountInWords: negative amount");
  const rupees = Math.floor(paisa / 100);
  const p = paisa % 100;
  let out = `${rupeesInWords(rupees)} Rupees`;
  if (p) out += ` and ${twoDigits(p)} Paisa`;
  return out + " only.";
}
