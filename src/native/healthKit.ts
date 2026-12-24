import { Capacitor, registerPlugin } from '@capacitor/core';

export type HealthKitStatus = 'ready' | 'notDetermined' | 'unavailable' | 'error';
export interface HealthDay {
  day: string;
  steps: number | null; distanceM: number | null; activeCalories: number | null;
  dietaryCalories: number | null; exerciseMinutes: number | null; flights: number | null;
  avgBpm: number | null; minBpm: number | null; maxBpm: number | null; restingBpm: number | null;
  sleepHours: number | null; sleepStart: string | null; sleepEnd: string | null;
}
export interface HealthWorkout {
  id: string; type: 'walking' | 'running' | 'hiking' | 'cycling' | 'other';
  start: string; end: string; durationSec: number; distanceM: number | null; calories: number | null;
}
export interface HealthKitResult {
  status: HealthKitStatus;
  days: HealthDay[];
  workouts: HealthWorkout[];
  latestWeightKg: number | null;
  latestWeightAt: string | null;
  heightCm: number | null;
}
interface HealthBridge {
  requestHealth(): Promise<unknown>;
  readHealth(): Promise<unknown>;
}
const plugin = registerPlugin<HealthBridge>('StepStampHealth');
export const healthKitSupported = () => Capacitor.isNativePlatform() &&
  Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('StepStampHealth');
const empty = (status: HealthKitStatus): HealthKitResult => ({
  status, days: [], workouts: [], latestWeightKg: null, latestWeightAt: null, heightCm: null
});
const number = (x: unknown): number | null => typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null;
const date = (x: unknown): string | null => typeof x === 'string' && Number.isFinite(Date.parse(x)) ? x : null;
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const dayKey = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) &&
  Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
export function cleanHealthKit(input: unknown): HealthKitResult {
  if (!record(input)) return empty('error');
  if (input.status !== 'ready') return empty(input.status === 'notDetermined' || input.status === 'unavailable' ? input.status : 'error');
  const days = new Map<string, HealthDay>();
  for (const row of Array.isArray(input.days) ? input.days : []) {
    if (!record(row) || !dayKey(row.day)) continue;
    days.set(row.day, {
      day: row.day, steps: number(row.steps), distanceM: number(row.distanceM),
      activeCalories: number(row.activeCalories), dietaryCalories: number(row.dietaryCalories),
      exerciseMinutes: number(row.exerciseMinutes), flights: number(row.flights),
      avgBpm: number(row.avgBpm), minBpm: number(row.minBpm), maxBpm: number(row.maxBpm),
      restingBpm: number(row.restingBpm), sleepHours: number(row.sleepHours),
      sleepStart: date(row.sleepStart), sleepEnd: date(row.sleepEnd)
    });
  }
  const workouts = new Map<string, HealthWorkout>();
  for (const row of Array.isArray(input.workouts) ? input.workouts : []) {
    if (!record(row) || typeof row.id !== 'string' || !row.id) continue;
    const start = date(row.start), end = date(row.end), durationSec = number(row.durationSec);
    if (!start || !end || Date.parse(end) < Date.parse(start) || durationSec === null) continue;
    const type = row.type === 'walking' || row.type === 'running' || row.type === 'hiking' || row.type === 'cycling' ? row.type : 'other';
    workouts.set(row.id, {id: row.id, type, start, end, durationSec, distanceM: number(row.distanceM), calories: number(row.calories)});
  }
  const weight = number(input.latestWeightKg), height = number(input.heightCm);
  return { status: 'ready', days: [...days.values()].sort((a,b) => a.day.localeCompare(b.day)),
    workouts: [...workouts.values()].sort((a,b) => Date.parse(b.start) - Date.parse(a.start)),
    latestWeightKg: weight && weight > 0 ? weight : null,
    latestWeightAt: weight && weight > 0 ? date(input.latestWeightAt) : null,
    heightCm: height && height > 0 ? height : null };
}
/** Request only after a deliberate user gesture. 'ready' never proves each read grant. */
export async function readHealthKit(request = false): Promise<HealthKitResult> {
  if (!healthKitSupported()) return empty('unavailable');
  try { return cleanHealthKit(await (request ? plugin.requestHealth() : plugin.readHealth())); }
  catch { return empty('error'); }
}
