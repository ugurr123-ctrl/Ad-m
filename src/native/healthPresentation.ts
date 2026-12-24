import type { HealthKitResult, HealthDay } from './healthKit';
import type { StepReading } from './deviceSteps';

export type NumericHealthKey = { [K in keyof HealthDay]: HealthDay[K] extends number|null ? K : never }[keyof HealthDay];
export const healthDay = (result: HealthKitResult|null, day: string) => result?.days.find(row => row.day === day);
export function healthTotal(result: HealthKitResult|null, keys: string[], metric: NumericHealthKey) {
  const measured = keys.flatMap(day => {
    const value = healthDay(result, day)?.[metric];
    return typeof value === 'number' && Number.isFinite(value) ? [value] : [];
  });
  return { value: measured.length ? measured.reduce((a,b)=>a+b,0) : null, count: measured.length };
}
export function measuredSteps(result: HealthKitResult|null, device: readonly StepReading[], day: string) {
  const measured = healthDay(result, day)?.steps;
  if (measured != null) return {steps: measured, source:'health' as const};
  const reading = device.find(row => row.day === day);
  return reading ? {steps: reading.steps, source:'device' as const} : null;
}
export function stepTotal(result: HealthKitResult|null, device: readonly StepReading[], keys:string[]) {
  const measured = keys.map(day=>measuredSteps(result,device,day)).filter(x=>x!==null);
  const sources = new Set(measured.map(x=>x.source));
  return {value: measured.length ? measured.reduce((a,x)=>a+x.steps,0):null, count:measured.length,
    source:sources.size===2?'mixed':(measured[0]?.source??null)};
}
