import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanPremiumSnapshot, createPremiumClient, PREMIUM_IDS, nativeStoreAvailable} from '../src/native/storeKit.ts';
const month = {id: PREMIUM_IDS.month, period:'month', displayName:'Monthly', displayPrice:'₺59,99'};
const year = {id: PREMIUM_IDS.year, period:'year', displayName:'Yearly', displayPrice:'₺399,99'};
function mock(answers={}) {
  const calls=[];
  const returned = {
    async snapshot() {calls.push('snapshot'); return answers.snapshot ?? {status:'ready', entitled:false, products:[month,year]};},
    async purchase(options) {calls.push(['purchase',options]); return answers.purchase ?? {outcome:'success'};},
    async restore() {calls.push('restore'); return answers.restore ?? {outcome:'success'};},
    async addListener(name, handler) {calls.push(name); handler(); return {async remove(){calls.push('remove');}};},
  };
  return {calls,returned};
}
test('web and unavailable platform cannot access or purchase a subscription', async () => {
  const {calls,returned}=mock();
  const c=createPremiumClient(returned,()=>false);
  assert.equal(nativeStoreAvailable(),false);
  assert.deepEqual(await c.snapshot(),{status:'unavailable',entitled:false,products:[]});
  assert.equal(await c.purchase(PREMIUM_IDS.month),'unavailable');
  assert.equal(await c.restore(),'unavailable');
  assert.equal(await c.listen(()=>{}),null);
  assert.deepEqual(calls,[]);
});
test('only exact known plan IDs and actual localized prices/periods appear', () => {
  assert.deepEqual(cleanPremiumSnapshot({status:'ready',entitled:false,products:[year,month,
    {...month,id:'fake'}, {...year,period:'month'}, {...year,displayPrice:''}] }).products,[month,year]);
  assert.equal(cleanPremiumSnapshot({status:'ready', products:[month,month,year]}).products.length,2);
  assert.equal(cleanPremiumSnapshot({status:'ready', products:[]}).products.length,0);
});
test('any missing or malformed entitlement stays locked; valid empty store stays available for restore',()=>{
  for(const raw of [null,[],{},{status:'ready',entitled:1},{status:'ready',entitled:'true'},{status:'unavailable',entitled:true},{status:'unknown',entitled:true}]) assert.equal(cleanPremiumSnapshot(raw).entitled,false);
  assert.deepEqual(cleanPremiumSnapshot({status:'ready',entitled:false,products:[]}),{status:'ready',entitled:false,products:[]});
  assert.equal(cleanPremiumSnapshot({status:'error',entitled:true,products:[month]}).entitled,true);
  assert.equal(cleanPremiumSnapshot({status:'error',entitled:true,products:[month]}).products.length,0);
});
test('verified purchase result alone does not supply entitlement; every snapshot derives separately',async()=>{
  const {calls,returned}=mock();
  const c=createPremiumClient(returned,()=>true);
  assert.equal(await c.purchase(PREMIUM_IDS.month),'success');
  assert.equal((await c.snapshot()).entitled,false);
  assert.equal(await c.purchase('third-party'),'error');
  assert.deepEqual(calls,[['purchase',{productId:PREMIUM_IDS.month}],'snapshot']);
});
test('pending, cancellation and unverified purchase never transform into success',async()=>{
 for(const outcome of ['pending','cancelled','unverified','unavailable','error','busy','junk']) {
   const {returned}=mock({purchase:{outcome}});
   const c=createPremiumClient(returned,()=>true);
   assert.equal(await c.purchase(PREMIUM_IDS.month),outcome==='junk'?'error':outcome);
   assert.equal((await c.snapshot()).entitled,false);
 }
});
test('restore requires explicit call and verifies current entitlement independently',async()=>{
 const {calls,returned}=mock({snapshot:{status:'ready',entitled:true,products:[]}});
 const c=createPremiumClient(returned,()=>true);
 assert.equal((await c.snapshot()).entitled,true);
 assert.deepEqual(calls,['snapshot']);
 assert.equal(await c.restore(),'success');
 assert.equal((await c.snapshot()).entitled,true);
 assert.deepEqual(calls,['snapshot','restore','snapshot']);
});
test('transaction listener can refresh and remove; subsequent revoked/expired snapshot loses entitlement',async()=>{
 const {calls,returned}=mock();
 let active=true;
 returned.snapshot=async()=>({status:'ready',entitled:active,products:[]});
 const c=createPremiumClient(returned,()=>true);
 let fired=0;
 const handle=await c.listen(()=>{fired++});
 assert.equal(fired,1);
 assert.equal((await c.snapshot()).entitled,true);
 active=false;
 assert.equal((await c.snapshot()).entitled,false);
 await handle.remove();
 assert.deepEqual(calls,['storeChanged','remove']);
});
test('broken bridge fails safely without fake prices or entitlement',async()=>{
 const {returned}=mock();
 for(const op of ['snapshot','purchase','restore','addListener']) returned[op]=async()=>{throw new Error('bridge disconnected');};
 const c=createPremiumClient(returned,()=>true);
 assert.deepEqual(await c.snapshot(), {status:'error',entitled:false,products:[]});
 assert.equal(await c.purchase(PREMIUM_IDS.year),'error');
 assert.equal(await c.restore(),'error');
 assert.equal(await c.listen(()=>{}),null);
});
test('Swift bridge uses StoreKit 2, verified current entitlements, explicit sync and foreground updates',()=>{
 const swift=readFileSync(new URL('../ios/App/App/StepStampStorePlugin.swift',import.meta.url),'utf8');
 assert.match(swift,/import StoreKit/);
 assert.match(swift,/Transaction\.currentEntitlements/);
 assert.match(swift,/case \.verified\(let transaction\)/);
 assert.match(swift,/transaction\.revocationDate == nil, !transaction\.isUpgraded/);
 assert.match(swift,/Transaction\.updates/);
 assert.match(swift,/UIApplication\.didBecomeActiveNotification/);
 assert.match(swift,/\.displayPrice/);
 assert.match(swift,/product\.purchase\(\)/);
 assert.match(swift,/case \.pending/);
 assert.match(swift,/case \.userCancelled/);
 assert.match(swift,/#available\(iOS 15\.0/);
 assert.equal((swift.match(/AppStore\.sync\(\)/g)||[]).length,1);
 assert.match(swift,/@objc public func restore[\s\S]*AppStore\.sync\(\)/);
 assert.doesNotMatch(swift,/UserDefaults|HealthKit|URLSession/);
});
test('Premium panel displays localized actual price and duration, restore and legal links but no fake web pricing',async()=>{
 const {default:React}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {StepPremiumPanel}=await import('../src/components/StepPremiumPanel.tsx');
 const stub={action:null,message:null,refresh:async()=>{},purchase:async()=>{},restore:async()=>{}};
 const render=(premium)=>renderToStaticMarkup(React.createElement(StepPremiumPanel,
   {premium:{...stub,...premium},lang:'tr', onPrivacy:()=>{}}));
 const native=render({status:'ready',entitled:false,products:[month,year]});
 for(const text of ['₺59,99','₺399,99','1 ay','1 yıl','Satın alımları geri yükle','Gizlilik Politikası','stdeula','otomatik yenilenir']) assert.ok(native.includes(text));
 const web=render({status:'unavailable',entitled:false,products:[]});
 assert.ok(web.includes('desteklenen iPhone'));
 assert.ok(!web.includes('₺') && !web.includes('Aylık abonelik'));
 const active=render({status:'ready',entitled:true,products:[month,year]});
 assert.ok(active.includes('App Store ile doğrulandı'));
 assert.ok(!active.includes('₺'));
});
test('trial days are accepted only as exactly seven numeric days from the native bridge',()=>{
 for(const trialDays of [undefined,null,1,3,8,30,'7',true]){
   assert.equal(cleanPremiumSnapshot({status:'ready',entitled:false,products:[{...month,trialDays}]}).products[0].trialDays,undefined);
 }
 assert.equal(cleanPremiumSnapshot({status:'ready',entitled:false,products:[{...month,trialDays:7}]}).products[0].trialDays,7);
});
test('trial click forwards explicit trial expectation; no expectation for regular plan',async()=>{
 const {calls,returned}=mock();
 const c=createPremiumClient(returned,()=>true);
 await c.purchase(PREMIUM_IDS.month,true);
 await c.purchase(PREMIUM_IDS.year,false);
 assert.deepEqual(calls,[['purchase',{productId:PREMIUM_IDS.month,expectTrial:true}],['purchase',{productId:PREMIUM_IDS.year}]]);
});
test('iOS validates actual free offer period and eligibility before advertising or accepting trial purchase',()=>{
 const swift=readFileSync(new URL('../ios/App/App/StepStampStorePlugin.swift',import.meta.url),'utf8');
 for(const pattern of [/subscription\.introductoryOffer/,/offer\.paymentMode == \.freeTrial/,/offer\.price == 0/,/offer\.periodCount == 1/,/offer\.period\.unit == \.day && offer\.period\.value == 7/,/offer\.period\.unit == \.week && offer\.period\.value == 1/,/await subscription\.isEligibleForIntroOffer/,/if await eligibleSevenDayTrial\(product\)/,/call\.getBool\("expectTrial"\) == true[\s\S]*guard await eligibleSevenDayTrial\(product\)/]) assert.match(swift,pattern);
});
test('all eight supported languages disclose trial only for eligible plans, regular price and interval',async()=>{
 const {default:React}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {StepPremiumPanel}=await import('../src/components/StepPremiumPanel.tsx');
 const {premiumText,regularRenewal}=await import('../src/components/premiumCopy.ts');
 const stub={action:null,message:null,refresh:async()=>{},purchase:async()=>{},restore:async()=>{}};
 for(const lang of ['tr','en','de','fr','es','it','ru','ar']){
   const render=(products)=>renderToStaticMarkup(React.createElement(StepPremiumPanel,{premium:{...stub,status:'ready',entitled:false,products},lang,onPrivacy:()=>{}}));
   const eligible=render([{...month,trialDays:7},year]);
   const regular=render([month,year]);
   assert.ok(eligible.includes(premiumText(lang,'trial')),lang);
   assert.ok(eligible.includes(premiumText(lang,'then')),lang);
   assert.ok(eligible.includes(month.displayPrice)&&eligible.includes(year.displayPrice),lang);
   assert.ok(eligible.includes(premiumText(lang,'month'))&&eligible.includes(premiumText(lang,'year')),lang);
   assert.ok(!regular.includes(premiumText(lang,'trial')),lang);
   assert.ok(!regular.includes(premiumText(lang,'trialTitle')),lang);
   assert.ok(regular.replaceAll('&gt;', '>').replaceAll('&#x27;', "'").includes(regularRenewal(lang)),lang);
 }
});
