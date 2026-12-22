import {test} from 'node:test';
import assert from 'node:assert/strict';
import {approximateCurrentLocation,mapHref,recordedDaySteps,weeklyStepsStorage} from '../src/friends/share.ts';

test('shares only dated steps, preferring the dated total without double counting workouts', () => {
  const day = new Date(2026,11,20,12);
  const workouts = [{dateISO:'2026-12-19',steps:2000},{dateISO:'2026-12-20',steps:540},{dateISO:'2026-12-20',steps:340},{steps:555}];
  globalThis.localStorage={getItem:key=>key===weeklyStepsStorage ? JSON.stringify({steps:{'2026-12-19':9942,'2026-12-20':1234}}):null};
  assert.deepEqual(recordedDaySteps(workouts,day),{day:'2026-12-20',steps:1234,source:'day'});
  globalThis.localStorage={getItem:()=>JSON.stringify({steps:{'2026-12-19':9999}})};
  assert.deepEqual(recordedDaySteps(workouts,day),{day:'2026-12-20',steps:880,source:'workouts'});
  assert.equal(recordedDaySteps(workouts.slice(0,1),day),null);
  delete globalThis.localStorage;
});

test('location request is one-shot, rounds on this device, and rejects unusable fixes', async () => {
  globalThis.window={isSecureContext:true};
  let count=0, opts, accurate=38;
  Object.defineProperty(globalThis.navigator,'geolocation',{configurable:true,value:{
    getCurrentPosition(ok,_bad,options){count++;opts=options;ok({coords:{latitude:40.783491,longitude:29.301849,accuracy:accurate}});}
  }});
  const p=await approximateCurrentLocation();
  assert.deepEqual(p,{lat:40.78,lon:29.30});
  assert.equal(count,1);
  assert.equal(opts.maximumAge,0);
  assert.equal(opts.enableHighAccuracy,false);
  assert.deepEqual(new URL(mapHref(p)).searchParams.get('mlat'),'40.78');
  accurate=1250;
  await assert.rejects(approximateCurrentLocation(),{reason:'accuracy'});
  globalThis.window.isSecureContext=false;
  await assert.rejects(approximateCurrentLocation(),{reason:'unsupported'});
  assert.equal(count,2);
  delete globalThis.navigator.geolocation;
  delete globalThis.window;
});

test('native sharing only selects an authorized current dated reading; no manual fallback for stale or denied readings',()=>{
  const now=new Date(2026,11,20,12), day='2026-12-20';
  const source={enabled:true,day,status:'authorized',refreshing:false,readings:[{day,steps:2123,measuredAt:now.getTime()-30000}]};
  assert.deepEqual(recordedDaySteps([],now,source),{day,steps:2123,source:'device'});
  assert.equal(recordedDaySteps([],now,{...source,status:'denied'}),null);
  assert.equal(recordedDaySteps([],now,{...source,refreshing:true}),null);
  assert.equal(recordedDaySteps([],now,{...source,readings:[{...source.readings[0],measuredAt:now.getTime()-301000}]}),null);
});
