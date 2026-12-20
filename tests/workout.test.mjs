import assert from 'node:assert/strict';
import { test } from 'node:test';
import {activeCalories, routeSample, distanceBetween, displayedPace, localDate} from '../src/workout/metrics.ts';
const p={lat:40,lon:29,at:5000,accuracy:6,segment:0};
test('rejects invalid and inaccurate locations',()=>{
 assert.equal(routeSample(undefined,{...p,lat:91},'Koşu'),null);
 assert.equal(routeSample(undefined,{...p,accuracy:90},'Koşu'),null);
});
test('uses real deltas; rejects stationary jitter, repeats and jumps',()=>{
 assert.equal(routeSample(p,p,'Koşu'),null);
 assert.equal(routeSample(p,{...p,lat:40.00001,at:10000},'Koşu'),null);
 assert.equal(routeSample(p,{...p,lat:40.01,at:10000},'Koşu'),null);
 const segment=routeSample(p,{...p,lat:40.00011,at:10000},'Koşu');
 assert.ok(segment.meters>12 && segment.meters<13);
});
test('pauses and lost fixes do not connect distant segments',()=>{
 assert.equal(routeSample(p,{...p,lat:41,at:10000,segment:1},'Koşu').meters,0);
 const resumed=routeSample(p,{...p,lat:41,at:100000},'Koşu');
 assert.equal(resumed.meters,0);
 assert.equal(resumed.point.segment,1);
});
test('shortest path handles antimeridian',()=>assert.ok(distanceBetween({lat:0,lon:179.9999},{lat:0,lon:-179.9999})<23));
test('pace and calories are based on inputs, not invented steps',()=>{
 assert.equal(activeCalories('Koşu',1800,5000,0),null);
 assert.equal(activeCalories('Koşu',1800,5000,70),323);
 assert.equal(displayedPace(5000,1500,1000),'5:00');
 assert.equal(displayedPace(0,1500,1000),'—');
 assert.match(localDate(new Date()),/^\d{4}-\d{2}-\d{2}$/);
});
