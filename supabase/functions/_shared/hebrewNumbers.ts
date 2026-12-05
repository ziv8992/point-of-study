// Hebrew number words with grammatical gender. Dependency-free.
// num(25, "m") -> "עשרים וחמישה", num(2250, "f") -> "אלפיים מאתיים וחמישים"

export type Gender = "m" | "f";

const UNITS_M = ["", "אחד", "שניים", "שלושה", "ארבעה", "חמישה", "שישה", "שבעה", "שמונה", "תשעה"];
const UNITS_F = ["", "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע"];
const TEENS_M = ["עשרה", "אחד עשר", "שנים עשר", "שלושה עשר", "ארבעה עשר", "חמישה עשר", "שישה עשר", "שבעה עשר", "שמונה עשר", "תשעה עשר"];
const TEENS_F = ["עשר", "אחת עשרה", "שתים עשרה", "שלוש עשרה", "ארבע עשרה", "חמש עשרה", "שש עשרה", "שבע עשרה", "שמונה עשרה", "תשע עשרה"];
const TENS = ["", "", "עשרים", "שלושים", "ארבעים", "חמישים", "שישים", "שבעים", "שמונים", "תשעים"];
const HUNDREDS = ["", "מאה", "מאתיים", "שלוש מאות", "ארבע מאות", "חמש מאות", "שש מאות", "שבע מאות", "שמונה מאות", "תשע מאות"];
const THOUSANDS: Record<number, string> = {
  1: "אלף",
  2: "אלפיים",
  3: "שלושת אלפים",
  4: "ארבעת אלפים",
  5: "חמשת אלפים",
  6: "ששת אלפים",
  7: "שבעת אלפים",
  8: "שמונת אלפים",
  9: "תשעת אלפים",
  10: "עשרת אלפים",
};

function below100(n: number, g: Gender): string {
  if (n < 10) return (g === "f" ? UNITS_F : UNITS_M)[n];
  if (n < 20) return (g === "f" ? TEENS_F : TEENS_M)[n - 10];
  const tens = TENS[Math.floor(n / 10)];
  const u = n % 10;
  return u ? `${tens} ו${(g === "f" ? UNITS_F : UNITS_M)[u]}` : tens;
}

/** Joins number parts with the Hebrew "ו" before the last part (unless it already has an inner "ו"). */
function joinParts(parts: string[]): string {
  if (parts.length > 1) {
    const last = parts.length - 1;
    if (!/ ו/.test(parts[last])) parts[last] = "ו" + parts[last];
  }
  return parts.join(" ");
}

function below1000(n: number, g: Gender): string[] {
  const parts: string[] = [];
  if (Math.floor(n / 100)) parts.push(HUNDREDS[Math.floor(n / 100)]);
  if (n % 100) parts.push(below100(n % 100, g));
  return parts;
}

/** Integer 0..999,999,999 in words. */
export function num(n: number, g: Gender = "f"): string {
  if (!Number.isFinite(n)) return String(n);
  if (n < 0) return "מינוס " + num(-n, g);
  n = Math.floor(n);
  if (n === 0) return "אפס";
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  if (millions) parts.push(millions === 1 ? "מיליון" : `${joinParts(below1000(millions, "m"))} מיליון`);
  if (thousands) parts.push(THOUSANDS[thousands] ?? `${joinParts(below1000(thousands, "m"))} אלף`);
  parts.push(...below1000(rest, g));
  return joinParts(parts);
}

/** Decimal like 3.5 -> "שלוש נקודה חמש". */
export function decimal(text: string, g: Gender = "f"): string {
  const [i, d] = text.split(".");
  const whole = num(Number(i), g);
  if (!d) return whole;
  const frac = /^0+/.test(d) ? d.split("").map((c) => num(Number(c), "f")).join(" ") : num(Number(d), "f");
  return `${whole} נקודה ${frac}`;
}

/** "2" directly before a noun uses the construct form: שני ילדים / שתי פעמים. */
export function two(g: Gender): string {
  return g === "m" ? "שני" : "שתי";
}
