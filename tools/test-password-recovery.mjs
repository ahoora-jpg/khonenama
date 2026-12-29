import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {DatabaseSync} from 'node:sqlite';import {webcrypto} from 'node:crypto';import vm from 'node:vm';import ts from 'typescript';
function load(path,imports={}){const exports={};vm.runInNewContext(ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:n=>imports[n],crypto:webcrypto,TextEncoder,Uint8Array,AbortSignal,fetch,console});return exports;}
const passwords=load('lib/server/password.ts');const clientVerifier=load('lib/server/client-password-verifier.ts');const recovery=load('lib/server/password-recovery.ts',{'./password':passwords,'./client-password-verifier':clientVerifier});
function fixture(){const sql=new DatabaseSync(':memory:');sql.exec(readFileSync('db/schema.sql','utf8'));sql.exec("INSERT INTO users(id,full_name,phone,email) VALUES('owner','Test','09000000000','owner@example.com')");const db={prepare(q){return{values:[],bind(...v){this.values=v;return this},async first(){return sql.prepare(q).get(...this.values)||null},async run(){return{meta:{changes:sql.prepare(q).run(...this.values).changes}}}}},async batch(statements){sql.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}};return{sql,db};}
const settings={RESEND_API_KEY:'test-secret-placeholder',RECOVERY_EMAIL_FROM:'noreply@khonenama.ir',PASSWORD_VERIFIER_PEPPER:'test-password-verifier-pepper-that-is-long-enough'};
test('Valid email receives a single-use reset link; storage never contains token and old sessions are revoked',async()=>{const f=fixture();let payload;await recovery.requestRecovery(f.db,settings,'owner@example.com','09000000000','1',async(u,o)=>{payload=JSON.parse(o.body);return{ok:true};});const token=payload.text.match(/#reset=([a-f0-9]{64})/)[1];assert.notEqual(f.sql.prepare('SELECT token_hash FROM password_reset_tokens').get().token_hash,token);f.sql.exec("INSERT INTO auth_sessions(token_hash,user_id,expires_at) VALUES('session','owner',datetime('now','+1 day'))");await recovery.resetPassword(f.db,settings,token,'new-password-123');assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM auth_sessions').get().n,0);const row=f.sql.prepare('SELECT * FROM users').get();assert.equal(await passwords.verifyPassword('new-password-123',row.password_hash,row.password_salt,row.password_iterations),true);await assert.rejects(recovery.resetPassword(f.db,settings,token,'another-password'),/RESET_EXPIRED/);});
test('Unknown account never sends email; incorrect phone never creates a token',async()=>{const f=fixture();let sent=0;await recovery.requestRecovery(f.db,settings,'owner@example.com','09111111111','2',async()=>{sent++;return{ok:true};});assert.equal(sent,0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM password_reset_tokens').get().n,0);});
test('Expired links cannot change password and provider failures remove unusable token',async()=>{const f=fixture();await assert.rejects(recovery.requestRecovery(f.db,settings,'owner@example.com','09000000000','3',async()=>({ok:false})),/EMAIL_SEND_FAILED/);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM password_reset_tokens').get().n,0);const token='a'.repeat(64);f.sql.prepare("INSERT INTO password_reset_tokens(token_hash,user_id,channel,destination,expires_at) VALUES(?,'owner','email','owner@example.com',datetime('now','-1 minute'))").run(await recovery.recoveryHash(token));await assert.rejects(recovery.resetPassword(f.db,settings,token,'new-password-123'),/RESET_EXPIRED/);assert.equal(f.sql.prepare('SELECT password_hash FROM users').get().password_hash,null);});
test('Recovery rate limiting rejects sixth attempt',async()=>{const f=fixture();for(let i=0;i<5;i++)await recovery.requestRecovery(f.db,settings,'unknown@example.com','09000000000','4');await assert.rejects(recovery.requestRecovery(f.db,settings,'unknown@example.com','09000000000','4'),/TOO_MANY_ATTEMPTS/);});
test('New free-tier verifier is salted, server-peppered, and does not accept a different verifier',async()=>{const raw='a'.repeat(64);const stored=await clientVerifier.storeClientPasswordHash(settings,raw);assert.match(stored,/^client-pbkdf2-v1\$[0-9a-f]{64}$/);assert.equal(await clientVerifier.verifyClientPasswordHash(settings,raw,stored),true);assert.equal(await clientVerifier.verifyClientPasswordHash(settings,'b'.repeat(64),stored),false);});


test('Invalid, expired and suspended-account reset tokens fail before expensive password hashing',async()=>{
 const f=fixture();let expensive=0;
 const guarded=load('lib/server/password-recovery.ts',{'./password':{...passwords,hashPassword:async()=>{expensive++;throw Error("unexpected expensive hash");}},'./client-password-verifier':clientVerifier});
 const missing='b'.repeat(64),expired='c'.repeat(64),suspended='d'.repeat(64);await guarded.ensureRecovery(f.db);
 for(const [token,time] of [[expired,"-1 minute"],[suspended,"+15 minutes"]])f.sql.prepare("INSERT INTO password_reset_tokens(token_hash,user_id,channel,destination,expires_at) VALUES(?,'owner','email','owner@example.com',datetime('now',?))").run(await guarded.recoveryHash(token),time);
 await assert.rejects(guarded.resetPassword(f.db,settings,missing,'new-password-123'),/RESET_EXPIRED/);
 await assert.rejects(guarded.resetPassword(f.db,settings,expired,'new-password-123'),/RESET_EXPIRED/);
 f.sql.exec("UPDATE users SET status='blocked' WHERE id='owner'");
 await assert.rejects(guarded.resetPassword(f.db,settings,suspended,'new-password-123'),/RESET_EXPIRED/);
 assert.equal(expensive,0);
});
test('Concurrent login failures are counted atomically while preserving 10-failure / 15-minute policy',async()=>{
 const f=fixture(),rate=load('lib/server/business-login-rate.ts');
 f.sql.exec("CREATE TABLE IF NOT EXISTS auth_rate_limits(key_hash TEXT PRIMARY KEY,failures INTEGER NOT NULL DEFAULT 0,window_started TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,blocked_until TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
 await Promise.all(Array.from({length:10},()=>rate.recordBusinessLoginFailure(f.db,"fixture")));
 const row=f.sql.prepare("SELECT failures,blocked_until FROM auth_rate_limits WHERE key_hash='fixture'").get();assert.equal(row.failures,10);assert.ok(row.blocked_until);
 f.sql.exec("UPDATE auth_rate_limits SET window_started=datetime('now','-16 minutes'),blocked_until=NULL WHERE key_hash='fixture'");
 assert.equal(await rate.recordBusinessLoginFailure(f.db,"fixture"),1);assert.equal(f.sql.prepare("SELECT blocked_until FROM auth_rate_limits WHERE key_hash='fixture'").get().blocked_until,null);
});

test("Auth JSON parser rejects oversized request streams before parsing",async()=>{
 // The VM loader needs the browser-compatible stream text decoder.
 const exports={};vm.runInNewContext(ts.transpileModule(readFileSync('lib/server/auth-request.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,TextDecoder,JSON,Number});
 const parse=exports.readBoundedAuthJson;
 const req=body=>new Request("https://khonenama.ir/test",{method:"POST",body});
 assert.equal((await parse(req('{"phone":"09000000000"}'))).phone,"09000000000");
 assert.equal(await parse(req(JSON.stringify({password:"x".repeat(4096)}))),null);
});
