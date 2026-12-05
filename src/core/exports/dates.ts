/**
 * Dates relatives des exports planifiés (E9), résolues À L'EXÉCUTION dans le fuseau de l'org, et
 * calcul de la prochaine exécution (quotidien / hebdo / mensuel / 1er jour ouvré / fin de mois) à
 * une heure locale — correct aux changements d'heure (Europe/Paris : 02:30 inexistant en mars →
 * 03:30 ; ambigu en octobre → première occurrence).
 */
import { zonedParts } from "./format";

export const RELATIVE_RANGES = ["none", "today", "yesterday", "last7days", "last30days", "thisWeek", "lastWeek", "thisMonth", "lastMonth", "thisQuarter", "lastQuarter", "yearToDate", "lastYear"] as const;
export type RelativeRange = (typeof RELATIVE_RANGES)[number];

export const SCHEDULE_FREQUENCIES = ["daily", "weekly", "monthly", "firstBusinessDay", "endOfMonth"] as const;
export type ScheduleFrequency = (typeof SCHEDULE_FREQUENCIES)[number];

interface Ymd { readonly y: number; readonly m: number; readonly d: number }
const iso = ({ y, m, d }: Ymd) => `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const fromUtc = (date: Date): Ymd => ({ y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() });
const addDays = (day: Ymd, n: number): Ymd => fromUtc(new Date(Date.UTC(day.y, day.m - 1, day.d + n)));
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const weekday = (day: Ymd) => new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay(); // 0 = dimanche

export const localToday = (now: Date, timeZone: string): Ymd => {
  const p = zonedParts(now, timeZone);
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day) };
};

/** Intervalle [from, to] inclusif (AAAA-MM-JJ) ; semaines ISO (lundi). */
export const resolveRelativeRange = (range: RelativeRange, now: Date, timeZone: string): { from: string; to: string } | null => {
  const today = localToday(now, timeZone);
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  const quarterStart = (y: number, q: number): Ymd => ({ y, m: q * 3 + 1, d: 1 });
  const q = Math.floor((today.m - 1) / 3);
  switch (range) {
    case "today": return { from: iso(today), to: iso(today) };
    case "yesterday": { const y = addDays(today, -1); return { from: iso(y), to: iso(y) }; }
    case "last7days": return { from: iso(addDays(today, -6)), to: iso(today) };
    case "last30days": return { from: iso(addDays(today, -29)), to: iso(today) };
    case "thisWeek": return { from: iso(monday), to: iso(today) };
    case "lastWeek": return { from: iso(addDays(monday, -7)), to: iso(addDays(monday, -1)) };
    case "thisMonth": return { from: iso({ ...today, d: 1 }), to: iso(today) };
    case "lastMonth": {
      const first = addDays({ ...today, d: 1 }, -1);
      return { from: iso({ ...first, d: 1 }), to: iso(first) };
    }
    case "thisQuarter": return { from: iso(quarterStart(today.y, q)), to: iso(today) };
    case "lastQuarter": {
      const start = q === 0 ? quarterStart(today.y - 1, 3) : quarterStart(today.y, q - 1);
      const endMonth = start.m + 2;
      return { from: iso(start), to: iso({ y: start.y, m: endMonth, d: daysInMonth(start.y, endMonth) }) };
    }
    case "yearToDate": return { from: iso({ y: today.y, m: 1, d: 1 }), to: iso(today) };
    case "lastYear": return { from: iso({ y: today.y - 1, m: 1, d: 1 }), to: iso({ y: today.y - 1, m: 12, d: 31 }) };
    default: return null;
  }
};

/** Instant UTC d'une heure murale locale ; heure inexistante (saut de printemps) → décalée d'autant. */
export const zonedTimeToUtc = (day: Ymd, hour: number, minute: number, timeZone: string): Date => {
  const guess = Date.UTC(day.y, day.m - 1, day.d, hour, minute);
  const offsetAt = (instant: number) => {
    const p = zonedParts(new Date(instant), timeZone);
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second)) - instant;
  };
  const wallMatches = (instant: number) => {
    const p = zonedParts(new Date(instant), timeZone);
    return Number(p.hour) === hour && Number(p.minute) === minute && Number(p.day) === day.d;
  };
  const before = guess - offsetAt(guess - 43_200_000);
  const after = guess - offsetAt(guess + 43_200_000);
  const valid = [before, after].filter(wallMatches);
  // Ambiguïté d'automne : première occurrence ; heure inexistante (printemps) : décalage d'avant la transition.
  return new Date(valid.length ? Math.min(...valid) : before);
};

const firstBusinessDay = (y: number, m: number, holidays: ReadonlySet<string>): Ymd => {
  let day: Ymd = { y, m, d: 1 };
  while ([0, 6].includes(weekday(day)) || holidays.has(iso(day))) day = addDays(day, 1);
  return day;
};

export interface ScheduleSpec {
  readonly frequency: ScheduleFrequency;
  readonly hour: number;
  readonly minute?: number;
  /** Hebdomadaire : 1 = lundi … 7 = dimanche. */
  readonly weekday?: number;
  /** Mensuel : jour du mois (borné au dernier jour). */
  readonly monthDay?: number;
  readonly timeZone: string;
  /** Jours fériés (AAAA-MM-JJ) exclus du « 1er jour ouvré ». */
  readonly holidays?: readonly string[];
}

/** Prochaine exécution strictement après `after`. */
export const nextRunAt = (spec: ScheduleSpec, after: Date): Date => {
  const holidays = new Set(spec.holidays ?? []);
  const minute = spec.minute ?? 0;
  const start = localToday(after, spec.timeZone);
  for (let offset = 0; offset < 400; offset++) {
    const day = addDays(start, offset);
    let candidate: Ymd | null = null;
    switch (spec.frequency) {
      case "daily": candidate = day; break;
      case "weekly": candidate = ((weekday(day) + 6) % 7) + 1 === (spec.weekday ?? 1) ? day : null; break;
      case "monthly": candidate = day.d === Math.min(spec.monthDay ?? 1, daysInMonth(day.y, day.m)) ? day : null; break;
      case "endOfMonth": candidate = day.d === daysInMonth(day.y, day.m) ? day : null; break;
      case "firstBusinessDay": { const fb = firstBusinessDay(day.y, day.m, holidays); candidate = fb.d === day.d ? day : null; break; }
    }
    if (!candidate) continue;
    const at = zonedTimeToUtc(candidate, spec.hour, minute, spec.timeZone);
    if (at.getTime() > after.getTime()) return at;
  }
  return new Date(after.getTime() + 86_400_000);
};
