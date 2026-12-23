import assert from 'node:assert/strict';
import test from 'node:test';
import { recordedInsights, saveStepImport, awardProgress } from '../src/store/insightsHistory.ts';

const now = new Date(2026,11,23,12);
const day = '2026-12-23';

test('fresh Insights does not silently fill missing health records, trends or awards', () => {
  const view = recordedInsights(now,30,[],undefined,[]);
  assert.equal(view.knownDays,0);
  assert.equal(view.today,null);
  assert.equal(view.average,null);
  assert.equal(view.best,null);
  assert.equal(view.total,null);
  assert.equal(awardProgress(null,5000),null);
});

test('record valid current and historical imports, select newer exact totals, never add duplicate sources', () => {
  const history=saveStepImport(saveStepImport(saveStepImport([],day,9000),'2026-12-22',0),day,10000);
  const view=recordedInsights(now,7,[
    {day,steps:5000,measuredAt:now.getTime()-1000},
    {day,steps:6100,measuredAt:now.getTime()},
    {day:'2026-12-25',steps:100000,measuredAt:now.getTime()},
  ],history,[]);
  assert.equal(history.length,2);
  assert.equal(view.total,6100);
  assert.equal(view.knownDays,2);
  assert.equal(view.average,3050);
  assert.equal(view.best.day,day);
  assert.equal(view.today.source,'motion');
  assert.equal(awardProgress(view.best.reading.steps,5000),1);
  assert.equal(awardProgress(view.best.reading.steps,10000),.61);
  assert.equal(recordedInsights(now,7,[],history,[]).today.steps,10000);
  assert.equal(awardProgress(9999,10000)<1,true);
});

test('undated legacy workouts and future data never become step history; real workout count and time remain', () => {
  const valid={id:'wk1',dateISO:day,steps:7800,durationMin:25};
  const view=recordedInsights(now,7,[],[{dateISO:'invalid',steps:9000},{dateISO:'2026-12-24',steps:5000}],
    [valid,valid,{...valid,id:'wk2',dateISO:undefined},{...valid,id:'wk3',dateISO:'2026-12-17',durationMin:15}]);
  assert.equal(view.total,null);
  assert.equal(view.workoutCount,2);
  assert.equal(view.workoutMinutes,40);
});
