import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createStepStampServer } from '../server/index.mjs';

async function start(options = {}) {
  const server = createStepStampServer(options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const close = async () => { if (server.listening) { server.close(); await once(server,'close'); } };
  const client = (initialCookie = '') => {
    let cookie = initialCookie;
    return {
      get cookie() { return cookie; },
      async call(method, path, body, origin = options.origin ?? base) {
        const headers = { ...(cookie ? {cookie} : {}), ...(method !== 'GET' ? {origin} : {}), ...(body === undefined ? {} : {'content-type':'application/json'}) };
        const r = await fetch(base + '/api/friends' + path, {method,headers,body:body === undefined ? undefined : JSON.stringify(body)});
        const set = r.headers.get('set-cookie');
        if (set) cookie=set.split(';')[0];
        return {status:r.status,data:await r.json(),set,cache:r.headers.get('cache-control')};
      }
    };
  };
  return { client, base, close };
}
const password='synthetic-passphrase-123!';
let seq=0;
const post = (client,path,body={}) => path==='/profile'
  ? client.call('POST','/register',{...body,handle:'test_'+(++seq),password})
  : client.call('POST',path,body);
const get = async (client,path='') => {const result=await client.call('GET',path); delete result.data.account; return result;};
const iso = (n) => new Date(n).toISOString();

test('two independent devices: explicit acceptance, no data leak, immediate mutual removal', async () => {
  const app = await start();
  try {
    const a = app.client(), b = app.client(), anonymous = app.client();
    assert.deepEqual((await get(a)).data,{profile:null,friends:[]});
    const pa = await post(a,'/profile',{name:' Ada '});
    const pb = await post(b,'/profile',{name:'Deneme B'});
    assert.notEqual(a.cookie,b.cookie);
    assert.match(pa.set,/HttpOnly/);
    assert.match(pa.set,/SameSite=Lax/);
    assert.equal(pa.data.profile.name,'Ada');
    const invite = await post(a,'/invites');
    assert.equal(invite.status,201);
    assert.equal(invite.cache,'no-store');
    assert.match(invite.data.token,/^[A-Za-z0-9_-]{43}$/);
    const {token,expiresAt} = invite.data;
    assert.deepEqual((await post(anonymous,'/invites/preview',{token})).data,{name:'Ada',expiresAt});
    assert.deepEqual((await get(a)).data.friends,[]);
    assert.deepEqual((await get(b,'/')).data.friends,[]);
    assert.equal((await post(anonymous,'/invites/accept',{token})).status,401);
    assert.equal((await post(a,'/invites/accept',{token})).data.code,'self_invite');
    assert.deepEqual((await post(b,'/invites/accept',{token})).data,{friend:pa.data.profile});
    assert.deepEqual((await get(a)).data.friends,[pb.data.profile]);
    assert.deepEqual((await get(b)).data.friends,[pa.data.profile]);
    assert.deepEqual((await get(anonymous)).data,{profile:null,friends:[]});
    assert.equal((await post(anonymous,'/invites/preview',{token})).status,404);
    assert.equal((await post(b,'/invites/accept',{token})).status,404);
    assert.equal((await anonymous.call('DELETE','/links/'+pa.data.profile.id)).status,401);
    assert.equal((await b.call('DELETE','/links/'+pa.data.profile.id)).status,200);
    assert.deepEqual((await get(a)).data.friends,[]);
    assert.deepEqual((await get(b)).data.friends,[]);
  } finally { await app.close(); }
});

test('invite expiry, issuer-only revocation, and simultaneous redemption', async () => {
  let time = Date.UTC(2026,11,20);
  const app = await start({now:()=>time});
  try {
    const a=app.client(), b=app.client(), c=app.client();
    await post(a,'/profile',{name:'A'}); await post(b,'/profile',{name:'B'}); await post(c,'/profile',{name:'C'});
    const first=(await post(a,'/invites')).data;
    assert.equal(first.expiresAt,iso(time+86_400_000));
    assert.equal((await post(b,'/invites/revoke',first)).status,404);
    assert.equal((await post(a,'/invites/revoke',first)).status,200);
    assert.equal((await post(b,'/invites/preview',first)).status,404);
    const expired=(await post(a,'/invites')).data;
    time+=86_400_001;
    assert.equal((await post(b,'/invites/accept',expired)).status,404);
    const race=(await post(a,'/invites')).data;
    const outcomes=await Promise.all([post(b,'/invites/accept',race),post(c,'/invites/accept',race)]);
    assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,404]);
    assert.equal((await get(a)).data.friends.length,1);
  } finally { await app.close(); }
});

test('cookie security, cross-origin protection, caps and malformed requests', async () => {
  assert.throws(()=>createStepStampServer({production:true}), /HTTPS origin/);
  const origin='https://stepstamp.example';
  const app=await start({origin,production:true});
  try {
    const a=app.client();
    assert.equal((await a.call('POST','/profile',{name:'A'},'https://else.example')).status,403);
    assert.equal((await post(a,'/profile',{name:' '.repeat(3)})).data.code,'name_invalid');
    assert.equal((await post(a,'/profile',{name:'a'.repeat(49)})).data.code,'name_invalid');
    assert.equal((await post(a,'/profile',{name:'a'.repeat(3000)})).status,413);
    const ok=await post(a,'/profile',{name:'A'});
    assert.match(ok.set,/^__Host-stepstamp_friends=/);
    assert.match(ok.set,/; Secure/);
    assert.match(ok.set,/; Path=\//);
    for(let n=0;n<10;n++) assert.equal((await post(a,'/invites')).status,201);
    assert.equal((await post(a,'/invites')).data.code,'invite_limit');
    assert.equal((await a.call('DELETE','/profile',undefined,'https://else.example')).status,403);
    assert.equal((await a.call('DELETE','/profile',{password})).status,200);
    assert.equal((await get(a)).data.profile,null);
  } finally { await app.close(); }
});

test('friendships persist on disk across restart; DB retains no raw session or invitation token', async () => {
  const dir=await mkdtemp(join(tmpdir(),'stepstamp-test-'));
  const dbPath=join(dir,'isolated','friends.sqlite');
  let app=await start({dbPath});
  try {
    const a=app.client(), b=app.client();
    const pa=(await post(a,'/profile',{name:'Ada'})).data.profile;
    const pb=(await post(b,'/profile',{name:'Berk'})).data.profile;
    const {token}=(await post(a,'/invites')).data;
    await post(b,'/invites/accept',{token});
    const inspect=new DatabaseSync(dbPath);
    try {
      assert.equal(inspect.prepare('SELECT count(*) n FROM sessions WHERE session_hash=?').get(a.cookie.split('=')[1]).n,0);
      assert.equal(inspect.prepare('SELECT count(*) n FROM invites WHERE token_hash=?').get(token).n,0);
    } finally { inspect.close(); }
    await app.close();
    app=await start({dbPath});
    const again=app.client(a.cookie);
    const reopened=app.client(b.cookie);
    assert.deepEqual((await get(again)).data,{profile:pa,friends:[pb]});
    assert.equal((await reopened.call('DELETE','/profile',{password})).status,200);
    assert.deepEqual((await get(again)).data.friends,[]);
  } finally {
    await app.close();
    await rm(dir,{recursive:true,force:true});
  }
});

test('static SPA entry and API served on the same origin', async () => {
  const dir=await mkdtemp(join(tmpdir(),'stepstamp-dist-'));
  await mkdir(join(dir,'assets'));
  await writeFile(join(dir,'index.html'),'<!doctype html><title>StepStamp</title>');
  await writeFile(join(dir,'assets','index.js'),'export {};');
  const app=await start({dist:dir});
  try {
    const response=await fetch(app.base+'/#friend-invite=not-a-real-secret');
    assert.match(await response.text(),/StepStamp/);
    assert.equal(response.headers.get('referrer-policy'),'no-referrer');
    assert.match((await fetch(app.base+'/assets/index.js')).headers.get('content-type'),/javascript/);
    assert.equal((await fetch(app.base+'/assets/missing.js')).status,404);
    assert.equal((await get(app.client())).status,200);
  } finally {
    await app.close();
    await rm(dir,{recursive:true,force:true});
  }
});

const linkPath = (friend,kind) => '/links/'+friend.id+(kind ? '/'+kind : '');
const put = (client,path,body) => client.call('PUT',path,body);
const remove = (client,path) => client.call('DELETE',path);
async function meet(from,to) {
  const {data:{token}} = await post(from,'/invites');
  assert.equal((await post(to,'/invites/accept',{token})).status,200);
}

test('opt-in snapshots are directional, independently visible, scoped to the chosen friend', async () => {
  const time = Date.UTC(2026,11,20,10);
  const app = await start({now:()=>time});
  try {
    const a=app.client(), b=app.client(), c=app.client(), stranger=app.client();
    const [pa,pb,pc] = [await post(a,'/profile',{name:'A'}),await post(b,'/profile',{name:'B'}),await post(c,'/profile',{name:'C'})].map(r=>r.data.profile);
    await meet(a,b);
    await meet(a,c);
    assert.deepEqual((await get(a)).data,{profile:pa,friends:[pb,pc]});
    assert.deepEqual((await get(b)).data,{profile:pb,friends:[pa]});
    const steps = {steps:4321,day:'2026-12-20'};
    const s = (await put(a,linkPath(pb,'steps'),steps)).data.steps;
    assert.deepEqual(s,{...steps,expiresAt:iso(time+86_400_000)});
    assert.deepEqual((await get(a)).data,{profile:pa,friends:[pb,pc],outgoing:[{id:pb.id,steps:s}]});
    assert.deepEqual((await get(b)).data,{profile:pb,friends:[{...pa,sharedSteps:s}]});
    assert.deepEqual((await get(c)).data,{profile:pc,friends:[pa]});
    assert.equal((await put(c,linkPath(pb,'location'),{lat:41,lon:29})).status,404);
    assert.equal((await put(stranger,linkPath(pb,'steps'),steps)).status,401);
    assert.equal((await stranger.call('GET',linkPath(pb,'steps'))).status,404);
    const q = (await put(b,linkPath(pa,'location'),{lat:40.77653,lon:-73.87654})).data.location;
    assert.deepEqual(q,{lat:40.78,lon:-73.88,expiresAt:iso(time+900_000)});
    assert.deepEqual((await get(a)).data.friends,[{...pb,sharedLocation:q},pc]);
    assert.deepEqual((await get(b)).data.outgoing,[{id:pa.id,location:q}]);
    // B can remove B's own sharing but cannot silently change A's outgoing steps.
    assert.equal((await remove(b,linkPath(pa,'steps'))).status,200);
    assert.deepEqual((await get(b)).data.friends,[{...pa,sharedSteps:s}]);
    assert.equal((await remove(b,linkPath(pa,'location'))).status,200);
    assert.deepEqual((await get(a)).data.friends,[pb,pc]);
    assert.equal((await remove(a,linkPath(pb,'steps'))).status,200);
    assert.deepEqual((await get(b)).data.friends,[pa]);
  } finally { await app.close(); }
});

test('invalid step/date/location inputs and cross-origin updates are rejected without sharing', async () => {
  const time=Date.UTC(2026,11,20,10);
  const app=await start({now:()=>time});
  try {
    const a=app.client(), b=app.client();
    const pa=(await post(a,'/profile',{name:'A'})).data.profile;
    const pb=(await post(b,'/profile',{name:'B'})).data.profile;
    await meet(a,b);
    const sp=linkPath(pb,'steps'), lp=linkPath(pb,'location');
    for (const val of [-1,0.5,150_001,"1200",null]) assert.equal((await put(a,sp,{steps:val,day:'2026-12-20'})).data.code,'steps_invalid');
    for (const val of ['2026-02-31','2026-12-18','2026-12-22','2026-12-20T10:00:00Z',null]) assert.equal((await put(a,sp,{steps:100,day:val})).data.code,'day_invalid');
    for (const val of [{lat:91,lon:0},{lat:0,lon:-181},{lat:'40',lon:29},{lat:0,lon:null}]) assert.equal((await put(a,lp,val)).data.code,'location_invalid');
    assert.equal((await a.call('PUT',lp,{lat:40,lon:29},'https://evil.example')).status,403);
    assert.deepEqual((await get(b)).data.friends,[pa]);
    assert.equal((await put(a,sp,{steps:0,day:'2026-12-19'})).status,200);
    assert.equal((await put(a,sp,{steps:5,day:'2026-12-21'})).status,200);
  } finally { await app.close(); }
});

test('expiry, replacement, and both revocation paths discard data without resurrection', async () => {
  let time=Date.UTC(2026,11,20,10);
  const dir=await mkdtemp(join(tmpdir(),'stepstamp-sharing-'));
  const dbPath=join(dir,'friends.sqlite');
  const app=await start({now:()=>time,dbPath});
  try {
    const a=app.client(), b=app.client();
    const pa=(await post(a,'/profile',{name:'A'})).data.profile;
    const pb=(await post(b,'/profile',{name:'B'})).data.profile;
    await meet(a,b);
    await put(a,linkPath(pb,'steps'),{steps:15,day:'2026-12-20'});
    await put(a,linkPath(pb,'steps'),{steps:16,day:'2026-12-20'});
    const lpath=linkPath(pb,'location');
    await put(a,lpath,{lat:40.1234567,lon:29.9876543});
    const inspect=new DatabaseSync(dbPath);
    try {
      const rows=()=>inspect.prepare('SELECT kind,count,lat_e2,lon_e2 FROM friend_snapshot ORDER BY kind').all().map(x=>({...x}));
      assert.deepEqual(rows(),[{kind:'location',count:null,lat_e2:4012,lon_e2:2999},{kind:'steps',count:16,lat_e2:null,lon_e2:null}]);
      time+=900_000;
      const active=(await get(b)).data.friends[0];
      assert.equal(active.sharedLocation,undefined); // expired before scheduled cleanup
      assert.equal(active.sharedSteps.steps,16);
      assert.equal((await get(a)).data.outgoing[0].location,undefined);
      time+=86_400_000;
      assert.deepEqual((await get(b)).data.friends,[pa]);
      assert.deepEqual(rows(),[]);
      await put(a,lpath,{lat:40,lon:29});
      await put(b,linkPath(pa,'steps'),{steps:18,day:'2026-12-21'});
      assert.equal(rows().length,2);
      await remove(b,linkPath(pa));
      assert.deepEqual(rows(),[]);
      await meet(a,b);
      assert.deepEqual((await get(a)).data,{profile:pa,friends:[pb]});
      assert.deepEqual((await get(b)).data,{profile:pb,friends:[pa]});
      await put(a,lpath,{lat:40,lon:29});
      await put(b,linkPath(pa,'steps'),{steps:19,day:'2026-12-21'});
      await b.call('DELETE','/profile',{password});
      assert.deepEqual(rows(),[]);
      assert.deepEqual((await get(a)).data.friends,[]);
    } finally { inspect.close(); }
  } finally { await app.close(); await rm(dir,{recursive:true,force:true}); }
});

test('account persists across devices, authentication and logout invalidate only current session', async()=>{
  const app=await start();
  try {
    const a=app.client(), b=app.client(), stranger=app.client();
    assert.equal((await a.call('POST','/profile',{name:'Guest'})).status,401);
    const account={handle:'synthetic_account',password};
    const reg=await post(a,'/register',{...account,name:'Test A'});
    assert.equal(reg.status,201);
    assert.equal((await post(b,'/login',{...account,password:'incorrect-password'})).status,401);
    assert.equal((await post(b,'/login',account)).status,200);
    assert.deepEqual((await b.call('GET','')).data,(await a.call('GET','')).data);
    assert.equal((await stranger.call('GET','')).data.account,undefined);
    const old=app.client(b.cookie);
    assert.equal((await post(b,'/logout')).status,200);
    assert.equal((await get(old)).data.profile,null);
    assert.equal((await get(a)).data.profile.id,reg.data.profile.id);
    assert.equal((await a.call('DELETE','/profile',{password:'incorrect-password'})).status,401);
    assert.equal((await a.call('DELETE','/profile',{password})).status,200);
    assert.equal((await post(b,'/login',account)).status,401);
  } finally {await app.close();}
});
test('credential attempts limited by handle and account/session expire',async()=>{
  let time=Date.now();
  const app=await start({now:()=>time});
  try{
    const a=app.client(), b=app.client();
    const account={handle:'rate_test',password};
    assert.equal((await post(a,'/register',{...account,name:'Test'})).status,201);
    for(let i=0;i<6;i++) assert.equal((await post(b,'/login',{...account,password:'incorrect-password'})).status,401);
    assert.equal((await post(b,'/login',account)).status,429);
    time+=30*86400000+1;
    assert.equal((await get(a)).data.profile,null);
    assert.equal((await post(b,'/login',account)).status,200);
    time+=365*86400000+1;
    assert.equal((await post(a,'/login',account)).status,401);
  }finally{await app.close();}
});

test('backup restores only accounts and friendships; no steps, coordinates, session or invite records', async()=>{
  const {execFileSync}=await import('node:child_process');
  const dir=await mkdtemp(join(tmpdir(),'stepstamp-backup-'));
  const dbPath=join(dir,'main.sqlite'), backup=join(dir,'backup.sqlite');
  let app=await start({dbPath});
  try {
    const a=app.client(), b=app.client();
    const account={handle:'backup_test_a',password};
    const pa=(await post(a,'/register',{...account,name:'Synthetic A'})).data.profile;
    const pb=(await post(b,'/register',{handle:'backup_test_b',password,name:'Synthetic B'})).data.profile;
    await meet(a,b);
    assert.equal((await put(a,linkPath(pb,'location'),{lat:10.12,lon:20.34})).status,200);
    assert.equal((await put(a,linkPath(pb,'steps'),{steps:1234,day:iso(Date.now()).slice(0,10)})).status,200);
    execFileSync(process.execPath,['server/backup.mjs',backup],{env:{...process.env,STEPSTAMP_DB:dbPath}});
    const db=new DatabaseSync(backup,{readOnly:true});
    for(const table of ['sessions','invites','friend_snapshot','auth_throttle']) assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
    assert.equal(db.prepare('SELECT count(*) n FROM profiles').get().n,2);
    assert.equal(db.prepare('SELECT count(*) n FROM friendship').get().n,1);
    assert.equal(db.prepare('SELECT count(*) n FROM profiles WHERE password_hash=?').get(password).n,0);
    db.close();
    const oldCookie=a.cookie;
    await app.close(); app=await start({dbPath:backup});
    assert.equal((await get(app.client(oldCookie))).data.profile,null);
    const recovered=app.client();
    assert.equal((await post(recovered,'/login',account)).status,200);
    assert.deepEqual((await get(recovered)).data,{profile:pa,friends:[pb]});
  } finally {await app.close();await rm(dir,{recursive:true,force:true});}
});

test('native bearer isolation, cookies/Origin rejection, token expiry and logout, shared account',async()=>{
  let time=Date.now();
  const app=await start({production:true,origin:'https://stepstamp.example',now:()=>time});
  const native=(method,path='',body,token,headers={})=>new Promise((resolve,reject)=>{
    const raw=body?JSON.stringify(body):undefined;
    const req=request(app.base+'/api/friends/native'+path,{method,headers:{'x-stepstamp-native':'1',...(token?{authorization:'Bearer '+token}:{}),...(raw?{'content-type':'application/json','content-length':Buffer.byteLength(raw)}:{}),...headers}},res=>{
      let data='';
      res.on('data',chunk=>data+=chunk);
      res.on('end',()=>resolve({status:res.statusCode,data:JSON.parse(data),cookie:res.headers['set-cookie']??null,cors:res.headers['access-control-allow-origin']??null}));
    });
    req.on('error',reject); req.end(raw);
  });
  const account={handle:'native_test_a',password};
  try {
    assert.equal((await native('GET','',undefined,undefined,{origin:'https://stepstamp.example'})).status,403);
    assert.equal((await native('GET','',undefined,undefined,{'sec-fetch-site':'same-origin'})).status,403);
    assert.equal((await native('GET','',undefined,undefined,{cookie:'anything=x'})).status,403);
    assert.equal((await native('OPTIONS')).status,403);
    const reg=await native('POST','/register',{name:'Synthetic A',...account});
    assert.equal(reg.status,201);
    assert.equal(reg.cookie,null);
    assert.equal(reg.cors,null);
    const token=reg.data.session.token;
    assert.match(token,/^[A-Za-z0-9_-]{43}$/);
    assert.equal((await native('GET','',undefined,token)).data.profile.id,reg.data.profile.id);
    const web=app.client();
    assert.equal((await post(web,'/login',account)).status,200);
    assert.equal((await get(web)).data.profile.id,reg.data.profile.id);
    // Tokens from one transport are never accepted as credentials in the other.
    assert.equal((await native('GET','',undefined,web.cookie.split('=')[1])).data.profile,null);
    assert.equal((await get(app.client('__Host-stepstamp_friends='+token))).data.profile,null);
    const b=app.client();
    const pb=(await post(b,'/register',{name:'Synthetic B',handle:'native_test_b',password})).data.profile;
    const invite=(await native('POST','/invites',{},token)).data;
    assert.equal((await post(b,'/invites/accept',invite)).status,200);
    assert.equal((await native('PUT',linkPath(pb,'location'),{lat:10.12345,lon:20.34567},token)).status,200);
    assert.equal((await get(b)).data.friends[0].sharedLocation.lat,10.12);
    assert.equal((await native('POST','/logout',{},token)).status,200);
    assert.equal((await native('GET','',undefined,token)).data.profile,null);
    assert.equal((await get(web)).data.profile.id,reg.data.profile.id);
    const fresh=(await native('POST','/login',account)).data.session.token;
    time+=30*86400000+1;
    assert.equal((await native('GET','',undefined,fresh)).data.profile,null);
    assert.equal((await native('POST','/invites',{},fresh)).status,401);
  } finally {await app.close();}
});

test('single-use recovery rotates code and password, revokes all sessions and outgoing shares', async()=>{
  const app=await start();
  try {
    const a=app.client(), b=app.client(), other=app.client(), recovery=app.client();
    const account={handle:'recovery_test',password};
    const reg=await post(a,'/register',{name:'Synthetic A',...account});
    assert.match(reg.data.recoveryCode,/^[A-Za-z0-9_-]{43}$/);
    assert.equal((await get(a)).data.recoveryCode,undefined);
    assert.equal((await post(other,'/login',account)).status,200);
    const pb=(await post(b,'/register',{name:'Synthetic B',handle:'recovery_friend',password})).data.profile;
    await meet(a,b);
    assert.equal((await put(a,linkPath(pb,'steps'),{steps:9,day:iso(Date.now()).slice(0,10)})).status,200);
    const invite=(await post(a,'/invites')).data;
    const nextPassword='synthetic-new-password!';
    const reset=await post(recovery,'/recover',{handle:account.handle,password:nextPassword,recoveryCode:reg.data.recoveryCode});
    assert.equal(reset.status,200);
    assert.match(reset.data.recoveryCode,/^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(reset.data.recoveryCode,reg.data.recoveryCode);
    assert.equal((await get(a)).data.profile,null);
    assert.equal((await get(other)).data.profile,null);
    assert.equal((await get(b)).data.friends[0].sharedSteps,undefined);
    assert.equal((await post(b,'/invites/preview',invite)).status,404);
    assert.equal((await post(a,'/recover',{handle:account.handle,password,recoveryCode:reg.data.recoveryCode})).status,401);
    assert.equal((await post(a,'/login',account)).status,401);
    assert.equal((await post(a,'/login',{...account,password:nextPassword})).status,200);
  }finally{await app.close();}
});

test('moderation capability stores minimal reports and atomically blocks both directions', async () => {
  const temp = await mkdtemp(join(tmpdir(),'stepstamp-moderation-'));
  const dbPath = join(temp,'safety.sqlite');
  const time = Date.now();
  const app = await start({dbPath,now:()=>time,moderationEnabled:true});
  try {
    const a=app.client(), b=app.client(), c=app.client();
    const pa=(await post(a,'/profile',{name:'QA Reporter'})).data.profile;
    const pb=(await post(b,'/profile',{name:'QA Peer'})).data.profile;
    await post(c,'/profile',{name:'QA Other'});
    const p='/links/'+pb.id;
    assert.equal((await a.call('GET','')).data.moderationVersion,1);
    assert.equal((await post(a,p+'/block')).status,404);
    assert.equal((await post(c,p+'/report',{reason:'spam'})).status,404);
    const invite=(await post(b,'/invites')).data;
    assert.equal((await post(a,'/invites/accept',invite)).status,200);
    assert.equal((await b.call('PUT','/links/'+pa.id+'/location',{lat:39,lon:30})).status,200);
    assert.equal((await post(a,p+'/report',{reason:'spam',message:'not accepted'})).status,400);
    assert.equal((await post(a,p+'/report',{reason:'spam'})).status,202);
    assert.equal((await post(a,p+'/report',{reason:'harassment'})).status,202);
    assert.equal((await post(a,p+'/block')).status,200);
    const banned=(await a.call('GET','')).data;
    const peer=(await b.call('GET','')).data;
    assert.deepEqual(banned.blockedFriends,[pb]); assert.deepEqual(peer.blockedFriends,[]);
    assert.deepEqual(banned.friends,[]); assert.deepEqual(peer.friends,[]);
    assert.equal((await b.call('PUT','/links/'+pa.id+'/location',{lat:39,lon:30})).status,404);
    for (const [issuer,receiver] of [[a,b],[b,a]]) {
      const blocked=(await post(issuer,'/invites')).data;
      assert.equal((await post(receiver,'/invites/preview',blocked)).status,404);
      assert.equal((await post(receiver,'/invites/accept',blocked)).status,404);
    }
    assert.equal((await b.call('DELETE','/links/'+pa.id+'/block')).status,404);
    assert.equal((await a.call('DELETE',p+'/block')).status,200);
    assert.deepEqual((await a.call('GET','')).data.friends,[]);
    const next=(await post(b,'/invites')).data;
    assert.equal((await post(a,'/invites/accept',next)).status,200);
    const db=new DatabaseSync(dbPath,{readOnly:true});
    try {
      assert.deepEqual(db.prepare('SELECT owner,peer,reason,created FROM friend_report').all().map(x=>({...x})),[{owner:pa.id,peer:pb.id,reason:'spam',created:time}]);
      assert.equal(db.prepare('SELECT COUNT(*) n FROM friend_snapshot').get().n,0);
    } finally { db.close(); }
  } finally { await app.close(); await rm(temp,{recursive:true,force:true}); }
});
