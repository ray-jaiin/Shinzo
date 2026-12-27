import {createRoot} from "react-dom/client";
import Campus from "../src/app/admin/campus";
import pictures from "./fictional.json";
createRoot(document.getElementById("app")!).render(<div className="shell">
 <header className="masthead"/><main><div className="content"><Campus pictures={pictures} offline/></div></main>
 <nav className="dock" aria-label="Preview"/>
</div>);
