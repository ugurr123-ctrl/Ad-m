import { localDate } from '../workout/metrics';
import type { StepReading } from '../native/deviceSteps';
import type { WorkoutEntry } from '../types';

export interface StepImport {
  dateISO: string;
  steps: number;
}

const validSteps = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 100_000;

const dayDate = (day: string) => new Date(day + 'T12:00:00');
export function saveStepImport(history: unknown, dateISO: string, steps: number): StepImport[] {
  const rows = new Map<string, StepImport>();
  for (const r of Array.isArray(history) ? history : []) {
    if (r && typeof r.dateISO === 'string' && validSteps(r.steps) &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.dateISO) &&
        Number.isFinite(dayDate(r.dateISO).getTime()) && localDate(dayDate(r.dateISO)) === r.dateISO) {
      rows.set(r.dateISO, {dateISO:r.dateISO, steps:r.steps});
    }
  }
  rows.set(dateISO, {dateISO, steps});
  return [...rows.values()].sort((a,b)=>a.dateISO.localeCompare(b.dateISO)).slice(-30);
}

export function recordedInsights(now: Date, range: 7|30, motion: readonly StepReading[], imports: unknown, workouts: readonly WorkoutEntry[]) {
  const days = Array.from({length:range}, (_,i)=>{
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    d.setDate(d.getDate() - (range-1-i));
    return localDate(d);
  });
  const allowed = new Set(days);
  const recorded = new Map<string,{steps:number;source:'file'|'motion'; measuredAt:number}>();
  for (const r of Array.isArray(imports) ? imports : []) {
    if (r && allowed.has(r.dateISO) && validSteps(r.steps)) recorded.set(r.dateISO,{steps:r.steps,source:'file',measuredAt:0});
  }
  for (const r of motion) {
    if (!allowed.has(r.day) || !validSteps(r.steps) || !Number.isFinite(r.measuredAt) ||
        r.measuredAt <= 0 || r.measuredAt > now.getTime()+60_000 ||
        r.measuredAt < (recorded.get(r.day)?.measuredAt ?? 0)) continue;
    recorded.set(r.day,{steps:r.steps,source:'motion',measuredAt:r.measuredAt});
  }
  const totals = days.map(day => ({day, reading:recorded.get(day) ?? null}));
  const known = totals.filter(row=>row.reading !== null);
  const total = known.length ? known.reduce((sum,r)=>sum+r.reading!.steps,0) : null;
  const best = known.reduce<(typeof totals)[number] | null>((a,b) =>
    !a || b.reading!.steps >= a.reading!.steps ? b : a,null);
  const unique = new Set<string>();
  const duration = (Array.isArray(workouts) ? workouts : []).reduce((sum,w)=>{
    if (w && w.dateISO && allowed.has(w.dateISO) && typeof w.id === 'string' && w.id &&
        !unique.has(w.id) && Number.isFinite(w.durationMin) && w.durationMin > 0 && w.durationMin <= 1440) {
      unique.add(w.id);
      return sum + w.durationMin;
    }
    return sum;
  },0);
  return {totals, knownDays:known.length, today:totals[totals.length-1].reading, total, best,
    average:total === null ? null : Math.round(total / known.length), workoutCount:unique.size, workoutMinutes:duration};
}

export const DAILY_AWARD_THRESHOLDS = [5_000,10_000,20_000] as const;
export const awardProgress = (knownBest: number|null, target: (typeof DAILY_AWARD_THRESHOLDS)[number]) =>
  knownBest === null ? null : Math.min(1,knownBest/target);
