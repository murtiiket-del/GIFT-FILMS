
/* =====================================
   GIFT MESSENGER - ACCOUNT SYSTEM
   ===================================== */

(() => {
  "use strict";

  if (window.giftMessengerStarted) return;
  window.giftMessengerStarted = true;

  const SUPABASE_URL =
    "https://hsngybrkvxllaagxxjzx.supabase.co";

  const SUPABASE_KEY =
    "sb_publishable_7DukvmVN0qkees4WlvxaMg_RaBrT7Tg";

  function loadSupabase() {
    return new Promise((resolve, reject) => {
      if (window.supabase?.createClient) {
        resolve();
        return;
      }

      const script = document.createElement("script");
      script.src =
        "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

      script.onload = resolve;
      script.onerror = () =>
        reject(new Error("Supabase library hin feene."));

      document.head.appendChild(script);
    });
  }

  async function startMessenger() {
    const main = document.querySelector("main");

    if (!main) return;

    const section = document.createElement("section");
    section.className = "section";
    section.id = "messenger";

    section.innerHTML = `
      <div class="messenger-card">
        <h2>GIFT MESSENGER</h2>

        <p class="muted">
          Create your account or sign in.
        </p>

        <div id="messengerStatus" role="status"></div>

        <div id="messengerAuth">

          <div class="messenger-tabs">
            <button type="button" id="showLogin">
              Login
            </button>

            <button type="button" id="showSignup">
              Sign Up
            </button>
          </div>

          <form id="messengerLogin">
            <h3>Welcome Back</h3>

            <label>Email
              <input
                id="loginEmail"
                type="email"
                autocomplete="email"
                required
                placeholder="Email kee"
              >
            </label>

            <label>Password
              <input
                id="loginPassword"
                type="password"
                autocomplete="current-password"
                required
                placeholder="Password kee"
              >
            </label>

            <button class="gold-btn" type="submit">
              Login
            </button>
          </form>

          <form id="messengerSignup" hidden>
            <h3>Create Account</h3>

            <label>Your Name
              <input
                id="signupName"
                maxlength="40"
                required
                placeholder="Maqaa kee"
              >
            </label>

            <label>Username
              <input
                id="signupUsername"
                maxlength="24"
                required
                placeholder="username"
              >
            </label>

            <small>
              Username: qubee xixiqqaa, lakkoofsa
              fi underscore qofa.
            </small>

            <label>Email
              <input
                id="signupEmail"
                type="email"
                autocomplete="email"
                required
                placeholder="Email kee"
              >
            </label>

            <label>Password
              <input
                id="signupPassword"
                type="password"
                minlength="8"
                autocomplete="new-password"
                required
                placeholder="Password uumii"
              >
            </label>

            <button class="gold-btn" type="submit">
              Create Account
            </button>
          </form>
        </div>

        <div id="messengerProfile" hidden>
          <h3>Account kee</h3>
          <p id="messengerUser"></p>

          <button
            class="gold-btn"
            type="button"
            id="messengerLogout"
          >
            Logout
          </button>
        </div>
      </div>
    `;

    const chatSection = document.getElementById("chat");

    if (chatSection) {
      main.insertBefore(section, chatSection);
    } else {
      main.appendChild(section);
    }

    const nav = document.querySelector(".main-nav");

    if (nav && !nav.querySelector('[href="#messenger"]')) {
      const link = document.createElement("a");
      link.href = "#messenger";
      link.textContent = "Messenger";

      nav.appendChild(link);
    }

    const style = document.createElement("style");

    style.textContent = `
      .messenger-card {
        max-width: 520px;
        margin: 25px auto;
        padding: 22px;
        border: 1px solid #555;
        border-radius: 14px;
        background: #111;
      }

      .messenger-tabs {
        display: flex;
        gap: 10px;
        margin: 18px 0;
      }

      .messenger-tabs button {
        flex: 1;
        padding: 12px;
        cursor: pointer;
      }

      #messengerAuth label {
        display: block;
        margin: 14px 0;
      }

      #messengerAuth input {
        display: block;
        width: 100%;
        box-sizing: border-box;
        padding: 12px;
        margin-top: 7px;
      }

      #messengerAuth form button {
        width: 100%;
        margin-top: 15px;
      }

      #messengerStatus {
        margin: 12px 0;
        overflow-wrap: anywhere;
      }
    `;

    document.head.appendChild(style);

    const status = document.getElementById("messengerStatus");
    const authArea = document.getElementById("messengerAuth");
    const profileArea = document.getElementById("messengerProfile");
    const loginForm = document.getElementById("messengerLogin");
    const signupForm = document.getElementById("messengerSignup");

    function showStatus(message) {
      status.textContent = message;
    }

    function showLogin() {
      loginForm.hidden = false;
      signupForm.hidden = true;
      showStatus("");
    }

    function showSignup() {
      loginForm.hidden = true;
      signupForm.hidden = false;
      showStatus("");
    }

    document.getElementById("showLogin")
      .addEventListener("click", showLogin);

    document.getElementById("showSignup")
      .addEventListener("click", showSignup);

    try {
      await loadSupabase();

      const client = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
      );

      // SIGN UP
      signupForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name =
          document.getElementById("signupName").value.trim();

        const username =
          document.getElementById("signupUsername")
            .value.trim().toLowerCase();

        const email =
          document.getElementById("signupEmail").value.trim();

        const password =
          document.getElementById("signupPassword").value;

        if (!/^[a-z0-9_]{3,24}$/.test(username)) {
          showStatus(
            "Username qubee xixiqqaa, lakkoofsa fi _ qofa qabaachuu qaba."
          );
          return;
        }

        showStatus("Account uumamaa jira...");

        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin +
              window.location.pathname,
            data: {
              username,
              display_name: name
            }
          }
        });

        if (error) {
          showStatus("Dogoggora: " + error.message);
          return;
        }

        if (data.session) {
          showStatus("Account kee uumameera!");
        } else {
          showStatus(
            "Account kee uumameera. Email kee ilaali; mirkaneessi."
          );
        }
      });

      // LOGIN
      loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email =
          document.getElementById("loginEmail").value.trim();

        const password =
          document.getElementById("loginPassword").value;

        showStatus("Seenaa jira...");

        const { error } =
          await client.auth.signInWithPassword({
            email,
            password
          });

        if (error) {
          showStatus("Login hin milkoofne: " + error.message);
          return;
        }

        showStatus("Baga nagaan dhuftan!");
      });

      // LOGOUT
      document.getElementById("messengerLogout")
        .addEventListener("click", async () => {
          const { error } = await client.auth.signOut();

          if (error) {
            showStatus(error.message);
          }
        });

      // AUTH STATE
      client.auth.onAuthStateChange((event, session) => {
        if (session?.user) {
          authArea.hidden = true;
          profileArea.hidden = false;

          const user = session.user;

          document.getElementById("messengerUser")
            .textContent =
              (user.user_metadata?.display_name || "User") +
              "  |  " + user.email;

          showStatus("Account kee active dha.");
        } else {
          authArea.hidden = false;
          profileArea.hidden = true;
          showStatus("Login ykn Sign Up godhi.");
        }
      });

      const { data: sessionData } =
        await client.auth.getSession();

      if (sessionData.session) {
        const user = sessionData.session.user;

        authArea.hidden = true;
        profileArea.hidden = false;

        document.getElementById("messengerUser")
          .textContent =
            (user.user_metadata?.display_name || "User") +
            "  |  " + user.email;
      }

    } catch (error) {
      showStatus("Connection error: " + error.message);
      console.error(error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      startMessenger,
      { once: true }
    );
  } else {
    startMessenger();
  }

})();

