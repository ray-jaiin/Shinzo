import { createElement } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

// A small, independent script can run even if Next's client chunks fail.
// The native GET form remains usable if scripting is disabled entirely.
export default function ServerCheck() {
  return <>
    {createElement("ah-server-check", { className: "contents" },
      <form action="/api/health" method="get" className="contents">
        <p role="status" className="result min-w-0 [overflow-wrap:anywhere]"
          data-state="idle" suppressHydrationWarning>
          Use Check again to open the server response.
        </p>
        <Button type="submit" className="retry min-w-0 touch-manipulation max-[760px]:w-full"
          suppressHydrationWarning>
          <RefreshCw aria-hidden size={17} />
          Check again
        </Button>
      </form>
    )}
    <script async src="/server-check.js" />
  </>;
}
