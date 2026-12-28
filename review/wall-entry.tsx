import {createRoot} from "react-dom/client";
import Practice from "./wall";
import {Brand} from "../src/components/brand";
import {tabs,SectionMark} from "../src/components/experiences";
createRoot(document.getElementById("app")!).render(<div className="shell">
 <header className="masthead"><Brand/><small>NSUT</small></header>
 <main><div className="content"><Practice offline/></div></main>
 <nav className="dock" aria-label="Wall preview"><button className="wa-create" aria-label="New post" onClick={()=>window.dispatchEvent(new Event("ah-wall-create"))}><span>+</span></button>{tabs.map(t=><a key={t.id} aria-disabled="true" aria-current={t.id==="wall"?"page":undefined}>
  <SectionMark id={t.id}/>{t.name}</a>)}</nav>
</div>);
