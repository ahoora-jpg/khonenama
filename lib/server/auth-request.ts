export async function readBoundedAuthJson(request:Request,max=4096):Promise<any>{
 try{
  const size=Number(request.headers.get("content-length")||0);
  if(!Number.isFinite(size)||size>max)return null;
  const reader=request.body?.getReader();if(!reader)return null;
  let length=0,raw="";const decoder=new TextDecoder();
  for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}
  return JSON.parse(raw+decoder.decode());
 }catch{return null;}
}
