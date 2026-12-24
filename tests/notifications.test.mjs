import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotificationClient, normalizeNotificationState, parseReminderTime, formatReminderTime, canSchedule, loadReminderTimes, saveReminderTimes, DEFAULT_REMINDER_TIMES } from '../src/native/notifications.ts';
function mockBridge() {
  const state = {permission:'notDetermined',alertsEnabled:false,daily:{},testPending:false};
  const calls = [];
  const copy = () => structuredClone(state);
  return {state,calls, bridge:{
    status:async()=>{calls.push('status');return copy()},
    requestPermission:async()=>{calls.push('permission');state.permission='authorized';state.alertsEnabled=true;return copy()},
    scheduleDaily:async({slot,hour,minute})=>{calls.push(slot);if(state.permission==='authorized')state.daily[slot]={hour,minute};return copy()},
    scheduleTest:async()=>{calls.push('test');if(state.permission==='authorized')state.testPending=true;return copy()},
    cancel:async({slot})=>{calls.push('cancel:'+slot);if(slot==='test')state.testPending=false;else delete state.daily[slot];return copy()},
    openSettings:async()=>{calls.push('settings');return {opened:true}}
  }};
}
test('reading status does not request permission or schedule',async()=>{
  const {bridge,calls}=mockBridge();
  const client=createNotificationClient(bridge);
  const state=await client.status();
  assert.equal(canSchedule(state),false);
  assert.deepEqual(calls,['status']);
  assert.deepEqual(state.daily,{});
  assert.equal(state.testPending,false);
});
test('permission explicit; daily reminders and one-shot test independent', async ()=>{
  const {bridge,state,calls}=mockBridge();
  const client=createNotificationClient(bridge);
  assert.equal(canSchedule(await client.requestPermission()),true);
  await client.scheduleDaily('morning','07:30','tr');
  await client.scheduleDaily('evening','21:15','en');
  await client.scheduleDaily('morning','08:00','tr');
  await client.scheduleTest('tr');
  assert.deepEqual((await client.status()).daily,{morning:{hour:8,minute:0},evening:{hour:21,minute:15}});
  assert.equal((await client.cancel('morning')).testPending,true);
  assert.deepEqual(state.daily,{evening:{hour:21,minute:15}});
  assert.equal((await client.cancel('test')).testPending,false);
  assert.deepEqual(state.daily,{evening:{hour:21,minute:15}});
  assert.equal(calls.filter(c=>c==='permission').length,1);
});
test('revoked permission is reflected without making new permission request',async()=>{
  const {bridge,state,calls}=mockBridge();
  const client=createNotificationClient(bridge);
  await client.requestPermission();
  await client.scheduleDaily('morning','09:00','tr');
  state.permission='denied';state.alertsEnabled=false;
  assert.equal(canSchedule(await client.status()),false);
  await client.scheduleDaily('evening','20:00','tr');
  assert.equal(state.daily.evening,undefined);
  assert.deepEqual((await client.cancel('morning')).daily,{});
  assert.equal(calls.filter(c=>c==='permission').length,1);
});
test('browser cannot claim permission, pending notifications, or opening settings',async()=>{
  const c=createNotificationClient(null);
  for(const reply of [await c.status(),await c.requestPermission(),await c.scheduleDaily('morning','00:00','tr'),await c.scheduleTest('tr'),await c.cancel('test')]){
    assert.equal(reply.permission,'unavailable'); assert.equal(reply.testPending,false); assert.deepEqual(reply.daily,{});
  }
  assert.equal(await c.openSettings(),false);
});
test('native malformed and rejected results fail closed',async()=>{
  const {bridge}=mockBridge();
  bridge.status=async()=>{throw Error('bridge error')};
  assert.equal((await createNotificationClient(bridge).status()).permission,'error');
  assert.equal(normalizeNotificationState({permission:'made-up',testPending:true}).testPending,false);
  const state=normalizeNotificationState({permission:'authorized',daily:{morning:{hour:24,minute:30},evening:{hour:20,minute:59},untracked:{hour:12,minute:0}},testPending:false});
  assert.deepEqual(state.daily,{evening:{hour:20,minute:59}});
});
test('time validation and local preference persistence do not schedule',async()=>{
  const {bridge,calls}=mockBridge();
  assert.deepEqual(parseReminderTime('00:00'),{hour:0,minute:0});
  assert.deepEqual(parseReminderTime('23:59'),{hour:23,minute:59});
  for(const value of ['24:00','00:60','08:1','abc',''])assert.equal(parseReminderTime(value),null);
  assert.equal(formatReminderTime({hour:3,minute:4}),'03:04');
  assert.equal((await createNotificationClient(bridge).scheduleDaily('morning','24:00','tr')).permission,'error');
  assert.deepEqual(calls,[]);
  let value;const storage={getItem:()=>value,setItem:(_,v)=>{value=v}};
  assert.deepEqual(loadReminderTimes(storage),DEFAULT_REMINDER_TIMES);
  saveReminderTimes({morning:'07:15',evening:'23:00'},storage);
  assert.deepEqual(loadReminderTimes(storage),{morning:'07:15',evening:'23:00'});
  value='{"morning":"bad","evening":"08:10"}';
  assert.deepEqual(loadReminderTimes(storage),{morning:'09:00',evening:'08:10'});
});
