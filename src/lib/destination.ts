// Carry only the two supported share link formats across sign-in.
export function destination(value:unknown):string {
  return typeof value==="string" && /^\/(?:wall\?post|events\?event)=[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value) ? value : "";
}
export function withDestination(path:string, next:string) {
  return destination(next) ? path+(path.includes("?")?"&":"?")+"next="+encodeURIComponent(next) : path;
}

// Only app-generated page paths belong to the shell. No arbitrary URLs,
// APIs, development previews, downloads, or unvalidated notification links.
const pages=new Set(["/","/dating","/events","/wall","/profile","/account","/access",
  "/activity","/activity?view=help","/admin","/admin?view=campus","/account?entry=login"]);

export function campusPath(path:string):boolean {
  if(pages.has(path)||destination(path))return true;
  for(const base of ["/access","/account","/account?entry=login"]){
    const prefix=base+(base.includes("?")?"&":"?")+"next=";
    if(!path.startsWith(prefix))continue;
    try {
      const next=destination(decodeURIComponent(path.slice(prefix.length)));
      return !!next && withDestination(base,next)===path;
    } catch { return false; }
  }
  return false;
}
