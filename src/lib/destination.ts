// Only approved destinations and typed share links survive sign-in.
export function destination(value:unknown):string {
  if(value==="/events"||value==="/wall"||value==="/market"||value==="/dating")return value;
  return typeof value==="string" && /^\/(?:wall\?post|events\?event|market\?item)=[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value) ? value : "";
}
export function withDestination(path:string, next:string) {
  return destination(next) ? path+(path.includes("?")?"&":"?")+"next="+encodeURIComponent(next) : path;
}

// Only app-generated page paths belong to the shell. No arbitrary URLs,
// APIs, development previews, downloads, or unvalidated notification links.
const pages=new Set(["/","/dating","/events","/wall","/market","/profile","/account","/access",
  "/account?view=settings","/account?view=edit","/wall?view=mine","/events?view=mine","/market?view=mine","/market?view=review","/dating?view=mine","/dating?view=preferences","/activity","/activity?view=help","/admin","/admin?view=campus","/account?entry=login"]);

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
