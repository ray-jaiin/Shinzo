import {createRoot} from "react-dom/client";
import {Panel} from "./app";
import Practice from "./practice";
createRoot(document.getElementById("app")!).render(<div className="board" style={{height:"100dvh"}}>
  <Panel initial="dating" single={true} dating={<Practice offline/>}/>
</div>);
