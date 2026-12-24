import {createRoot} from "react-dom/client";
import Practice from "./admin";
import {Brand} from "../src/components/brand";
createRoot(document.getElementById("app")!).render(<div className="shell">
 <header className="masthead"><Brand/><small>NSUT</small></header>
 <main><div className="content"><Practice offline/></div></main>
</div>);
