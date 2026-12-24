import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanHealthKit,readHealthKit} from '../src/native/healthKit.ts';
import {healthTotal,measuredSteps,stepTotal} from '../src/native/healthPresentation.ts';
const result=cleanHealthKit({status:'ready',days:[{day:'2026-12-23',steps:0,activeCalories:0},{day:'2026-12-24',steps:1800,avgBpm:88,distanceM:1200},{day:'not-date',steps:999}],latestWeightKg:null,workouts:[]});
test('blank or denied measurements are missing, actual zero is retained',()=>{
 assert.equal(result.days.length,2);assert.equal(result.days[0].steps,0);assert.equal(result.days[1].sleepHours,null);assert.equal(result.latestWeightKg,null);
 assert.deepEqual(healthTotal(result,['2026-12-23','2026-12-24'],'activeCalories'),{value:0,count:1});
 assert.deepEqual(healthTotal(result,['2026-12-24'],'sleepHours'),{value:null,count:0});
});
test('step sources are never summed for the same day',()=>{
 const rows=[{day:'2026-12-23',steps:100,measuredAt:1},{day:'2026-12-24',steps:900,measuredAt:1},{day:'2026-12-25',steps:300,measuredAt:1}];
 assert.deepEqual(measuredSteps(result,rows,'2026-12-23'),{steps:0,source:'health'});
 assert.deepEqual(stepTotal(result,rows,['2026-12-23','2026-12-24','2026-12-25']),{value:2100,count:3,source:'mixed'});
 assert.deepEqual(stepTotal(null,[],['2026-12-24']),{value:null,count:0,source:null});
});
test('web never fabricates HealthKit data or claims a permission grant',async()=>{
 const r=await readHealthKit(true);assert.equal(r.status,'unavailable');assert.equal(r.days.length,0);assert.equal(r.latestWeightKg,null);
 assert.equal(cleanHealthKit({status:'notDetermined',days:result.days}).days.length,0);
});
