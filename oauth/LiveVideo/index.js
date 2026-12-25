(() => {
  "use strict";

  const COMPANY = "LiveVideo";

  const app = document.getElementById("app");
  const params = new URLSearchParams(location.search);
  const state = params.get("state");

  const isPopup = Boolean(window.opener && state);

  let receiverOrigin = null;

  const escape = StopperAccounts.escape;

  window.addEventListener("message", (event) => {
    if (event.source !== window.opener) return;

    const data = event.data;

    if (!data || data.type !== "Stopper_connect") return;
    if (data.state !== state) return;
    if (data.company !== COMPANY) return;
    if (!/^https?:\/\//.test(event.origin)) return;

    if (receiverOrigin && receiverOrigin !== event.origin) {
      return;
    }

    receiverOrigin = event.origin;

    render();
  });

  function send(payload) {
    if (!isPopup) {
      showResult(payload);
      return;
    }

    if (!receiverOrigin || window.opener.closed) {
      app.innerHTML = `
                <h1>Connection unavailable</h1>
                <p>Reopen Stopper from LiveVideo.</p>
            `;

      return;
    }

    window.opener.postMessage(
      {
        type: "Stopper_response",
        company: COMPANY,
        state,
        ...payload,
      },
      receiverOrigin,
    );

    window.close();
  }

  function showResult(payload) {
    app.innerHTML = `
            <h1>
                ${
                  payload.success
                    ? "Authorization complete"
                    : "Authorization cancelled"
                }
            </h1>

            <p>Returned variables</p>

            <pre id="output"></pre>

            <div class="actions">
                <button id="back">Back</button>
            </div>
        `;

    document.getElementById("output").textContent = JSON.stringify(
      payload.variables || payload,
      null,
      4,
    );

    document.getElementById("back").onclick = render;
  }

  function cancel() {
    send({
      success: false,
      error: "access_denied",
    });
  }

  function render() {
    if (isPopup && !receiverOrigin) {
      app.innerHTML = `
                <h1>Connecting to LiveVideo</h1>
                <p>Waiting for the application connection.</p>
            `;

      return;
    }

    const user = StopperAccounts.getUser();

    if (!user) {
      StopperAccounts.login(render, COMPANY);
      return;
    }

    app.innerHTML = `
            <h1>Continue to LiveVideo</h1>

            <div class="partner">
                <div class="partner-icon">L</div>

                <div>
                    <strong>LiveVideo</strong>
                    <p>Stopper integration</p>
                </div>
            </div>

            ${StopperAccounts.accountView(user)}

            <a href="#" id="switch">
                Use another account
            </a>

            <p>LiveVideo is requesting access to:</p>

            <div class="permission">
                <strong>Basic profile</strong>
                <p>Your name and account ID.</p>
            </div>

            <div class="permission">
                <strong>Username</strong>
                <p>Your Stopper username.</p>
            </div>

            <div class="permission">
                <strong>Email address</strong>
                <p>Your registered email address.</p>
            </div>

            ${
              receiverOrigin
                ? `
                <div class="notice">
                    Receiving website:
                    ${escape(receiverOrigin)}.
                    Its identity has not been verified by Stopper.
                    Only continue if you trust this website.
                </div>
            `
                : ""
            }

            <div class="actions">
                <button class="secondary" id="cancel">
                    Cancel
                </button>

                <button id="allow">
                    Allow access
                </button>
            </div>
        `;

    document.getElementById("switch").onclick = (event) => {
      event.preventDefault();

      StopperAccounts.logout();
      StopperAccounts.login(render, COMPANY);
    };

    document.getElementById("cancel").onclick = cancel;

    document.getElementById("allow").onclick = () => {
      const currentUser = StopperAccounts.getUser();

      if (!currentUser || currentUser.id !== user.id) {
        render();
        return;
      }

      const variables = {
        id: currentUser.id,
        name: currentUser.name,
        username: currentUser.username,
        email: currentUser.email,
        provider: "Stopper",
      };

      send({
        success: true,
        variables,
      });
    };
  }

  render();
})();