
(() => {
  "use strict";

  const USERS_KEY = "stopper_accounts_v1";
  const SESSION_KEY = "stopper_session_v1";

  const app = () => document.getElementById("app");

  function escape(value) {
    return String(value).replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }

  function getUsers() {
    try {
      const users = JSON.parse(localStorage.getItem(USERS_KEY));
      return Array.isArray(users) ? users : [];
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function publicProfile(user) {
    return {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
    };
  }

  function getUser() {
    const id = localStorage.getItem(SESSION_KEY);
    const user = getUsers().find((account) => account.id === id);
    return user ? publicProfile(user) : null;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  async function hashPassword(password, salt) {
    const encoder = new TextEncoder();

    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );

    const result = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: encoder.encode(salt),
        iterations: 600000,
        hash: "SHA-256",
      },
      key,
      256,
    );

    return Array.from(new Uint8Array(result))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function showError(message) {
    const element = document.getElementById("error");
    if (element) element.textContent = message;
  }

  function accountView(user) {
    return `
      <div class="account">
        <div class="avatar">
          ${escape(user.name[0].toUpperCase())}
        </div>
        <div>
          <strong>${escape(user.name)}</strong>
          <span>${escape(user.email)}</span>
        </div>
      </div>
    `;
  }

  function home() {
    const user = getUser();

    if (!user) {
      app().innerHTML = `
        <h1>Welcome to Stopper</h1>
        <p>Your identity for applications powered by Stopper.</p>

        <div class="actions">
          <button id="login">Sign in</button>
          <button class="secondary" id="register">
            Create account
          </button>
        </div>
      `;

      document.getElementById("login").onclick = () => login(home);
      document.getElementById("register").onclick = () => register(home);
      return;
    }

    app().innerHTML = `
      <h1>Your account</h1>
      <p>Manage your Stopper identity.</p>

      ${accountView(user)}

      <div class="permission">
        <strong>Username</strong>
        <p>@${escape(user.username)}</p>
      </div>

      <div class="permission">
        <strong>Account ID</strong>
        <p style="overflow-wrap:anywhere">
          ${escape(user.id)}
        </p>
      </div>

      <div class="actions">
        <button class="secondary" id="logout">
          Sign out
        </button>
      </div>
    `;

    document.getElementById("logout").onclick = () => {
      logout();
      home();
    };
  }

  function login(onSuccess = home, company = "") {
    app().innerHTML = `
      <h1>Sign in</h1>

      <p>
        ${
          company
            ? `Continue to ${escape(company)} with Stopper.`
            : "Sign in to your Stopper account."
        }
      </p>

      <form id="login-form">
        <label>
          Email or username
          <input
            name="identifier"
            autocomplete="username"
            placeholder="Enter your email or username"
            required
          >
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            autocomplete="current-password"
            placeholder="Enter your password"
            required
          >
        </label>

        <div class="error" id="error"></div>
        <button type="submit">Sign in</button>
      </form>

      <div class="switch">
        New to Stopper?
        <a href="#" id="register">Create account</a>
      </div>
    `;

    document.getElementById("register").onclick = (event) => {
      event.preventDefault();
      register(onSuccess, company);
    };

    document.getElementById("login-form").onsubmit = async (event) => {
      event.preventDefault();

      const form = event.currentTarget;
      const data = new FormData(form);
      const button = form.querySelector("button");

      const identifier = data.get("identifier").trim().toLowerCase();
      const password = data.get("password");

      button.disabled = true;
      button.textContent = "Signing in...";

      try {
        const user = getUsers().find(
          (account) =>
            account.email === identifier ||
            account.username === identifier,
        );

        if (!user) {
          return showError("Incorrect username, email or password.");
        }

        const passwordHash = await hashPassword(password, user.salt);

        if (passwordHash !== user.passwordHash) {
          return showError("Incorrect username, email or password.");
        }

        localStorage.setItem(SESSION_KEY, user.id);
        onSuccess(publicProfile(user));
      } catch {
        showError("Unable to sign in.");
      } finally {
        button.disabled = false;
        button.textContent = "Sign in";
      }
    };
  }

  function register(onSuccess = home, company = "") {
    app().innerHTML = `
      <h1>Create your account</h1>
      <p>Get started with Stopper.</p>

      <form id="register-form">
        <label>
          Full name
          <input
            name="name"
            autocomplete="name"
            placeholder="Your name"
            maxlength="100"
            required
          >
        </label>

        <label>
          Username
          <input
            name="username"
            autocomplete="username"
            placeholder="Choose a username"
            minlength="3"
            maxlength="24"
            pattern="[a-zA-Z0-9_]+"
            required
          >
        </label>

        <label>
          Email address
          <input
            type="email"
            name="email"
            autocomplete="email"
            placeholder="you@example.com"
            required
          >
        </label>

        <label>
          Password
          <input
            type="password"
            name="password"
            autocomplete="new-password"
            placeholder="At least 8 characters"
            minlength="8"
            required
          >
        </label>

        <label>
          Confirm password
          <input
            type="password"
            name="confirm"
            autocomplete="new-password"
            placeholder="Repeat your password"
            required
          >
        </label>

        <div class="error" id="error"></div>
        <button type="submit">Create account</button>
      </form>

      <div class="switch">
        Already have an account?
        <a href="#" id="login">Sign in</a>
      </div>
    `;

    document.getElementById("login").onclick = (event) => {
      event.preventDefault();
      login(onSuccess, company);
    };

    document.getElementById("register-form").onsubmit = async (event) => {
      event.preventDefault();

      const form = event.currentTarget;
      const data = new FormData(form);
      const button = form.querySelector("button");

      const name = data.get("name").trim();
      const username = data.get("username").trim().toLowerCase();
      const email = data.get("email").trim().toLowerCase();
      const password = data.get("password");
      const confirm = data.get("confirm");

      if (!name) return showError("Enter your name.");

      if (!/^[a-z0-9_]{3,24}$/.test(username)) {
        return showError("Invalid username.");
      }

      if (password.length < 8) {
        return showError("Password must contain at least 8 characters.");
      }

      if (password !== confirm) {
        return showError("Passwords do not match.");
      }

      button.disabled = true;
      button.textContent = "Creating account...";

      try {
        const salt = crypto.randomUUID();
        const passwordHash = await hashPassword(password, salt);
        const users = getUsers();

        if (users.some((user) => user.username === username)) {
          return showError("Username is already taken.");
        }

        if (users.some((user) => user.email === email)) {
          return showError("Email is already registered.");
        }

        const user = {
          id: crypto.randomUUID(),
          name,
          username,
          email,
          salt,
          passwordHash,
          createdAt: new Date().toISOString(),
        };

        users.push(user);
        saveUsers(users);

        localStorage.setItem(SESSION_KEY, user.id);
        onSuccess(publicProfile(user));
      } catch {
        showError("Unable to create account.");
      } finally {
        button.disabled = false;
        button.textContent = "Create account";
      }
    };
  }

  window.StopperAccounts = Object.freeze({
    home,
    login,
    register,
    logout,
    getUser,
    escape,
    accountView,
  });
})();
