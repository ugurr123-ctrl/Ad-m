import {test} from 'node:test';
import assert from 'node:assert/strict';
import {measuredChallengeProgress} from '../src/native/challengeProgress.ts';
import {cleanHealthKit} from '../src/native/healthKit.ts';
const now=new Date(2026,11,24,12); // Thursday
const health=cleanHealthKit({status:'ready',days:[{day:'2026-12-21',steps:12000},{day:'2026-12-22',steps:0},{day:'2026-12-24',steps:6000},{day:'2026-12-25',steps:10000}]});
const challenge={id:'synthetic',type:'daily',unit:'adım',target:5000,currentProgress:99999,started:true};
test('daily challenge is real, never stale stored progress',()=>{
 const a=measuredChallengeProgress(challenge,health,[],now);assert.equal(a.progress,6000);assert.equal(a.pct,100);
 const b=measuredChallengeProgress(challenge,null,[],now);assert.equal(b.progress,null);assert.equal(b.pct,null);
});
test('weekly challenge counts achieved days, distinguishes actual zero, ignores future and double counts',()=>{
 const a=measuredChallengeProgress({...challenge,type:'weekly',unit:'gün',target:10000},health,[{day:'2026-12-21',steps:90000,measuredAt:1}],now);
 assert.equal(a.known,3);assert.equal(a.progress,1);assert.equal(a.goal,7);assert.equal(a.checks[1],false);assert.equal(a.checks[2],null);assert.equal(a.checks[4],null);assert.equal(a.pct,14);
 const custom=measuredChallengeProgress({...challenge,type:'weekly',unit:'adım',target:20000},health,[],now);
 assert.equal(custom.progress,18000);assert.equal(custom.pct,90);
});
