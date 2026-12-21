
/*
 * CORTIS CITY RUN
 * Authentication: Register, Login, Email Verification,
 * Forgot Password, Reset Password, Complete Profile.
 *
 * Dependencies:
 * - supabase-js
 * - js/supabase-config.js
 * - js/supabase-client.js
 */

(() => {
  "use strict";

  const sb = window.CORTIS_AUTH;
  const $ = (id) => document.getElementById(id);

  let mode = "register";
  let pendingEmail = "";
  let signedUser = null;

  let cooldownUntil = 0;
  let cooldownInterval = null;
  let recoveryConfirmed = false;

  // ==========================================
  // 1. HELPERS
  // ==========================================

  function notice(message, kind = "success") {
    const element = $("message");

    if (!element) return;

    element.textContent = message;
    element.className = kind;
    element.hidden = false;
  }

  function clearNotice() {
    const element = $("message");

    if (element) {
      element.textContent = "";
      element.hidden = true;
    }
  }

  function usernameOK(name) {
    return /^[A-Za-z0-9_]{3,20}$/.test(name);
  }

  function emailOK(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function authUrl() {
    return new URL("auth.html", location.href).href
      .split("?")[0]
      .split("#")[0];
  }

  function show(id, visible) {
    const element = $(id);

    if (element) {
      element.hidden = !visible;
    }
  }

  function setLoading(button, loading, label) {
    if (!button) return;

    button.disabled = loading;
    button.textContent = loading ? "PLEASE WAIT..." : label;
  }

  function clearPasswordErrors() {
    if ($("confirmPasswordError")) {
      $("confirmPasswordError").textContent = "";
    }

    if ($("resetPasswordError")) {
      $("resetPasswordError").textContent = "";
    }
  }

  // ==========================================
  // 2. REGISTER / LOGIN MODE
  // ==========================================

  function setMode(next) {
    mode = next === "login" ? "login" : "register";

    show("authForm", true);
    show("tabs", true);
    show("secondaryActions", true);

    show("profileSetup", false);
    show("resetSection", false);
    show("verifySection", false);
    show("forgotSection", false);

    show("usernameField", mode === "register");
    show("confirmPasswordField", mode === "register");

    show("forgotBtn", mode === "login");
    show("resendBtn", mode === "register");

    $("heading").textContent =
      mode === "register"
        ? "JOIN THE RUN"
        : "WELCOME BACK";

    $("registerTab").classList.toggle(
      "active",
      mode === "register"
    );

    $("loginTab").classList.toggle(
      "active",
      mode === "login"
    );

    $("registerTab").setAttribute(
      "aria-pressed",
      String(mode === "register")
    );

    $("loginTab").setAttribute(
      "aria-pressed",
      String(mode === "login")
    );

    $("password").autocomplete =
      mode === "register"
        ? "new-password"
        : "current-password";

    $("password").minLength =
      mode === "register" ? 8 : 0;

    $("submitBtn").textContent =
      mode === "register"
        ? "CREATE ACCOUNT →"
        : "LOG IN →";

    $("confirmPassword").required =
      mode === "register";

    $("username").required =
      mode === "register";

    // Never retain passwords when switching modes.
    $("password").value = "";
    $("confirmPassword").value = "";

    clearPasswordErrors();
    clearNotice();
  }

  $("registerTab").addEventListener("click", () => {
    setMode("register");
  });

  $("loginTab").addEventListener("click", () => {
    setMode("login");
  });

  // ==========================================
  // 3. EMAIL VERIFICATION
  // ==========================================

  function updateCooldown() {
    const remaining = Math.max(
      0,
      Math.ceil((cooldownUntil - Date.now()) / 1000)
    );

    const button = $("verifyResendBtn");

    if (!button) return;

    button.disabled = remaining > 0;

    button.textContent =
      remaining > 0
        ? `RESEND AVAILABLE IN ${remaining}s`
        : "RESEND VERIFICATION EMAIL";

    $("verifyCooldown").textContent =
      remaining > 0
        ? "Please wait before requesting another email."
        : "";

    if (remaining === 0 && cooldownInterval) {
      clearInterval(cooldownInterval);
      cooldownInterval = null;
    }
  }

  function startCooldown(seconds = 60) {
    cooldownUntil = Date.now() + seconds * 1000;

    if (cooldownInterval) {
      clearInterval(cooldownInterval);
    }

    updateCooldown();

    cooldownInterval = setInterval(
      updateCooldown,
      1000
    );
  }

  function showVerify(email) {
    pendingEmail = email;

    show("tabs", false);
    show("authForm", false);
    show("secondaryActions", false);

    show("profileSetup", false);
    show("resetSection", false);
    show("forgotSection", false);
    show("verifySection", true);

    $("heading").textContent = "ALMOST THERE!";
    $("verifyAddress").textContent = email;

    clearNotice();
    updateCooldown();
  }

  async function resendTo(email) {
    if (!sb) {
      notice("Supabase is not configured.", "error");
      return false;
    }

    if (!emailOK(email)) {
      notice("Please enter a valid email address.", "error");
      return false;
    }

    if (Date.now() < cooldownUntil) {
      notice(
        "Please wait before requesting another email.",
        "error"
      );
      return false;
    }

    const button = $("verifyResendBtn");

    if (button) button.disabled = true;

    try {
      const { error } = await sb.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: authUrl()
        }
      });

      if (error) throw error;

      startCooldown(60);

      notice(
        "If your account is awaiting confirmation, " +
        "a verification email has been requested."
      );

      return true;
    } catch (error) {
      notice(
        error.message || "Unable to resend email.",
        "error"
      );

      return false;
    } finally {
      updateCooldown();
    }
  }

  $("verifyResendBtn").addEventListener(
    "click",
    () => resendTo(pendingEmail)
  );

  $("verifyChangeEmail").addEventListener(
    "click",
    () => {
      const previousEmail = pendingEmail;

      setMode("register");
      $("email").value = previousEmail;

      notice(
        "Enter the correct email address. " +
        "If you already created an account, " +
        "you may need to use a different email."
      );
    }
  );

  $("verifyLoginBtn").addEventListener(
    "click",
    () => {
      const email = pendingEmail;

      setMode("login");
      $("email").value = email;
    }
  );

  $("resendBtn").addEventListener(
    "click",
    async () => {
      const email = $("email").value.trim();

      if (await resendTo(email)) {
        showVerify(email);
      }
    }
  );

  // ==========================================
  // 4. VERIFIED PROFILE ONBOARDING
  // ==========================================

  function viewProfile(user) {
    signedUser = user;

    show("tabs", false);
    show("authForm", false);
    show("secondaryActions", false);

    show("resetSection", false);
    show("verifySection", false);
    show("forgotSection", false);
    show("profileSetup", true);

    $("heading").textContent = "CHOOSE YOUR HANDLE";

    $("profileName").value =
      user?.user_metadata?.runner_username ||
      $("username").value ||
      "";

    notice(
      "Your email is verified! " +
      "Choose your runner username to continue."
    );
  }

  async function handleSignedIn(user) {
    signedUser = user;

    if (!user?.email_confirmed_at) {
      notice(
        "Please confirm your email before playing.",
        "error"
      );
      return;
    }

    if (typeof window.CORTIS_PROFILE !== "function") {
      notice(
        "Player profile service is unavailable.",
        "error"
      );
      return;
    }

    try {
      const { data, error } =
        await window.CORTIS_PROFILE(user);

      if (error) throw error;

      if (data) {
        location.replace("character.html");
        return;
      }

      viewProfile(user);
    } catch (error) {
      notice(
        "Could not load player profile: " +
        error.message,
        "error"
      );
    }
  }

  $("profileForm").addEventListener(
    "submit",
    async (event) => {
      event.preventDefault();

      const username = $("profileName").value.trim();

      if (!usernameOK(username)) {
        notice(
          "Username must contain 3–20 letters, " +
          "numbers, or underscores.",
          "error"
        );
        return;
      }

      if (!sb || !signedUser) {
        notice("Please log in again.", "error");
        return;
      }

      const button = $("profileForm").querySelector(
        'button[type="submit"]'
      );

      setLoading(button, true, "SAVE PROFILE & PLAY →");

      try {
        const { error } = await sb
          .from("profiles")
          .insert({
            id: signedUser.id,
            username
          });

        if (error) throw error;

        location.replace("character.html");
      } catch (error) {
        notice(
          error.code === "23505"
            ? "Username already taken. Choose another."
            : error.message || "Could not save profile.",
          "error"
        );
      } finally {
        setLoading(
          button,
          false,
          "SAVE PROFILE & PLAY →"
        );
      }
    }
  );

  // ==========================================
  // 5. REGISTER / LOGIN SUBMISSION
  // ==========================================

  $("authForm").addEventListener(
    "submit",
    async (event) => {
      event.preventDefault();
      clearPasswordErrors();

      if (!sb) {
        notice(
          "Supabase is not configured. " +
          "Check js/supabase-config.js.",
          "error"
        );
        return;
      }

      const email = $("email").value.trim();
      const password = $("password").value;
      const username = $("username").value.trim();

      if (!emailOK(email)) {
        notice(
          "Enter a valid email address, " +
          "not your username.",
          "error"
        );
        $("email").focus();
        return;
      }

      if (mode === "register") {
        if (!usernameOK(username)) {
          notice(
            "Username must be 3–20 letters, " +
            "numbers, or underscores.",
            "error"
          );
          return;
        }

        if (password.length < 8) {
          notice(
            "Password must be at least 8 characters.",
            "error"
          );
          return;
        }

        const confirmation =
          $("confirmPassword").value;

        if (password !== confirmation) {
          $("confirmPasswordError").textContent =
            "Passwords do not match.";

          notice(
            "Password and Confirm Password " +
            "must match.",
            "error"
          );

          $("confirmPassword").focus();
          return;
        }
      } else if (!password) {
        notice("Please enter your password.", "error");
        return;
      }

      const button = $("submitBtn");
      const buttonLabel =
        mode === "register"
          ? "CREATE ACCOUNT →"
          : "LOG IN →";

      setLoading(button, true, buttonLabel);

      try {
        if (mode === "register") {
          const { error } = await sb.auth.signUp({
            email,
            password,
            options: {
              data: {
                runner_username: username
              },
              emailRedirectTo: authUrl()
            }
          });

          if (error) throw error;

          showVerify(email);
          startCooldown(60);
        } else {
          const { data, error } =
            await sb.auth.signInWithPassword({
              email,
              password
            });

          if (error) throw error;

          await handleSignedIn(data.user);
        }
      } catch (error) {
        notice(
          error.message || "Authentication failed.",
          "error"
        );
      } finally {
        setLoading(button, false, buttonLabel);
      }
    }
  );

  // ==========================================
  // 6. FORGOT PASSWORD
  // ==========================================

  function showForgot() {
    show("tabs", false);
    show("authForm", false);
    show("secondaryActions", false);

    show("profileSetup", false);
    show("verifySection", false);
    show("resetSection", false);
    show("forgotSection", true);

    $("heading").textContent = "FORGOT PASSWORD?";

    clearNotice();

    show("forgotForm", true);
    show("forgotSent", false);

    const currentEmail = $("email").value.trim();

    $("forgotEmail").value =
      emailOK(currentEmail) ? currentEmail : "";

    $("forgotEmail").focus();
  }

  $("forgotBtn").addEventListener(
    "click",
    showForgot
  );

  $("forgotBack").addEventListener(
    "click",
    () => setMode("login")
  );

  $("forgotTryAgain").addEventListener(
    "click",
    () => {
      show("forgotSent", false);
      show("forgotForm", true);

      clearNotice();
      $("forgotEmail").focus();
    }
  );

  $("forgotForm").addEventListener(
    "submit",
    async (event) => {
      event.preventDefault();

      const email = $("forgotEmail").value.trim();

      if (!emailOK(email)) {
        notice(
          "Enter a valid email address.",
          "error"
        );
        return;
      }

      if (!sb) {
        notice(
          "Supabase is not configured.",
          "error"
        );
        return;
      }

      const button = $("forgotSubmit");

      setLoading(button, true, "SEND RESET LINK →");

      try {
        const { error } =
          await sb.auth.resetPasswordForEmail(
            email,
            {
              redirectTo:
                authUrl() + "?mode=reset"
            }
          );

        if (error) throw error;

        show("forgotForm", false);
        show("forgotSent", true);

        $("forgotSentAddress").textContent = email;

        clearNotice();
      } catch (error) {
        notice(
          error.message ||
          "Could not send password reset email.",
          "error"
        );
      } finally {
        setLoading(
          button,
          false,
          "SEND RESET LINK →"
        );
      }
    }
  );

  // ==========================================
  // 7. RESET PASSWORD
  // ==========================================

  function showRecovery() {
    recoveryConfirmed = true;

    show("tabs", false);
    show("authForm", false);
    show("secondaryActions", false);

    show("profileSetup", false);
    show("verifySection", false);
    show("forgotSection", false);
    show("resetSection", true);

    $("heading").textContent = "RESET PASSWORD";

    clearPasswordErrors();

    notice(
      "Enter a new password to secure your account."
    );
  }

  $("resetForm").addEventListener(
    "submit",
    async (event) => {
      event.preventDefault();

      clearPasswordErrors();

      const password = $("newPassword").value;
      const confirmation =
        $("confirmNewPassword").value;

      if (password.length < 8) {
        notice(
          "New password must be at least 8 characters.",
          "error"
        );
        return;
      }

      if (password !== confirmation) {
        $("resetPasswordError").textContent =
          "Passwords do not match.";

        notice(
          "New Password and Confirm New Password " +
          "must match.",
          "error"
        );
        return;
      }

      if (!sb || !recoveryConfirmed) {
        notice(
          "Your reset session is unavailable. " +
          "Please request a new reset link.",
          "error"
        );
        return;
      }

      const button = $("resetForm").querySelector(
        'button[type="submit"]'
      );

      setLoading(button, true, "UPDATE PASSWORD →");

      try {
        // Verify authentication with Supabase
        // before changing the password.
        const { data, error: userError } =
          await sb.auth.getUser();

        if (userError || !data.user) {
          throw new Error(
            "Reset link is invalid or expired. " +
            "Please request a new link."
          );
        }

        const { error } = await sb.auth.updateUser({
          password
        });

        if (error) throw error;

        await sb.auth.signOut();

        recoveryConfirmed = false;

        // Remove reset mode from browser URL.
        history.replaceState(
          null,
          "",
          authUrl() + "?mode=login"
        );

        setMode("login");

        notice(
          "Password updated successfully! " +
          "Please log in with your new password."
        );
      } catch (error) {
        notice(
          error.message ||
          "Could not update password.",
          "error"
        );
      } finally {
        setLoading(
          button,
          false,
          "UPDATE PASSWORD →"
        );
      }
    }
  );

  // ==========================================
  // 8. INITIALIZATION
  // ==========================================

  async function init() {
    const params = new URLSearchParams(
      location.search
    );

    const requestedMode = params.get("mode");

    setMode(
      requestedMode === "login"
        ? "login"
        : "register"
    );

    if (!sb) {
      notice(
        "Supabase is not configured. " +
        "Check js/supabase-config.js.",
        "error"
      );
      return;
    }

    // Listen for verified password recovery links.
    sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        recoveryConfirmed = true;
        showRecovery();
      }
    });

    try {
      // Process email confirmation and restore session.
      const { data, error } =
        await sb.auth.getSession();

      if (error) throw error;

      if (location.hash.includes("error=")) {
        notice(
          "Email link failed or expired. " +
          "Please request another link.",
          "error"
        );
        return;
      }

      if (requestedMode === "reset") {
        // A reset URL alone does not authorize a
        // password change. A valid session is required.
        if (!data.session?.user) {
          showForgot();

          notice(
            "Reset link is invalid, expired, or " +
            "has not established a session. " +
            "Please request a new link.",
            "error"
          );

          return;
        }

        showRecovery();
        return;
      }

      if (data.session?.user) {
        await handleSignedIn(data.session.user);
      }
    } catch (error) {
      notice(
        error.message ||
        "Authentication initialization failed.",
        "error"
      );
    }
  }

  init();

})();
