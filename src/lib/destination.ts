// Carry only the two supported share link formats across sign-in.
export function destination(value:unknown):string {
  return typeof value==="string" && /^\/(?:wall\?post|events\?event)=[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value) ? value : "";
}
export function withDestination(path:string, next:string) {
  return destination(next) ? path+(path.includes("?")?"&":"?")+"next="+encodeURIComponent(next) : path;
}
