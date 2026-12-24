// Bound the time to read the response body as well as to receive headers.
// Do not replay writes automatically. A slow request may already have succeeded.
export async function requestJSON(url:string, options:RequestInit={}, ms=15000) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try {
    const response=await fetch(url,{...options,cache:"no-store",mode:"same-origin",signal:controller.signal});
    const data=await response.json();
    return {response,data};
  } catch(error) {
    if(controller.signal.aborted) throw new Error("Request timed out. Check your connection and reload to see the latest status.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
