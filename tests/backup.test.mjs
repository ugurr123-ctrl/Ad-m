import test from 'node:test';
import assert from 'node:assert/strict';
import { isAppBackup } from '../src/store/validateBackup.ts';

test('rejects malformed collections before application state can be overwritten', () => {
  for (const data of [
    null, {todaySteps:-1}, {todaySteps:5, workouts:null}, {todaySteps:5, workouts:[null]},
    {todaySteps:5, friends:{}}, {todaySteps:5, weeklySteps:[null]},
    {todaySteps:5, challenges:[{id:'c',targetOptions:null}]},
    {todaySteps:5, workouts:[{id:'x',distanceM:20,durationMin:1,route:[null]}]},
  ]) assert.equal(isAppBackup(data), false);
});

test('accepts partial legacy backups and workouts with valid GPS points', () => {
  assert.equal(isAppBackup({todaySteps:0, workouts:[{id:'old',distanceM:400,durationMin:10}]}), true);
  assert.equal(isAppBackup({todaySteps:0, workouts:[{id:'new',distanceM:400,durationMin:10,
    route:[{lat:40,lon:29,at:600,accuracy:8,segment:0}]}]}), true);
});
