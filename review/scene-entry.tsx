import {createRoot} from "react-dom/client";
import Practice from "./scene";
import {Brand} from "../src/components/brand";
import {tabs,SectionMark} from "../src/components/experiences";
createRoot(document.getElementById("app")!).render(<div className="shell">
 <header className="masthead"><Brand/><small>Offline preview</small></header>
 <main><div className="content"><Practice offline/></div></main>
 <nav className="dock" aria-label="Scene preview">{tabs.map(t=><a key={t.id} aria-disabled="true" aria-current={t.id==="events"?"page":undefined}>
  <SectionMark id={t.id}/>{t.name}</a>)}</nav>
</div>);
