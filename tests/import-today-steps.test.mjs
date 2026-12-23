import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importTodaySteps } from '../src/store/importTodaySteps.ts';
const now = new Date(2026, 11, 22, 12);
const iso = (d,h,m=0) => new Date(2026,11,d,h,m).toISOString();
const record = (from, to, n, sourceName='iPhone') =>
  `<Record value="${n}" endDate="${to}" type="HKQuantityTypeIdentifierStepCount" startDate="${from}" unit="count" sourceName="${sourceName}"/>`;
const xml = (...r) => '<HealthData>'+r.join('')+'</HealthData>';
test('XML totals only dated nonoverlapping step samples and deduplicates identical rows', () => {
  const day = record(iso(22,9),iso(22,9,30),123);
  assert.equal(importTodaySteps(xml(record(iso(21,9),iso(21,10),900),day,day,record(iso(22,10),iso(22,10,40),17)),now),140);
});
test('ambiguous/multi-device records and undated/cross-midnight inputs are not shown as today', () => {
  assert.equal(importTodaySteps(xml(record(iso(22,9),iso(22,9,30),100),record(iso(22,9,15),iso(22,10),50)),now),null);
  assert.equal(importTodaySteps(xml(record(iso(22,9),iso(22,10),100),record(iso(22,10),iso(22,11),50,'Watch')),now),null);
  assert.equal(importTodaySteps(xml(record(iso(21,23),iso(22,1),500)),now),null);
  assert.equal(importTodaySteps('{"steps":100}',now),null);
  assert.equal(importTodaySteps('{"steps":0,"date":"2026-12-22"}',now),0);
});
