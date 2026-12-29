// Reserved infrastructure labels from read-only DNS review, plus conventional service names.
export const tenantDomain = "khonenama.ir";
export const reservedTenantLabels = new Set(["www","sms","payment","rsend","send","d42507bf5dd89186132f7fef47c7eb08","admin","api","mail","smtp","imap","pop","cpanel","webmail","ftp","autodiscover","autoconfig","ns1","ns2","status","support","assets","cdn","static","auth","login","dev","test","staging","preview","workers","dashboard","app","resend","localhost"]);
export function tenantAddressSlug(value:unknown):value is string {
  return typeof value==="string" && /^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(value) && !value.startsWith("xn--") && !reservedTenantLabels.has(value);
}
export function tenantAddressUrl(slug:unknown):string|null {
  return tenantAddressSlug(slug)?`https://${slug}.${tenantDomain}`:null;
}
export function tenantSlugFromHost(host:string):string|null {
  if(!host.endsWith("."+tenantDomain))return null;
  const slug=host.slice(0,-(tenantDomain.length+1));
  return tenantAddressSlug(slug)?slug:null;
}
export function tenantLinkPayload(name:string,slug:unknown){
  const url=tenantAddressUrl(slug);
  if(!url)return null;
  const label=name.trim().replace(/[\u0000-\u001f\u007f]/g," ").slice(0,100);
  if(!label)return null;
  const escaped=label.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
  return {url,text:label+"\n"+url,html:`<a href="${url}">${escaped}</a>`};
}
