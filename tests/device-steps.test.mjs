import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanReadings, dayKeys, periodTotal, readDeviceSteps } from '../src/native/deviceSteps.ts';

test('motion data uses local dates and only measured history', () => {
  const now = new Date(2026, 11, 23, 12).getTime();
  const days = dayKeys(2, new Date(now));
  assert.deepEqual(days, ['2026-12-22','2026-12-23']);
  const readings = cleanReadings([
    {day: days[0], steps: 12, measuredAt: now-1000},
    {day: days[1], steps: 0, measuredAt: now},
    {day: days[1], steps: 7, measuredAt: now-1},
    {day: '2026-12-24', steps: 10, measuredAt: now},
    {day: days[1], steps: -1, measuredAt: now},
    {day: days[1], steps: 100, measuredAt: now+600001},
  ], now);
  assert.deepEqual(readings.map(r=>r.steps), [12,0]);
  assert.equal(periodTotal(readings, days),12);
  assert.equal(periodTotal(readings, ['2026-12-21',...days]),null);
});
test('web never fabricates or requests motion data', async () => {
  assert.deepEqual(await readDeviceSteps(true), {status:'unavailable', readings:[]});
  assert.deepEqual(await readDeviceSteps(false), {status:'unavailable', readings:[]});
});
