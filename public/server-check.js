// Keep this diagnostic independent of framework startup and session cookies.
if (!customElements.get("ah-server-check")) {
  customElements.define("ah-server-check", class extends HTMLElement {
    connectedCallback() {
      // An async script can upgrade the element before its children are parsed.
      if (document.readyState === "loading") {
        document.addEventListener("readystatechange", this.start, { once: true });
      } else {
        this.start();
      }
    }

    start = () => {
      this.form = this.querySelector("form");
      this.button = this.querySelector("button");
      this.output = this.querySelector('[role="status"]');
      this.form.addEventListener("submit", this.check);
      this.check();
    };

    disconnectedCallback() {
      document.removeEventListener("readystatechange", this.start);
      this.form?.removeEventListener("submit", this.check);
      this.request?.abort();
      this.request = null;
    }

    show(state, message) {
      this.output.dataset.state = state;
      this.output.textContent = message;
      this.button.disabled = state === "waiting";
    }

    check = async (event) => {
      event?.preventDefault();
      if (this.request) return;
      const request = new AbortController();
      this.request = request;
      this.show("waiting", "Checking server…");
      const timer = setTimeout(() => {
        if (this.request !== request) return;
        this.request = null;
        request.abort();
        this.show("failed", "Check timed out. Check your connection and try again.");
      }, 8000);

      try {
        const response = await fetch(this.form.action, {
          mode: "same-origin", credentials: "omit", redirect: "error",
          cache: "no-store", signal: request.signal
        });
        if (!response.ok) throw new Error("Health request failed");
        const data = await response.json();
        if (data.status !== "ok" || typeof data.checkedAt !== "string" ||
            !Number.isFinite(Date.parse(data.checkedAt))) throw new Error("Invalid health response");
        const time = new Date(data.checkedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" });
        if (this.request === request) this.show("online", "Server online · " + time + " IST");
      } catch {
        if (this.request === request) this.show("failed", "Check failed. Make sure the server is running and try again.");
      } finally {
        clearTimeout(timer);
        if (this.request === request) this.request = null;
      }
    };
  });
}
