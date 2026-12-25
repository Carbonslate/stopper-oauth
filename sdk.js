(() => {
  "use strict";

  const BASE = new URL("./", document.currentScript.src);

  const HOST = BASE.origin;

  let active = false;

  function signIn(company) {
    return new Promise((resolve, reject) => {
      if (active) {
        return reject(new Error("An Stopper request is already active."));
      }

      if (
        typeof company !== "string" ||
        !company.trim() ||
        company === "." ||
        company === ".." ||
        /[\\/]/.test(company)
      ) {
        return reject(new Error("Invalid company name."));
      }

      const state = crypto.randomUUID();

      const url = new URL("oauth/" + encodeURIComponent(company) + "/", BASE);

      url.searchParams.set("state", state);

      const popup = window.open(
        url.href,
        "Stopper_" + state,
        "popup=yes,width=520,height=780",
      );

      if (!popup) {
        return reject(new Error("Stopper popup was blocked."));
      }

      active = true;

      let finished = false;
      let connectionTimer;
      let timeout;
      let closedTimeout;

      function cleanup() {
        active = false;

        window.removeEventListener("message", receive);

        clearInterval(connectionTimer);
        clearTimeout(timeout);
        clearTimeout(closedTimeout);
      }

      function finish(error, variables) {
        if (finished) return;

        finished = true;

        cleanup();

        try {
          if (!popup.closed) {
            popup.close();
          }
        } catch {}

        if (error) {
          reject(error);
        } else {
          resolve(variables);
        }
      }

      function receive(event) {
        if (event.origin !== HOST) return;
        if (event.source !== popup) return;

        const data = event.data;

        if (!data || typeof data !== "object") return;
        if (data.type !== "Stopper_response") return;
        if (data.company !== company) return;
        if (data.state !== state) return;

        if (data.success !== true) {
          return finish(new Error(data.error || "Authorization failed."));
        }

        const variables = data.variables;

        if (
          !variables ||
          typeof variables.id !== "string" ||
          typeof variables.name !== "string" ||
          typeof variables.username !== "string" ||
          typeof variables.email !== "string"
        ) {
          return finish(new Error("Invalid Stopper response."));
        }

        finish(null, variables);
      }

      window.addEventListener("message", receive);

      connectionTimer = setInterval(() => {
        if (popup.closed) {
          if (!closedTimeout) {
            closedTimeout = setTimeout(() => {
              finish(new Error("Stopper window closed."));
            }, 500);
          }

          return;
        }

        popup.postMessage(
          {
            type: "Stopper_connect",
            company,
            state,
          },
          HOST,
        );
      }, 500);

      timeout = setTimeout(() => {
        finish(new Error("Stopper authorization expired."));
      }, 600000);
    });
  }

  window.Stopper = Object.freeze({
    version: "1.0.0",
    signIn,
  });
})();