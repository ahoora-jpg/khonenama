import { readFile, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const configPath = resolve(process.env.SMS_BRIDGE_CONFIG || "./sms-bridge.config.json");
const journalPath = resolve(process.env.SMS_BRIDGE_JOURNAL || "./sms-bridge.journal.json");
const delay = ms => new Promise(done=>setTimeout(done,ms));

export function validateConfig(c) {
  if (!c || ![2,"default"].includes(c.simNumber)) throw Error("Invalid bridge configuration");
  let site,phone;
  try{site=new URL(c.siteUrl);phone=new URL(c.phoneUrl);}catch{throw Error("Invalid bridge URL");}
  if(site.protocol!=="https:" || !["khonenama.ir","www.khonenama.ir","sms.khonenama.ir"].includes(site.hostname) || site.username || site.password ||
    phone.protocol!=="http:" || !/^(?:localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(phone.hostname) || phone.username || phone.password)
    throw Error("Bridge endpoints must be Khonenama HTTPS and a private phone address");
  if (!c.bridgeToken || !c.phoneUser || !c.phonePassword || !["/message","/messages"].includes(c.sendPath)) throw Error("Missing bridge configuration");
  if (!["/message/{id}","/messages/{id}"].includes(c.statusPath)) throw Error("Status endpoint must be confirmed on the installed device");
  return c;
}

async function loadJournal() { try { return JSON.parse(await readFile(journalPath,"utf8")); } catch(e) { if(e.code==="ENOENT") return {}; throw e; } }
async function saveJournal(journal) {
  await writeFile(journalPath+".tmp",JSON.stringify(journal),{mode:0o600});
  await rename(journalPath+".tmp",journalPath);
}

export function parseExpiry(value) {
  if(typeof value!=="string")return NaN;
  // D1 datetime() values are UTC even when SQLite omits the timezone suffix.
  return Date.parse(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d+)?$/.test(value)?value.replace(" ","T")+"Z":value);
}
export function gatewayPayload(job) {
  if (![2,"default"].includes(job.simNumber)) throw Error("Approved SIM selection required");
  return { id: job.gatewayId, textMessage:{text:job.body}, phoneNumbers:[job.phone], ...(job.simNumber===2?{simNumber:2}:{}), withDeliveryReport:true,
    ttl:Math.max(5,Math.floor((parseExpiry(job.expiresAt)-Date.now())/1000)) };
}

export async function bridgeRequest(config,action,fields={},options={}) {
  const safeRetry=["heartbeat","authorize","inboxSenders","inboxHealthy","report","inbound"].includes(action);
  const attempts=safeRetry?3:1,send=options.fetch||fetch,sleep=options.sleep||delay;
  const body=JSON.stringify({action,simNumber:config.simNumber,...fields});
  const headers={"Authorization":"Bearer "+config.bridgeToken,"Content-Type":"application/json","Connection":"close"};
  if(config.durableEvents===true&&["report","inbound"].includes(action))headers["x-sms-event-protocol"]="1";
  for(let attempt=0;attempt<attempts;attempt++){
    try{
      const response=await send(new URL("/api/v1/sms/bridge",config.siteUrl),{method:"POST",headers,body,signal:AbortSignal.timeout(15000)});
      const data=await response.json().catch(()=>({error:'INVALID_RESPONSE'}));
      if(response.ok)return data;
      const error=new Error("Bridge API rejected request: "+response.status+" "+String(data.error||""));
      error.status=response.status;error.code=String(data.error||'BRIDGE_HTTP_ERROR');
      error.permanent=response.status>=400&&response.status<500&&response.status!==429;
      error.retryAfter=Math.min(300,Math.max(0,Number(response.headers.get('retry-after')||0)||0));
      throw error;
    }catch(error){
      const transient=!error.permanent&&(error.status===429||error.status>=500||["TimeoutError","AbortError","TypeError"].includes(error.name));
      if(!transient||attempt===attempts-1)throw error;
      await sleep(Math.max(error.retryAfter*1000||0,Math.min(30000,1000*2**attempt)));
    }
  }
}

export async function gatewayRequest(config,path,method,body) {
  const response=await fetch(new URL(path,config.phoneUrl),{method,headers:{"Authorization":"Basic "+Buffer.from(config.phoneUser+":"+config.phonePassword).toString("base64"),"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>({}));
  return {status:response.status,ok:response.ok,data,totalCount:response.headers.get("x-total-count")};
}

export async function reconcileJob(config,job) {
  let result;
  try { result=await gatewayRequest(config,config.statusPath.replace("{id}",encodeURIComponent(job.gatewayId)),"GET"); }
  catch { return {uncertain:true}; }
  if(!result.ok || !["Pending","Processed","Sent","Delivered","Failed","Cancelled"].includes(result.data.state)) return {uncertain:true};
  return {gatewayState:result.data.state};
}

// Keep the sender filter local: no unrelated phone message bodies go to the
// site or logs. Require the complete server allowlist and outbound timestamps.
export function eligibleInboxSenders(response) {
  if (response?.inboxVersion!==2 || !Array.isArray(response.phones) || !response.eligibleSince ||
      typeof response.eligibleSince !== "object") throw Error("Incomplete inbox sender lookup");
  const allowed=new Map();
  for(const phone of response.phones) {
    const since=parseExpiry(response.eligibleSince[phone]);
    if(typeof phone!=="string" || !/^\+[1-9]\d{7,14}$/.test(phone) || !Number.isFinite(since))
      throw Error("Invalid inbox sender lookup");
    allowed.set(phone,since);
  }
  return allowed;
}

export async function syncInbox(config,seen,allowed,options={}) {
  const requestPhone=options.gatewayRequest||gatewayRequest;
  const requestBridge=options.bridgeRequest||bridgeRequest;
  const now=options.now??Date.now();
  if(!(allowed instanceof Map)) throw Error("Incomplete inbox sender lookup");
  if(allowed.size===0)return seen;
  let earliest=now;
  for(const since of allowed.values())earliest=Math.min(earliest,since);
  const from=Math.max(now-90*86400_000,earliest);
  const pageSize=500,maxPages=200;
  let offset=0,expectedTotal=null;
  const pageSignatures=new Set();
  for(let page=0;page<maxPages;page++) {
    // The fixed date window prevents newly arriving SMS from shifting offsets.
    const query=new URLSearchParams({type:"SMS",limit:String(pageSize),offset:String(offset),
      from:new Date(from).toISOString(),to:new Date(now).toISOString()});
    const result=await requestPhone(config,"/inbox?"+query,"GET");
    if(!result.ok || !Array.isArray(result.data) || result.data.length>pageSize)
      throw Error("Phone inbox unavailable");
    if(result.totalCount!==null && result.totalCount!==undefined) {
      if(!/^\d+$/.test(String(result.totalCount)))throw Error("Invalid phone inbox count");
      const total=Number(result.totalCount);
      if(!Number.isSafeInteger(total) || (expectedTotal!==null && expectedTotal!==total))
        throw Error("Phone inbox changed during reconciliation");
      expectedTotal=total;
      if(offset+result.data.length>total || (result.data.length<pageSize && offset+result.data.length!==total))
        throw Error("Incomplete phone inbox page");
    }
    const signature=createHash("sha256").update(JSON.stringify(result.data.map(item=>[item.id,item.sender,item.createdAt]))).digest("hex");
    if(result.data.length && pageSignatures.has(signature))throw Error("Phone inbox pagination not supported");
    pageSignatures.add(signature);
    for(const item of result.data) {
      const id=String(item.id||""),sender=String(item.sender||""),receivedAt=item.createdAt;
      if(!id || !allowed.has(sender))continue;
      const received=parseExpiry(receivedAt);
      if(!Number.isFinite(received)||received<allowed.get(sender)||received<from||received>now)continue;
      const body=String(item.contentPreview||item.content||"");
      if(!body)continue;
      const key=createHash("sha256").update(JSON.stringify([id,sender,receivedAt,body])).digest("hex");
      if(Object.hasOwn(seen,key))continue;
      await requestBridge(config,"inbound",{id,sender,body,receivedAt});
      seen[key]=now;
    }
    offset+=result.data.length;
    if((expectedTotal!==null && offset===expectedTotal) || result.data.length<pageSize) {
      for(const [id,time] of Object.entries(seen))if(time<now-7*86400_000)delete seen[id];
      return seen;
    }
  }
  throw Error("Phone inbox pagination exceeded safe bound");
}

export async function syncInboxCycle(config,seen,options={}) {
  const requestBridge=options.bridgeRequest||bridgeRequest;
  const eligible=eligibleInboxSenders(await requestBridge(config,"inboxSenders",{inboxVersion:2}));
  await syncInbox(config,seen,eligible,options);
  await requestBridge(config,"inboxHealthy");
}

export async function processJob(config,job,journal) {
  if (![2,"default"].includes(job.simNumber) || job.simNumber!==config.simNumber || !/^\+\d{8,15}$/.test(job.phone) || !Number.isFinite(parseExpiry(job.expiresAt)) || parseExpiry(job.expiresAt)<=Date.now()) {
    journal[job.id]={job,phase:"report_pending",report:{uncertain:true}}; await saveJournal(journal); return;
  }
  const permission=await bridgeRequest(config,"authorize",{messageId:job.id,leaseToken:job.leaseToken});
  if(!permission.allowed){
    await bridgeRequest(config,"report",{messageId:job.id,leaseToken:job.leaseToken,gatewayMessageId:job.gatewayId,gatewayState:"Cancelled"});
    return;
  }
  // Write ahead: a crash after this point can never cause automatic re-submission.
  journal[job.id]={job,phase:"submission_started"}; await saveJournal(journal);
  let report;
  try {
    const response=await gatewayRequest(config,config.sendPath,"POST",gatewayPayload(job));
    if(response.ok && typeof response.data.id==="string" && /^[a-zA-Z0-9_-]{1,120}$/.test(response.data.id)){
      job.gatewayId=response.data.id;
      journal[job.id]={job,phase:"submission_started"};await saveJournal(journal);
    }
    report=response.ok ? await reconcileJob(config,job) : {uncertain:true};
  } catch { report=await reconcileJob(config,job); }
  journal[job.id]={job,phase:"report_pending",report}; await saveJournal(journal);
  await bridgeRequest(config,"report",{messageId:job.id,leaseToken:job.leaseToken,gatewayMessageId:job.gatewayId,...report});
  delete journal[job.id]; await saveJournal(journal);
}

export function bridgeBackoff(streak,permanent=false) { return permanent?300000:Math.min(300000,15000*2**Math.min(5,Math.max(0,streak-1))); }

export async function main() {
  const config=validateConfig(JSON.parse(await readFile(configPath,"utf8")));
  if (process.env.SMS_ENABLE_SEND!=="YES") throw Error("Bridge is disarmed. SMS_ENABLE_SEND=YES is required after authorization.");
  const journal=await loadJournal();
  const seen=Object.create(null);
  let lastInboxPoll=0,failureStreak=0;
  while(true) {
    let phase="site-heartbeat",cycleDelay=15000;
    try {
      await bridgeRequest(config,"heartbeat");
      phase="journal-reconciliation";
      for (const entry of Object.values(journal)) {
        if(entry.phase==="needs_review")continue;
        const report=entry.phase==="report_pending"?entry.report:await reconcileJob(config,entry.job);
        try {
          await bridgeRequest(config,"report",{messageId:entry.job.id,leaseToken:entry.job.leaseToken,gatewayMessageId:entry.job.gatewayId,...report});
          delete journal[entry.job.id]; await saveJournal(journal);
        } catch(error) {
          if(!error.permanent)throw error;
          entry.phase="needs_review";await saveJournal(journal);
          console.error(JSON.stringify({component:"sms-bridge",phase:"journal-reconciliation",reason:"REPORT_REQUIRES_REVIEW"}));
        }
      }
      phase="phone-health";
      const health=await gatewayRequest(config,"/health","GET");
      if(!health.ok) throw Error("Phone gateway is offline");
      if(config.enableInbox===true&&Date.now()-lastInboxPoll>60_000){
        phase="inbox-sync";
        await syncInboxCycle(config,seen);lastInboxPoll=Date.now();
      }
      phase="queue-claim";
      const {job}=await bridgeRequest(config,"claim");
      phase="message-processing";
      if(job) await processJob(config,job,journal);
      phase="delivery-reconciliation";
      const reconciliation=await bridgeRequest(config,"reconcile");
      if(reconciliation.job){
        const pending=reconciliation.job;
        const report=await reconcileJob(config,pending);
        if(!report.uncertain) await bridgeRequest(config,"report",{messageId:pending.id,leaseToken:pending.leaseToken,gatewayMessageId:pending.gatewayId,...report});
      }
      failureStreak=0;
    } catch(e) {
      failureStreak++;cycleDelay=bridgeBackoff(failureStreak,e.permanent===true);
      console.error(JSON.stringify({component:"sms-bridge",phase,reason:e.permanent?"PERMANENT_REQUEST_FAILURE":"DEPENDENCY_UNAVAILABLE",status:Number.isInteger(e.status)?e.status:undefined,retryInMs:cycleDelay}));
    }
    await delay(cycleDelay);
  }
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
