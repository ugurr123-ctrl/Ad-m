import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { isIP } from 'node:net';
import { createReadStream, mkdirSync, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const PREFIX = '/api/friends';
const DAY = 86_400_000;
const INVITE_TTL = DAY;
const LOCATION_TTL = 15 * 60_000;
const MAX_STEPS = 150_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const toDay = (time) => new Date(time).toISOString().slice(0,10);
const ACCOUNT_TTL = 365 * DAY;
const SESSION_TTL = 30 * DAY;
const AUTH_WINDOW = 15 * 60_000;
const scryptAsync = promisify(scrypt);
const HASH_OPTIONS = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const DUMMY_SALT = '0'.repeat(32);
const DUMMY_HASH = Buffer.alloc(64);
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.webmanifest':'application/manifest+json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.avif':'image/avif', '.gif':'image/gif', '.ico':'image/x-icon', '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf', '.otf':'font/otf', '.txt':'text/plain; charset=utf-8' };
const issueSecret = () => randomBytes(32).toString('base64url');
const digest = (secret) => createHash('sha256').update(secret).digest('hex');
const error = (status, code) => Object.assign(new Error(code), { status, code });
const safeToken = (token) => {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw error(404, 'invite_invalid');
  return digest(token);
};
const nameValue = (value) => {
  const name = typeof value === 'string' ? value.normalize('NFC').trim() : '';
  if (!name || Array.from(name).length > 48 || /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name)) throw error(400, 'name_invalid');
  return name;
};

const accountHandle = value => {
  const handle = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(handle)) throw error(400,'handle_invalid');
  return handle;
};
const passwordValue = value => {
  if (typeof value !== 'string' || Array.from(value).length < 12 ||
      Array.from(value).length > 128 || Buffer.byteLength(value) > 512 ||
      /[\p{Cc}]/u.test(value)) throw error(400,'password_invalid');
  return value;
};

function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  // A never-deployed guest-only prototype cannot be safely converted into
  // password accounts without an authenticated enrollment flow. Preserve its
  // database and refuse to start, rather than silently deleting or adopting it.
  const profileTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='profiles'").get();
  if (profileTable && !db.prepare('PRAGMA table_info(profiles)').all().some(col=>col.name==='handle')) {
    db.close();
    throw new Error('Legacy guest database requires an explicit migration; use a new data volume for this release.');
  }
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    PRAGMA journal_mode = WAL;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      handle TEXT NOT NULL UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      recovery_hash TEXT NOT NULL,
      expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      session_hash TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created INTEGER NOT NULL,
      expires INTEGER NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('web','native'))
    ) STRICT;
    CREATE INDEX IF NOT EXISTS sessions_profile ON sessions(profile_id,expires);
    CREATE TABLE IF NOT EXISTS auth_throttle (
      bucket TEXT PRIMARY KEY,
      expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS invites (
      token_hash TEXT PRIMARY KEY,
      owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created INTEGER NOT NULL,
      expires INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS invites_owner_date ON invites(owner,created);
    CREATE TABLE IF NOT EXISTS friendship (
      lo TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      hi TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      PRIMARY KEY(lo,hi),
      CHECK(lo < hi)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS friendship_hi ON friendship(hi);
    CREATE TABLE IF NOT EXISTS friend_snapshot (
      lo TEXT NOT NULL,
      hi TEXT NOT NULL,
      owner TEXT NOT NULL,
      kind TEXT NOT NULL,
      count INTEGER,
      day TEXT,
      lat_e2 INTEGER,
      lon_e2 INTEGER,
      expires INTEGER NOT NULL,
      PRIMARY KEY(lo,hi,owner,kind),
      FOREIGN KEY(lo,hi) REFERENCES friendship(lo,hi) ON DELETE CASCADE,
      CHECK(owner=lo OR owner=hi),
      CHECK(
        (kind='steps' AND count IS NOT NULL AND count BETWEEN 0 AND 150000 AND day IS NOT NULL AND lat_e2 IS NULL AND lon_e2 IS NULL)
        OR (kind='location' AND count IS NULL AND day IS NULL AND lat_e2 IS NOT NULL AND lon_e2 IS NOT NULL
                            AND lat_e2 BETWEEN -9000 AND 9000 AND lon_e2 BETWEEN -18000 AND 18000)
      )
    ) STRICT;
    CREATE INDEX IF NOT EXISTS friend_snapshot_expires ON friend_snapshot(expires);
    CREATE INDEX IF NOT EXISTS friend_snapshot_hi ON friend_snapshot(hi);
    CREATE TABLE IF NOT EXISTS friend_block (
      owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      peer TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      PRIMARY KEY(owner,peer),
      CHECK(owner <> peer)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS friend_block_peer ON friend_block(peer);
    CREATE TABLE IF NOT EXISTS friend_report (
      owner TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      peer TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      reason TEXT NOT NULL CHECK(reason IN ('harassment','spam','other')),
      created INTEGER NOT NULL,
      PRIMARY KEY(owner,peer),
      CHECK(owner <> peer)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS friend_report_created ON friend_report(created);
  `);
  return db;
}

async function jsonBody(req) {
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw error(415, 'json_required');
  const cap = 2048;
  if (Number(req.headers['content-length']) > cap) {
    req.resume();
    throw error(413, 'body_too_large');
  }
  let size = 0;
  const chunks = [];
  // Do not destroy the incoming stream before the 413 response is written.
  for await (const chunk of req.iterator({ destroyOnReturn:false })) {
    size += chunk.length;
    if (size > cap) {
      req.resume();
      throw error(413, 'body_too_large');
    }
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw error(400, 'json_invalid'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw error(400, 'json_invalid');
  return body;
}

export function createStepStampServer({
  dbPath = ':memory:', dist = 'dist', origin = null, production = false,
  now = Date.now, trustProxy = false, moderationEnabled = false
} = {}) {
  if (origin) {
    const parsed = new URL(origin);
    if (parsed.origin !== origin || !/^https?:$/.test(parsed.protocol)) throw new Error('STEPSTAMP_ORIGIN must be an exact HTTP(S) origin, without a trailing slash.');
  }
  if (production && !origin?.startsWith('https://')) throw new Error('Set STEPSTAMP_ORIGIN to the exact public HTTPS origin in production.');
  const cookie = production ? '__Host-stepstamp_friends' : 'stepstamp_friends';
  const store = openStore(dbPath);
  const distRoot = resolve(dist);
  const rates = new Map();
  let rateExpiry = 0;
  let nextClean = 0;
  let hashing = 0;
  const sql = (statement, ...params) => store.prepare(statement).run(...params);
  const get = (statement, ...params) => store.prepare(statement).get(...params);
  const list = (statement, ...params) => store.prepare(statement).all(...params);
  const sessionCookie = (value, maxAge = SESSION_TTL / 1000) =>
    `${cookie}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${production ? '; Secure' : ''}`;
  const cookieHash = req => {
    if (req.stepstampNative) {
      const auth=req.headers.authorization;
      const token=typeof auth==='string' && auth.startsWith('Bearer ') ? auth.slice(7) : '';
      return TOKEN.test(token) ? digest(token) : null;
    }
    const raw = req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith(cookie + '='))?.slice(cookie.length + 1);
    return raw && TOKEN.test(raw) ? digest(raw) : null;
  };
  const player = (req, time) => {
    const hash = cookieHash(req);
    if (!hash) return null;
    return get(`SELECT p.id,p.name FROM sessions s JOIN profiles p ON p.id=s.profile_id
                WHERE s.session_hash=? AND s.expires>? AND p.expires>? AND s.kind=?`, hash,time,time,req.stepstampNative?'native':'web') ?? null;
  };
  const makeSession = (req,res,profileId,time) => {
    const raw = issueSecret();
    const previous = cookieHash(req);
    store.exec('BEGIN IMMEDIATE');
    try {
      if (previous) sql('DELETE FROM sessions WHERE session_hash=? AND kind=?',previous,req.stepstampNative?'native':'web');
      // Limit outstanding sessions while allowing separate devices on one account.
      const obsolete = list('SELECT session_hash FROM sessions WHERE profile_id=? ORDER BY created DESC,session_hash DESC LIMIT -1 OFFSET 4',profileId);
      for (const row of obsolete) sql('DELETE FROM sessions WHERE session_hash=?',row.session_hash);
      sql('INSERT INTO sessions VALUES(?,?,?,?,?)',digest(raw),profileId,time,time+SESSION_TTL,req.stepstampNative?'native':'web');
      sql('UPDATE profiles SET expires=? WHERE id=?',time+ACCOUNT_TTL,profileId);
      store.exec('COMMIT');
    } catch(e) { store.exec('ROLLBACK'); throw e; }
    if(req.stepstampNative) return {token:raw,expiresAt:new Date(time+SESSION_TTL).toISOString()};
    res.setHeader('Set-Cookie',sessionCookie(raw));
  };
  const passwordHash = async (password, salt) => {
    // Bound memory/CPU even if many new accounts are attempted simultaneously.
    if (hashing>=2) throw error(429,'rate_limited');
    hashing++;
    try { return await scryptAsync(password,salt,64,HASH_OPTIONS); }
    finally { hashing--; }
  };
  const checkPassword = async (password,profile) => {
    const hash = await passwordHash(password,profile?.password_salt ?? DUMMY_SALT);
    const target = profile?.password_hash ? Buffer.from(profile.password_hash,'hex') : DUMMY_HASH;
    return target.length===64 && timingSafeEqual(hash,target) && !!profile;
  };
  const required = (req, time) => {
    const profile = player(req, time);
    if (!profile) throw error(401, 'profile_required');
    return profile;
  };
  const edge = (a,b) => a < b ? [a,b] : [b,a];
  const asSnapshot = (s) => {
    const expiresAt = new Date(s.expires).toISOString();
    return s.kind === 'steps' ? {steps:s.count,day:s.day,expiresAt} : {lat:s.lat_e2/100,lon:s.lon_e2/100,expiresAt};
  };
  const friendCount = (id) => get('SELECT count(*) AS n FROM friendship WHERE lo=? OR hi=?', id,id).n;
  const send = (res, status, data) => {
    res.setHeader('Cache-Control', 'no-store');
    res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
  };
  const requesterIP = req => {
    const proxyIP = trustProxy && typeof req.headers['x-real-ip']==='string' ? req.headers['x-real-ip'].trim() : '';
    return isIP(proxyIP) ? proxyIP : req.socket.remoteAddress || 'unknown';
  };
  const useRate = (req, time) => {
    if (time >= rateExpiry) { rates.clear(); rateExpiry = time + 300_000; }
    // Only use the reverse-proxy header when explicitly configured: the proxy must overwrite it.
    const key = requesterIP(req);
    const n = (rates.get(key) ?? 0) + 1;
    if (n > 300 || (!rates.has(key) && rates.size >= 20_000)) throw error(429, 'rate_limited');
    rates.set(key, n);
  };

  const authRate = (req,time,handle) => {
    // Hash identifiers; no raw IP address or handle is stored in throttle data.
    const keys = [['ip:'+requesterIP(req),15], ['handle:'+handle,7]];
    for (const [key,cap] of keys) {
      const bucket = digest(key);
      if (!get('SELECT 1 FROM auth_throttle WHERE bucket=?',bucket) && get('SELECT count(*) n FROM auth_throttle').n>=20_000)
        throw error(429,'auth_limited');
      sql(`INSERT INTO auth_throttle VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET
           attempts=CASE WHEN expires<=? THEN 1 ELSE attempts+1 END,
           expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END`,bucket,time+AUTH_WINDOW,time,time);
      if (get('SELECT attempts FROM auth_throttle WHERE bucket=?',bucket).attempts>cap) throw error(429,'auth_limited');
    }
  };
  const blocked = (a,b) => !!get(
    'SELECT 1 FROM friend_block WHERE (owner=? AND peer=?) OR (owner=? AND peer=?)',
    a,b,b,a);
  const clean = time => {
    store.exec('BEGIN IMMEDIATE');
    try {
      sql('DELETE FROM sessions WHERE expires <= ?',time);
      sql('DELETE FROM profiles WHERE expires <= ?',time);
      sql('DELETE FROM invites WHERE created < ?',time-INVITE_TTL);
      sql('DELETE FROM friend_snapshot WHERE expires <= ?',time);
      sql('DELETE FROM auth_throttle WHERE expires <= ?',time);
      sql('DELETE FROM friend_report WHERE created <= ?',time - 30*DAY);
      store.exec('COMMIT');
    } catch(e) { store.exec('ROLLBACK'); throw e; }
  };

  async function api(req, res, path) {
    const time = now();
    useRate(req, time);
    const method = req.method;
    if(path === '/native' || path.startsWith('/native/')){
      // Native URLSession intentionally sends no CORS/ambient cookies. Browser
      // requests cannot use this route (including same-origin fetch).
      if(req.headers['x-stepstamp-native']!=='1' || req.headers.origin || req.headers.cookie ||
         req.headers['sec-fetch-site'] || req.headers['sec-fetch-mode'] || method==='OPTIONS')
        throw error(403,'native_forbidden');
      req.stepstampNative=true;
      path=path.slice('/native'.length)||'/';
    }
    if (!req.stepstampNative && method !== 'GET' && method !== 'HEAD') {
      const expectedOrigin = origin ?? `http://${req.headers.host}`;
      if (!req.headers.origin || req.headers.origin !== expectedOrigin || req.headers['sec-fetch-site'] === 'cross-site') throw error(403, 'origin_forbidden');
    }
    if (time >= nextClean) {
      clean(time);
      nextClean = time + 60_000;
    }
    if (method === 'GET' && path === '/') {
      const profile = player(req,time);
      const friends = profile ? list(`
        SELECT p.id,p.name FROM friendship f
        JOIN profiles p ON p.id = CASE WHEN f.lo=? THEN f.hi ELSE f.lo END
        WHERE (f.lo=? OR f.hi=?) AND p.expires>?
        ORDER BY p.name,p.id`, profile.id, profile.id, profile.id, time) : [];
      const account = profile ? {handle:get('SELECT handle FROM profiles WHERE id=?',profile.id).handle} : null;
      const moderation = profile && moderationEnabled ? {
        moderationVersion:1,
        blockedFriends:list('SELECT p.id,p.name FROM friend_block b JOIN profiles p ON p.id=b.peer WHERE b.owner=? AND p.expires>? ORDER BY p.name,p.id',profile.id,time),
      } : {};
      if (!profile || !friends.length) return send(res,200,{profile,friends,...moderation,...(account ? {account} : {})});
      const peers = new Map(friends.map((friend)=>[friend.id,friend]));
      const outgoing = new Map();
      const shared = list(`
        SELECT lo,hi,owner,kind,count,day,lat_e2,lon_e2,expires FROM friend_snapshot
        WHERE (lo=? OR hi=?) AND expires>?`, profile.id, profile.id, time);
      for (const row of shared) {
        const id = row.lo === profile.id ? row.hi : row.lo;
        const peer = peers.get(id);
        if (!peer) continue;
        const snapshot = asSnapshot(row);
        if (row.owner === profile.id) {
          const entry = outgoing.get(id) ?? {id};
          entry[row.kind] = snapshot;
          outgoing.set(id, entry);
        } else {
          peer[row.kind === 'steps' ? 'sharedSteps' : 'sharedLocation'] = snapshot;
        }
      }
      return send(res,200,{profile,friends,account,...moderation,...(outgoing.size ? {outgoing:[...outgoing.values()]} : {})});
    }
    if (method === 'POST' && (path === '/register' || path === '/login' || path === '/recover')) {
      const body = await jsonBody(req);
      const handle = accountHandle(body.handle);
      const password = passwordValue(body.password);
      authRate(req,time,handle);
      if (player(req,time)) throw error(409,'already_signed_in');
      if (path === '/register') {
        const name = nameValue(body.name);
        const salt = randomBytes(16).toString('hex');
        const hash = (await passwordHash(password,salt)).toString('hex');
        const id = randomUUID();
        const recoveryCode=issueSecret();
        try {
          sql('INSERT INTO profiles VALUES(?,?,?,?,?,?,?)',id,name,handle,salt,hash,digest(recoveryCode),time+ACCOUNT_TTL);
        } catch(e) {
          if (get('SELECT 1 FROM profiles WHERE handle=?',handle)) throw error(409,'handle_unavailable');
          throw e;
        }
        const session=makeSession(req,res,id,time);
        return send(res,201,{profile:{id,name},account:{handle},recoveryCode,...(session?{session}:{})});
      }
      const account = get('SELECT id,name,handle,password_salt,password_hash,recovery_hash FROM profiles WHERE handle=? AND expires>?',handle,time);
      if(path==='/recover'){
        // Recovery secrets have 256 random bits, single-use and no plaintext storage.
        const code=typeof body.recoveryCode==='string' && TOKEN.test(body.recoveryCode)?digest(body.recoveryCode):'0'.repeat(64);
        const stored=account?.recovery_hash??'1'.repeat(64);
        if(!timingSafeEqual(Buffer.from(code,'hex'),Buffer.from(stored,'hex'))||!account)
          throw error(401,'credentials_invalid');
        const salt=randomBytes(16).toString('hex');
        const hash=(await passwordHash(password,salt)).toString('hex');
        const recoveryCode=issueSecret();
        store.exec('BEGIN IMMEDIATE');
        try {
          // Conditional update prevents two requests redeeming the same code.
          const change=sql('UPDATE profiles SET password_salt=?,password_hash=?,recovery_hash=? WHERE id=? AND recovery_hash=? AND expires>?',salt,hash,digest(recoveryCode),account.id,code,now());
          if(!change.changes) throw error(401,'credentials_invalid');
          sql('DELETE FROM sessions WHERE profile_id=?',account.id);
          // Password recovery may follow a compromised device; revoke prior invitations and sharing.
          sql('DELETE FROM invites WHERE owner=?',account.id);
          sql('DELETE FROM friend_snapshot WHERE owner=?',account.id);
          store.exec('COMMIT');
        }catch(e){store.exec('ROLLBACK');throw e;}
        const session=makeSession(req,res,account.id,now());
        return send(res,200,{profile:{id:account.id,name:account.name},account:{handle},recoveryCode,...(session?{session}:{})});
      }
      if (!await checkPassword(password,account)) throw error(401,'credentials_invalid');
      if (!get('SELECT 1 FROM profiles WHERE id=? AND expires>?',account.id,now())) throw error(401,'credentials_invalid');
      const session=makeSession(req,res,account.id,now());
      return send(res,200,{profile:{id:account.id,name:account.name},account:{handle},...(session?{session}:{})});
    }
    if (method === 'POST' && path === '/logout') {
      await jsonBody(req);
      const hash = cookieHash(req);
      if (hash) sql('DELETE FROM sessions WHERE session_hash=? AND kind=?',hash,req.stepstampNative?'native':'web');
      if (!req.stepstampNative) res.setHeader('Set-Cookie',sessionCookie('',0));
      return send(res,200,{ok:true});
    }
    if (method === 'POST' && path === '/profile') {
      // Display name editing only; no unauthenticated guest enrollment.
      const profile = required(req,time);
      const name = nameValue((await jsonBody(req)).name);
      sql('UPDATE profiles SET name=? WHERE id=?',name,profile.id);
      return send(res,200,{profile:{id:profile.id,name}});
    }
    if (method === 'DELETE' && path === '/profile') {
      const profile = required(req,time);
      const password = passwordValue((await jsonBody(req)).password);
      const account = get('SELECT handle,password_salt,password_hash FROM profiles WHERE id=?',profile.id);
      if (!account) throw error(401,'profile_required');
      authRate(req,time,account.handle);
      if (!await checkPassword(password,account)) throw error(401,'credentials_invalid');
      // Cascades sessions, invites, friendships, snapshots and all profile data.
      if (!player(req,now())) throw error(401,'profile_required');
      sql('DELETE FROM profiles WHERE id=?', profile.id);
      if(!req.stepstampNative) res.setHeader('Set-Cookie',sessionCookie('',0));
      return send(res,200,{ok:true});
    }
    if (method === 'POST' && path === '/invites') {
      await jsonBody(req);
      const profile = required(req,time);
      const issued = get('SELECT count(*) AS n FROM invites WHERE owner=? AND created>?', profile.id, time - INVITE_TTL).n;
      if (issued >= 10) throw error(429, 'invite_limit');
      const token = issueSecret();
      const expires = time + INVITE_TTL;
      sql('INSERT INTO invites(token_hash,owner,created,expires) VALUES(?,?,?,?)', digest(token), profile.id, time, expires);
      return send(res,201,{token,expiresAt:new Date(expires).toISOString()});
    }
    if (method === 'POST' && (path === '/invites/preview' || path === '/invites/accept' || path === '/invites/revoke')) {
      const hash = safeToken((await jsonBody(req)).token);
      if (path === '/invites/revoke') {
        const profile = required(req,time);
        const result = sql('UPDATE invites SET used=1 WHERE token_hash=? AND owner=? AND used=0 AND expires>?',hash,profile.id,time);
        if (!result.changes) throw error(404, 'invite_invalid');
        return send(res,200,{ok:true});
      }
      const invitedProfile = path === '/invites/accept' ? required(req,time) : null;
      const preview = get(`
        SELECT p.id,p.name,i.expires FROM invites i JOIN profiles p ON p.id=i.owner
        WHERE i.token_hash=? AND i.expires>? AND i.used=0 AND p.expires>?`, hash, time, time);
      if (!preview) throw error(404, 'invite_invalid');
      if (!invitedProfile) {
        const viewer = player(req,time);
        if (viewer && blocked(viewer.id,preview.id)) throw error(404,'invite_invalid');
        return send(res,200,{name:preview.name,expiresAt:new Date(preview.expires).toISOString()});
      }
      if (preview.id === invitedProfile.id) throw error(409, 'self_invite');
      const pair = edge(preview.id, invitedProfile.id);
      store.exec('BEGIN IMMEDIATE');
      try {
        if (blocked(preview.id,invitedProfile.id)) throw error(404,'invite_invalid');
        if (get('SELECT 1 FROM friendship WHERE lo=? AND hi=?', ...pair)) throw error(409, 'already_friends');
        if (friendCount(preview.id) >= 100 || friendCount(invitedProfile.id) >= 100) throw error(409, 'friend_limit');
        if (!sql('UPDATE invites SET used=1 WHERE token_hash=? AND used=0 AND expires>?', hash, time).changes) throw error(404, 'invite_invalid');
        sql('INSERT INTO friendship VALUES(?,?)', ...pair);
        store.exec('COMMIT');
      } catch (e) { store.exec('ROLLBACK'); throw e; }
      return send(res,200,{friend:{id:preview.id,name:preview.name}});
    }
    const safety = path.match(/^\/links\/([^/]+)\/(block|report)$/);
    if (safety && (method === 'POST' || (method === 'DELETE' && safety[2] === 'block'))) {
      if (!moderationEnabled) throw error(404,'not_found');
      const [,other,action] = safety;
      const body = method === 'POST' ? await jsonBody(req) : null;
      const profile = required(req,time);
      if (!ID.test(other) || profile.id === other) throw error(404,'friend_not_found');
      const pair = edge(profile.id,other);
      store.exec('BEGIN IMMEDIATE');
      try {
        const ownBlock = get('SELECT 1 FROM friend_block WHERE owner=? AND peer=?',profile.id,other);
        if (method === 'DELETE') {
          if (!ownBlock) throw error(404,'friend_not_found');
          sql('DELETE FROM friend_block WHERE owner=? AND peer=?',profile.id,other);
        } else {
          if (!get('SELECT 1 FROM friendship WHERE lo=? AND hi=?',...pair) && !ownBlock)
            throw error(404,'friend_not_found');
          if (action === 'block') {
            sql('INSERT OR IGNORE INTO friend_block VALUES(?,?)',profile.id,other);
            // Foreign key cascade revokes all shares in both directions.
            sql('DELETE FROM friendship WHERE lo=? AND hi=?',...pair);
          } else {
            if (!body || Object.keys(body).length !== 1 || !['harassment','spam','other'].includes(body.reason))
              throw error(400,'report_reason_invalid');
            const existing=get('SELECT 1 FROM friend_report WHERE owner=? AND peer=?',profile.id,other);
            if (!existing) {
              if (get('SELECT count(*) n FROM friend_report WHERE owner=? AND created>?',profile.id,time-DAY).n >= 10)
                throw error(429,'rate_limited');
              sql('INSERT INTO friend_report VALUES(?,?,?,?)',profile.id,other,body.reason,time);
            }
          }
        }
        store.exec('COMMIT');
      } catch(e) { store.exec('ROLLBACK'); throw e; }
      return send(res,action === 'report' ? 202 : 200,{ok:true});
    }
    const sharing = path.match(/^\/links\/([^/]+)\/(steps|location)$/);
    if (sharing && (method === 'PUT' || method === 'DELETE')) {
      const [, other, kind] = sharing;
      const body = method === 'PUT' ? await jsonBody(req) : null;
      const profile = required(req,time);
      if (!ID.test(other) || profile.id === other) throw error(404, 'friend_not_found');
      const pair = edge(profile.id,other);
      if (!get(`SELECT 1 FROM friendship f
                JOIN profiles p ON p.id=? AND p.expires>?
                WHERE f.lo=? AND f.hi=?`,other,time,...pair)) throw error(404, 'friend_not_found');
      if (method === 'DELETE') {
        sql('DELETE FROM friend_snapshot WHERE lo=? AND hi=? AND owner=? AND kind=?',...pair,profile.id,kind);
        return send(res,200,{ok:true});
      }
      const row = {kind,count:null,day:null,lat_e2:null,lon_e2:null,expires:time+(kind === 'steps' ? DAY : LOCATION_TTL)};
      if (kind === 'steps') {
        if (!Number.isInteger(body.steps) || body.steps < 0 || body.steps > MAX_STEPS) throw error(400,'steps_invalid');
        if (typeof body.day !== 'string' || !DATE.test(body.day) ||
            ![toDay(time-DAY), toDay(time), toDay(time+DAY)].includes(body.day)) throw error(400,'day_invalid');
        row.count=body.steps;
        row.day=body.day;
      } else {
        if (!Number.isFinite(body.lat) || !Number.isFinite(body.lon) ||
            Math.abs(body.lat)>90 || Math.abs(body.lon)>180 || Object.keys(body).length!==2) throw error(400,'location_invalid');
        row.lat_e2=Math.round(body.lat*100);
        row.lon_e2=Math.round(body.lon*100);
      }
      sql(`INSERT INTO friend_snapshot(lo,hi,owner,kind,count,day,lat_e2,lon_e2,expires) VALUES(?,?,?,?,?,?,?,?,?)
           ON CONFLICT(lo,hi,owner,kind) DO UPDATE SET
             count=excluded.count,day=excluded.day,lat_e2=excluded.lat_e2,lon_e2=excluded.lon_e2,expires=excluded.expires`,
          ...pair,profile.id,kind,row.count,row.day,row.lat_e2,row.lon_e2,row.expires);
      return send(res,200,{[kind]:asSnapshot(row)});
    }
    if (method === 'DELETE' && path.startsWith('/links/')) {
      const profile = required(req,time);
      const other = path.slice('/links/'.length);
      if (!ID.test(other) || profile.id === other) throw error(404, 'friend_not_found');
      if (!sql('DELETE FROM friendship WHERE lo=? AND hi=?', ...edge(profile.id,other)).changes) throw error(404, 'friend_not_found');
      return send(res,200,{ok:true});
    }
    throw error(404, 'not_found');
  }

  function staticPage(req,res,url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    let relative;
    try { relative = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    if (!statSync(distRoot, { throwIfNoEntry:false })?.isDirectory()) { res.writeHead(503); return res.end('Build StepStamp before starting the server.'); }
    const root = realpathSync(distRoot);
    let target = resolve(root, '.' + relative);
    if (target !== root && !target.startsWith(root + sep)) { res.writeHead(404); return res.end(); }
    let stat = statSync(target, { throwIfNoEntry:false });
    if (!stat?.isFile()) {
      if (relative !== '/' && extname(relative)) { res.writeHead(404); return res.end(); }
      target = resolve(root,'index.html');
      stat = statSync(target, { throwIfNoEntry:false });
    }
    if (!stat?.isFile() || !realpathSync(target).startsWith(root + sep)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {
      'Content-Type': MIME[extname(target)] ?? 'application/octet-stream',
      'Content-Length':stat.size,
      'Cache-Control':extname(target) === '.html' ? 'no-cache' : 'public, max-age=3600'
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(target).once('error', () => res.destroy()).pipe(res);
  }

  const server = createServer({ requestTimeout:15_000, headersTimeout:10_000, maxHeaderSize:8192 }, async (req,res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy','geolocation=(self), camera=(self), microphone=()');
    if (production) res.setHeader('Strict-Transport-Security','max-age=31536000');
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && url.pathname === '/healthz') {
        const healthy = !!get('SELECT 1 AS alive').alive &&
          statSync(resolve(distRoot,'index.html'),{throwIfNoEntry:false})?.isFile();
        return send(res,healthy?200:503,{ok:!!healthy});
      }
      if (url.pathname === PREFIX || url.pathname.startsWith(PREFIX + '/')) {
        await api(req,res,url.pathname.slice(PREFIX.length) || '/');
      } else if (url.pathname.startsWith('/api/')) {
        send(res,404,{code:'not_found'});
      } else {
        staticPage(req,res,url);
      }
    } catch (e) {
      if (e.status === 429) res.setHeader('Retry-After',e.code==='auth_limited'?'900':'300');
      if (res.headersSent) return res.destroy();
      send(res, e.status ?? 500, {code:e.status ? e.code : 'server_error'});
      // Do not log invite tokens, profile payloads or session cookies.
      if (!e.status) console.error('StepStamp server error:', e.constructor?.name);
    }
  });
  // Expired snapshots are physically removed even while no client is connected.
  clean(now());
  const cleanupTimer=setInterval(()=>{try { clean(now()); } catch(e) { console.error('StepStamp cleanup error:',e.constructor?.name); }},60_000);
  cleanupTimer.unref();
  server.once('close',() => { clearInterval(cleanupTimer); store.close(); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { HOST = '127.0.0.1', PORT = '8787', NODE_ENV, STEPSTAMP_ORIGIN, STEPSTAMP_DB = './data/stepstamp.sqlite', STEPSTAMP_TRUST_PROXY, STEPSTAMP_MODERATION_ENABLED } = process.env;
  // For a fresh SQLite DB and sidecars, default files to owner-only access.
  process.umask(0o077);
  createStepStampServer({dbPath:STEPSTAMP_DB, origin:STEPSTAMP_ORIGIN, production:NODE_ENV==='production', trustProxy:STEPSTAMP_TRUST_PROXY === '1', moderationEnabled:STEPSTAMP_MODERATION_ENABLED === '1'})
    .listen(Number(PORT), HOST, () => console.log(`StepStamp listening on ${HOST}:${PORT}`));
}
