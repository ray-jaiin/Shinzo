// The old worker never handles this document. Request an update only for the
// existing AfterHours registration, keeping the ordinary link usable on error.
(async()=>{
  if(!("serviceWorker" in navigator))return;
  const link=document.querySelector("main a");
  const note=document.querySelector("main p");
  const message=note.textContent;
  const update=async()=>{
    const reg=await navigator.serviceWorker.getRegistration("/");
    if(!reg||reg.scope!==location.origin+"/"||
       reg.active?.scriptURL!==location.origin+"/ah-worker.js")return;
    await reg.update();
    const next=reg.installing||reg.waiting;
    if(!next)return;
    await new Promise(resolve=>{
      function changed(){
        if(next.state==="activated"||next.state==="redundant"){
          next.removeEventListener("statechange",changed);
          resolve();
        }
      }
      next.addEventListener("statechange",changed);
      changed();
    });
  };
  let resume=false;
  function onClick(event){
    if(event.button||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    event.preventDefault();
    resume=true;
    note.textContent="Checking for an update. AfterHours will open shortly.";
  }
  link.addEventListener("click",onClick);
  let timer;
  try{
    await Promise.race([update(),new Promise(resolve=>{timer=setTimeout(resolve,6000)})]);
  }catch{ /* A native navigation still works without an update. */ }
  finally{
    clearTimeout(timer);
    link.removeEventListener("click",onClick);
    note.textContent=message;
    if(resume)location.replace("/?launch=1");
  }
})();
