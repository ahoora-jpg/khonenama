const policy={"draft-write":30,"media-upload":6,"media-delete":12,"media-read":240,"lifecycle-write":12,"billing-write":6} as const;
export type TenantAction=keyof typeof policy;
export async function consumeTenantAction(db:any,businessId:number,action:TenantAction,now=new Date()):Promise<boolean>{
 if(!Number.isSafeInteger(businessId)||businessId<=0||!Object.hasOwn(policy,action)||!Number.isFinite(now.getTime()))return false;
 const minute=Math.floor(now.getTime()/60000),limit=policy[action];
 const result=await db.prepare("INSERT INTO tenant_website_action_limits(business_id,action,minute,requests) VALUES(?,?,?,1) ON CONFLICT(business_id,action) DO UPDATE SET minute=excluded.minute,requests=CASE WHEN tenant_website_action_limits.minute=excluded.minute THEN tenant_website_action_limits.requests+1 ELSE 1 END WHERE tenant_website_action_limits.minute<excluded.minute OR (tenant_website_action_limits.minute=excluded.minute AND tenant_website_action_limits.requests<?)").bind(businessId,action,minute,limit).run();
 return Number(result?.meta?.changes??result?.changes)===1;
}
type Owner={db:any;businessId:number};
const headers={"Cache-Control":"private, no-store"};
export async function tenantActionGate(owner:Owner,action:TenantAction):Promise<Response|null>{
 try{if(await consumeTenantAction(owner.db,owner.businessId,action))return null;}
 catch{return Response.json({ok:false,error:"LIMITS_UNAVAILABLE"},{status:503,headers});}
 return Response.json({ok:false,error:"TOO_MANY_ATTEMPTS"},{status:429,headers:{...headers,"Retry-After":"60"}});
}
export async function withTenantAction<T extends Owner>(request:Request,resolve:(r:Request)=>Promise<T|null>,action:TenantAction,handle:(owner:T)=>Promise<Response>):Promise<Response>{
 try{
  const owner=await resolve(request);if(!owner)return Response.json({ok:false,error:"OWNER_REQUIRED"},{status:403,headers});
  const blocked=await tenantActionGate(owner,action);return blocked??handle(owner);
 }catch{return Response.json({ok:false,error:"UNAVAILABLE"},{status:503,headers});}
}
