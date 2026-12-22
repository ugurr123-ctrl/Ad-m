import { Capacitor, registerPlugin } from '@capacitor/core';
import { localDate } from '../workout/metrics';

export type MotionStatus = 'authorized' | 'notDetermined' | 'denied' | 'restricted' | 'unavailable' | 'error';
export interface StepReading { day: string; steps: number; measuredAt: number; }
export interface MotionResult { status: MotionStatus; readings: StepReading[]; }
interface MotionBridge {
  status(): Promise<{ status: MotionStatus }>;
  requestSteps(): Promise<MotionResult>;
  readSteps(): Promise<MotionResult>;
}
const plugin = registerPlugin<MotionBridge>('StepStampMotion');
export function motionSupported() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('StepStampMotion');
}
export function dayKeys(count: number, now = new Date()) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  return Array.from({ length: count }, (_, index) => {
    const d = new Date(day);
    d.setDate(day.getDate() - (count - 1 - index));
    return localDate(d);
  });
}
export function cleanReadings(input: unknown, now = Date.now()): StepReading[] {
  if (!Array.isArray(input)) return [];
  const allowed = new Set(dayKeys(30, new Date(now)));
  const map = new Map<string, StepReading>();
  for (const value of input) {
    if (!value || typeof value !== 'object' || !allowed.has(value.day) ||
      !Number.isSafeInteger(value.steps) || value.steps < 0 ||
      !Number.isFinite(value.measuredAt) || value.measuredAt <= 0 ||
      value.measuredAt > now + 60_000) continue;
    if (value.measuredAt >= (map.get(value.day)?.measuredAt ?? 0)) {
      map.set(value.day, { day: value.day, steps: value.steps, measuredAt: value.measuredAt });
    }
  }
  return [...map.values()].sort((a,b) => a.day.localeCompare(b.day));
}
export function periodTotal(readings: StepReading[], days: string[]): number | null {
  const values = new Map(readings.map(r => [r.day, r.steps]));
  return days.every(day => values.has(day)) ? days.reduce((total, day) => total + values.get(day)!, 0) : null;
}
export async function readDeviceSteps(request: boolean): Promise<MotionResult> {
  if (!motionSupported()) return { status: 'unavailable', readings: [] };
  try {
    const result = await (request ? plugin.requestSteps() : plugin.readSteps());
    if (!['authorized','notDetermined','denied','restricted','unavailable','error'].includes(result.status)) {
      return { status: 'error', readings: [] };
    }
    return { status: result.status, readings: result.status === 'authorized' ? cleanReadings(result.readings) : [] };
  } catch {
    return { status: 'error', readings: [] };
  }
}
