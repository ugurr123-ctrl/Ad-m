import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, chmodSync, rmSync, renameSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const source=resolve(process.env.STEPSTAMP_DB || './data/stepstamp.sqlite');
const dest=resolve(process.argv[2] || './backups/stepstamp-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');
if (!existsSync(source) || existsSync(dest) || dest===source) throw Error('Source must exist and destination must be a new file');
process.umask(0o077);
mkdirSync(dirname(dest),{recursive:true,mode:0o700});
const partial=dest+'.partial';
if(existsSync(partial)) throw Error('Partial backup already exists');
const input=new DatabaseSync(source,{readOnly:true});
let output;
try {
  input.exec('PRAGMA busy_timeout=5000; BEGIN');
  output=new DatabaseSync(partial);
  output.exec('PRAGMA foreign_keys=ON; BEGIN');
  const schema=input.prepare("SELECT sql FROM sqlite_master WHERE type IN ('table','index') AND sql IS NOT NULL ORDER BY CASE WHEN type='table' THEN 0 ELSE 1 END").all();
  for(const row of schema) output.exec(row.sql);
  // No authentication sessions/invitations, throttle identities or health/location
  // snapshots ever leave the main DB. Copy only durable account and friend rows.
  const accounts=input.prepare('SELECT id,name,handle,password_salt,password_hash,recovery_hash,expires FROM profiles WHERE expires>?').all(Date.now());
  const ids=new Set();
  const accountInsert=output.prepare('INSERT INTO profiles VALUES(?,?,?,?,?,?,?)');
  for(const a of accounts){accountInsert.run(a.id,a.name,a.handle,a.password_salt,a.password_hash,a.recovery_hash,a.expires); ids.add(a.id);}
  const linkInsert=output.prepare('INSERT INTO friendship VALUES(?,?)');
  for(const f of input.prepare('SELECT lo,hi FROM friendship').all()) if(ids.has(f.lo)&&ids.has(f.hi)) linkInsert.run(f.lo,f.hi);
  if(input.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='friend_block'").get()){
    const blockInsert=output.prepare('INSERT INTO friend_block VALUES(?,?)');
    for(const block of input.prepare('SELECT owner,peer FROM friend_block').all()) if(ids.has(block.owner)&&ids.has(block.peer)) blockInsert.run(block.owner,block.peer);
  }
  output.exec('COMMIT');
  if(output.prepare('PRAGMA integrity_check').get().integrity_check!=='ok') throw Error('Backup integrity check failed');
  output.close(); output=undefined;
  chmodSync(partial,0o600); renameSync(partial,dest);
  console.log('Backup complete; only active accounts, friendships and blocks.');
} catch(e) { if(output) output.close(); rmSync(partial,{force:true}); throw e; }
finally {input.close();}
