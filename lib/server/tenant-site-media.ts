import { normalizeTenantGallery } from "../tenant-site-draft.ts";
import type { TenantGalleryItem } from "../tenant-site-draft";
const idValid=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9]{64}$/.test(id);
export const MAX_IMAGE_BYTES=256*1024;
export const MAX_STORED_IMAGES=24;
const dimensions=(w:number,h:number)=>w>0&&h>0&&w<=1600&&h<=1600;
const sig=(a:Uint8Array,b:number[])=>b.every((v,i)=>a[i]===v);
const crc32=(bytes:Uint8Array)=>{let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
/** Validate raster containers, size and dimensions. Never accept SVG/HTML, metadata-bearing
 * PNG, or arbitrary claimed MIME. A real production review should additionally decode
 * and re-encode on the server; container validation is not full pixel decoding. */
export function validTenantImage(bytes:Uint8Array,mime:unknown):boolean{
  if(bytes.length<24||bytes.length>MAX_IMAGE_BYTES)return false;
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(mime==="image/png"){
    if(!sig(bytes,[137,80,78,71,13,10,26,10]))return false;
    let pos=8,header=false,pixels=false;
    while(pos+12<=bytes.length){
      const size=d.getUint32(pos),end=pos+12+size;
      if(end>bytes.length)return false;
      const key=String.fromCharCode(...bytes.slice(pos+4,pos+8));
      if(crc32(bytes.subarray(pos+4,end-4))!==d.getUint32(end-4))return false;
      if(!header){if(key!=="IHDR"||size!==13||!dimensions(d.getUint32(pos+8),d.getUint32(pos+12)))return false;header=true;}
      else if(key==="IDAT"){if(!size)return false;pixels=true;}
      else if(key==="IEND")return size===0&&pixels&&end===bytes.length;
      else if(!["PLTE","tRNS","sRGB","gAMA","pHYs","cHRM"].includes(key))return false;
      pos=end;
    }
  }else if(mime==="image/jpeg"){
    if(!sig(bytes,[255,216])||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return false;
    let pos=2,frame=false;
    while(pos+4<bytes.length){
      if(bytes[pos++]!==255)return false;
      while(bytes[pos]===255)pos++;
      const marker=bytes[pos++],size=d.getUint16(pos);
      if(size<2||pos+size>bytes.length)return false;
      if(marker===192||marker===193||marker===194){
        if(size<8||!dimensions(d.getUint16(pos+5),d.getUint16(pos+3)))return false;
        frame=true;
      }else if(marker===218)return frame&&pos+size<bytes.length-2;
      else if(![224,238,219,196,221].includes(marker))return false;
      pos+=size;
    }
  }
  return false;
}
const encode=(bytes:Uint8Array)=>{let value="";for(let p=0;p<bytes.length;p+=8192)value+=String.fromCharCode(...bytes.subarray(p,p+8192));return btoa(value);};
const decode=(encoded:string)=>Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
const hash=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new Uint8Array(bytes))),b=>b.toString(16).padStart(2,"0")).join("");
const validBusiness=(id:number)=>Number.isSafeInteger(id)&&id>0;
const noTable=(e:unknown)=>/no such table.*tenant_website_media/i.test(String(e));
export async function saveTenantImage(db:any,businessId:number,bytes:Uint8Array,mime:string):Promise<string|null>{
  if(!validBusiness(businessId)||!validTenantImage(bytes,mime))return null;
  const id=await hash(bytes);
  // One atomic bounded insert; re-upload identical bytes is idempotent.
  await db.prepare("INSERT OR IGNORE INTO tenant_website_media(business_id,id,mime,encoded,created_at) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM tenant_website_media WHERE business_id=?)<?")
    .bind(businessId,id,mime,encode(bytes),new Date().toISOString(),businessId,MAX_STORED_IMAGES).run();
  const found=await readTenantImage(db,businessId,id);
  return found?id:null;
}
export async function readTenantImage(db:any,businessId:number,id:unknown):Promise<{bytes:Uint8Array;mime:string}|null>{
  if(!validBusiness(businessId)||!idValid(id))return null;
  try{
    const row=await db.prepare("SELECT mime,encoded FROM tenant_website_media WHERE business_id=? AND id=?").bind(businessId,id).first();
    if(typeof row?.encoded!=="string"||row.encoded.length>349528)return null;
    const bytes=decode(row.encoded);
    return validTenantImage(bytes,row.mime)&&await hash(bytes)===id?{bytes,mime:row.mime}:null;
  }catch(error){if(noTable(error))return null;throw error;}
}
export async function ownsTenantGallery(db:any,businessId:number,gallery:TenantGalleryItem[]):Promise<boolean>{
  for(const image of gallery)if(!await readTenantImage(db,businessId,image.id))return false;
  return true;
}
export function tenantImageResponse(media:{bytes:Uint8Array;mime:string}|null):Response{
  const headers={"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'", "Cross-Origin-Resource-Policy":"same-origin"};
  return media?new Response(new Uint8Array(media.bytes),{headers:{...headers,"Content-Type":media.mime}}):new Response("یافت نشد",{status:404,headers});
}
export async function readImageRequest(request:Request):Promise<Uint8Array|null>{
  const reader=request.body?.getReader();if(!reader)return null;
  const chunks:Uint8Array[]=[];let total=0;
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_IMAGE_BYTES){await reader.cancel();return null;}chunks.push(value);}
  const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return bytes;
}

type PrivateImageOwner={db:unknown;businessId:number};
/** The route passes a verified active owner resolver, never an id from a request. */
export async function tenantPrivateImageResponse(request:Request,id:unknown,resolveOwner:(request:Request)=>Promise<PrivateImageOwner|null>):Promise<Response>{
  try{const owned=await resolveOwner(request);return tenantImageResponse(owned?await readTenantImage(owned.db,owned.businessId,id):null);}catch{return tenantImageResponse(null);}
}

export async function tenantPrivateUploadResponse(request:Request,resolveOwner:(request:Request)=>Promise<PrivateImageOwner|null>):Promise<Response>{
  const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
  try{
    const owned=await resolveOwner(request);
    if(!owned)return reply({ok:false,error:"UNAVAILABLE"},403);
    const alt=decodeURIComponent(request.headers.get("X-Image-Alt")||"");
    const valid=normalizeTenantGallery([{id:"a".repeat(64),alt}]);
    if(!valid)return reply({ok:false,error:"INVALID_ALT"},400);
    const bytes=await readImageRequest(request);
    if(!bytes)return reply({ok:false,error:"TOO_LARGE"},413);
    const id=await saveTenantImage(owned.db,owned.businessId,bytes,request.headers.get("Content-Type")||"");
    if(!id)return reply({ok:false,error:"INVALID_IMAGE_OR_LIMIT"},400);
    return reply({ok:true,image:{id,alt:valid[0].alt}});
  }catch{return reply({ok:false,error:"UPLOAD_FAILED"},400);}
}
