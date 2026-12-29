import { normalizeTenantGallery } from "../tenant-site-draft.ts";
import type { TenantGalleryItem } from "../tenant-site-draft";
const idValid=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9]{64}$/.test(id);
export const MAX_IMAGE_BYTES=256*1024;
export const MAX_STORED_IMAGES=24;
const dimensions=(w:number,h:number)=>w>0&&h>0&&w<=1600&&h<=1600;
const sig=(a:Uint8Array,b:number[])=>b.every((v,i)=>a[i]===v);
const crc32=(bytes:Uint8Array)=>{let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let j=0;j<8;j++)crc=(crc>>>1)^(crc&1?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
/** Validate raster containers, size and dimensions. Never accept SVG/HTML, metadata-bearing
 * PNG, or arbitrary claimed MIME. The HTTP upload adds full pixel decoding/re-encoding; this primitive alone is not full pixel decoding. */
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

/** Canonicalize bounded canvas PNGs. Decode every scanline and re-encode the
 * filtered pixels; never persist client metadata, unsupported encodings or a
 * truncated/compression-bomb stream. JPEG/WebP input is converted in the UI. */
export async function canonicalTenantImage(bytes:Uint8Array,mime:unknown):Promise<Uint8Array|null>{
  if(mime!=="image/png"||!validTenantImage(bytes,mime))return null;
  try{
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const header=bytes.slice(16,29),h=new DataView(header.buffer);
    const width=h.getUint32(0),height=h.getUint32(4),channels=header[9]===2?3:header[9]===6?4:0;
    if(!channels||header[8]!==8||header[10]!==0||header[11]!==0||header[12]!==0||width>1024||height>1024)return null;
    const stride=width*channels,expected=(stride+1)*height;
    let pos=8,seen=false,ended=false;const idat:Uint8Array[]=[];
    while(pos+12<=bytes.length){
      const size=dv.getUint32(pos),key=String.fromCharCode(...bytes.slice(pos+4,pos+8));
      if(key==="IDAT"){if(ended)return null;seen=true;idat.push(bytes.slice(pos+8,pos+8+size));}
      else if(seen)ended=true;
      if(key==="tRNS"||key==="PLTE")return null;
      pos+=12+size;
    }
    const reader=new Blob(idat.map(chunk=>new Uint8Array(chunk))).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
    const filtered=new Uint8Array(expected);let offset=0;
    for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>expected){await reader.cancel();return null;}filtered.set(value,offset);offset+=value.length;}
    if(offset!==expected)return null;
    // Fully reconstruct image rows and check their filter codes before encoding.
    let previous=new Uint8Array(stride);
    const paeth=(a:number,b:number,c:number)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
    for(let y=0;y<height;y++){
      const start=y*(stride+1),filter=filtered[start];if(filter>4)return null;
      const row=new Uint8Array(stride);
      for(let x=0;x<stride;x++){
        const a=x>=channels?row[x-channels]:0,b=previous[x],c=x>=channels?previous[x-channels]:0;
        const predictor=filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):0;
        row[x]=(filtered[start+x+1]+predictor)&255;
        filtered[start+x+1]=(row[x]-predictor)&255;
      }
      previous=row;
    }
    const compressed=new Uint8Array(await new Response(new Blob([filtered]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
    const chunk=(type:string,data:Uint8Array)=>{
      const result=new Uint8Array(data.length+12),view=new DataView(result.buffer);
      view.setUint32(0,data.length);result.set(new TextEncoder().encode(type),4);result.set(data,8);
      view.setUint32(result.length-4,crc32(result.subarray(4,result.length-4)));return result;
    };
    const pieces=[Uint8Array.of(137,80,78,71,13,10,26,10),chunk("IHDR",header),chunk("IDAT",compressed),chunk("IEND",new Uint8Array())];
    const total=pieces.reduce((sum,part)=>sum+part.length,0);if(total>MAX_IMAGE_BYTES)return null;
    const result=new Uint8Array(total);offset=0;for(const part of pieces){result.set(part,offset);offset+=part.length;}
    return validTenantImage(result,"image/png")?result:null;
  }catch{return null;}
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
    const sanitized=await canonicalTenantImage(bytes,request.headers.get("Content-Type"));
    if(!sanitized)return reply({ok:false,error:"INVALID_IMAGE"},400);
    const id=await saveTenantImage(owned.db,owned.businessId,sanitized,"image/png");
    if(!id)return reply({ok:false,error:"INVALID_IMAGE_OR_LIMIT"},400);
    return reply({ok:true,image:{id,alt:valid[0].alt}});
  }catch{return reply({ok:false,error:"UPLOAD_FAILED"},400);}
}

/** A customer may remove an unused upload. Never delete bytes needed by any
 * durable draft, review or public snapshot. The SQL decision is atomic. */
export async function tenantPrivateMediaLibrary(request:Request,resolveOwner:(request:Request)=>Promise<PrivateImageOwner|null>,id?:unknown):Promise<Response>{
  const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
  try{
    const owner=await resolveOwner(request);if(!owner)return reply({ok:false,error:"OWNER_REQUIRED"},403);
    const {db,businessId}=owner;const storeDb=db as any;
    if(request.method==="GET"){
      const rows=await storeDb.prepare("SELECT id,created_at FROM tenant_website_media WHERE business_id=? ORDER BY created_at DESC LIMIT 24").bind(businessId).all();
      return reply({ok:true,images:rows.results??[]});
    }
    if(request.method!=="DELETE"||!idValid(id))return reply({ok:false,error:"INVALID_IMAGE"},400);
    const referenced=(table:string,column:string)=>"NOT EXISTS(SELECT 1 FROM "+table+" t,json_each(t."+column+",'$.gallery') j WHERE t.business_id=? AND json_extract(j.value,'$.id')=?)";
    const result=await storeDb.prepare("DELETE FROM tenant_website_media WHERE business_id=? AND id=? AND "+referenced("tenant_website_drafts","content_json")+" AND "+referenced("tenant_website_reviews","snapshot_json")+" AND "+referenced("tenant_website_publications","snapshot_json")).bind(businessId,id,businessId,id,businessId,id,businessId,id).run();
    if(Number(result?.meta?.changes??result?.changes)!==1)return reply({ok:false,error:"IMAGE_REFERENCED_OR_UNAVAILABLE"},409);
    return reply({ok:true});
  }catch{return reply({ok:false,error:"MEDIA_UNAVAILABLE"},503);}
}
