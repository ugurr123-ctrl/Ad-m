import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { recordedBodyValues } from '../src/store/bodyMetrics.ts';

test('fresh body profile leaves weight and height unset and never generates their estimates',()=>{
  const store=fs.readFileSync(new URL('../src/store/AppContext.tsx',import.meta.url),'utf8');
  assert.match(store,/const INITIAL_STATE[\s\S]*?weightKg: 0,\s+heightCm: 0,/);
  assert.deepEqual(recordedBodyValues(6000,0,0,.415),{bmi:null,meters:null,kcal:null});
});
test('entered measurements unlock only their own estimates; BMI requires both',()=>{
  assert.deepEqual(recordedBodyValues(6000,70,0,.415),{bmi:null,meters:null,kcal:240});
  assert.deepEqual(recordedBodyValues(6000,0,170,.415),{bmi:null,meters:4233,kcal:null});
  assert.equal(Math.round(recordedBodyValues(6000,70,170,.415).bmi*10)/10,24.2);
  assert.deepEqual(recordedBodyValues(6000,NaN,999,.415),{bmi:null,meters:null,kcal:null});
});
