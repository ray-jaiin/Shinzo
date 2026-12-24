import {createRoot} from "react-dom/client";
import Practice from "./activity";
import {Brand} from "../src/components/brand";
import {tabs,SectionMark} from "../src/components/experiences";
createRoot(document.getElementById("app")!).render(<div className="shell">
 <header className="masthead"><Brand/><small>NSUT</small></header>
 <main><div className="content"><Practice offline/></div></main>
 <nav className="dock" aria-label="Activity preview">{tabs.map(t=><a key={t.id} aria-disabled="true" >
  <SectionMark id={t.id}/>{t.name}</a>)}</nav>
</div>);
