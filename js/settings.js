
/*
 * CORTIS CITY RUN
 * ACCOUNT SETTINGS
 *
 * Features:
 * - Supabase authentication
 * - Runner profile and avatar
 * - Accordion settings
 * - Change email with custom redirect
 * - Change password
 * - Conditional email verification
 * - Show / hide password
 * - Logout
 */

(async () => {
  "use strict";

  const sb = window.CORTIS_AUTH;
  const $ = id => document.getElementById(id);

  const ui = {
    username: $("settingsUsername"),
    email: $("settingsEmail"),
    avatar: $("settingsAvatar"),
    avatarInitial: $("settingsAvatarInitial"),

    currentEmail: $("currentEmail"),
    newEmail: $("newEmail"),
    emailForm: $("emailForm"),
    saveEmail: $("saveEmail"),
    emailMessage: $("emailMessage"),

    passwordForm: $("passwordForm"),
    currentPassword: $("currentPassword"),
    newPassword: $("newPassword"),
    confirmPassword: $("confirmPassword"),
    savePassword: $("savePassword"),
    passwordMessage: $("passwordMessage"),

    verificationBox: $("verificationBox"),
    showVerification: $("showVerification"),
    sendReauth: $("sendReauth"),
    nonce: $("reauthNonce"),

    logout: $("settingsLogout"),
    logoutMessage: $("logoutMessage")
  };

  let user = null;

  // ==========================================
  // HELPERS
  // ==========================================

  function showMessage(element, message, type = "info") {
    if (!element) return;

    element.textContent = message;
    element.dataset.kind = type;
    element.hidden = false;
  }

  function clearMessage(element) {
    if (!element) return;

    element.hidden = true;
    element.textContent = "";
    delete element.dataset.kind;
  }

  function setLoading(button, loading, label, busyLabel) {
    if (!button) return;

    button.disabled = loading;
    button.textContent = loading ? busyLabel : label;
  }

  function errorMessage(error) {
    return error?.message ||
      "Something went wrong. Please try again.";
  }

  function requiresReauth(error) {
    const message = String(
      error?.message || ""
    ).toLowerCase();

    const code = String(
      error?.code || ""
    ).toLowerCase();

    return (
      message.includes("reauth") ||
      message.includes("nonce") ||
      message.includes("recent login") ||
      message.includes("recently logged") ||
      code.includes("reauth")
    );
  }

  // ==========================================
  // ACCORDION
  // ==========================================

  const toggles = [
    ...document.querySelectorAll(
      ".setting-toggle[data-section]"
    )
  ];

  function closeAllSections() {
    toggles.forEach(button => {
      const panel = $(button.dataset.section);

      button.setAttribute(
        "aria-expanded",
        "false"
      );

      if (panel) panel.hidden = true;
    });
  }

  function openSection(id) {
    closeAllSections();

    const button = toggles.find(
      item => item.dataset.section === id
    );

    const panel = $(id);

    if (!button || !panel) return;

    panel.hidden = false;

    button.setAttribute(
      "aria-expanded",
      "true"
    );
  }

  toggles.forEach(button => {
    button.addEventListener("click", () => {
      const id = button.dataset.section;

      const expanded =
        button.getAttribute("aria-expanded") ===
        "true";

      if (expanded) {
        closeAllSections();
      } else {
        openSection(id);
      }
    });
  });

  // ==========================================
  // SHOW / HIDE PASSWORD
  // ==========================================

  document
    .querySelectorAll("[data-password-toggle]")
    .forEach(button => {
      button.addEventListener("click", () => {
        const input = $(
          button.dataset.passwordToggle
        );

        if (!input) return;

        const show = input.type === "password";

        input.type = show ? "text" : "password";

        button.setAttribute(
          "aria-pressed",
          String(show)
        );

        button.setAttribute(
          "aria-label",
          show ? "Hide password" : "Show password"
        );

        button.title = show
          ? "Hide password"
          : "Show password";
      });
    });

  // ==========================================
  // PROFILE
  // ==========================================

  function showInitial(username) {
    ui.avatar.hidden = true;
    ui.avatar.removeAttribute("src");

    ui.avatarInitial.hidden = false;
    ui.avatarInitial.textContent =
      (username || "?")
        .charAt(0)
        .toUpperCase();
  }

  async function loadProfile() {
    const { data, error } = await sb
      .from("profiles")
      .select("username,avatar_path")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!data?.username) {
      location.replace("auth.html?mode=profile");
      return false;
    }

    const username = data.username;

    ui.username.textContent = "@" + username;
    showInitial(username);

    if (data.avatar_path) {
      const { data: imageData } = sb.storage
        .from("avatars")
        .getPublicUrl(data.avatar_path);

      if (imageData?.publicUrl) {
        ui.avatar.onload = () => {
          ui.avatar.hidden = false;
          ui.avatarInitial.hidden = true;
        };

        ui.avatar.onerror = () => {
          showInitial(username);
        };

        ui.avatar.src = imageData.publicUrl;
      }
    }

    return true;
  }

  // ==========================================
  // CHANGE EMAIL
  // ==========================================

  ui.emailForm.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      if (!user) return;

      clearMessage(ui.emailMessage);

      const newEmail = ui.newEmail.value
        .trim()
        .toLowerCase();

      if (!newEmail) {
        showMessage(
          ui.emailMessage,
          "Enter your new email address.",
          "error"
        );
        return;
      }

      if (
        newEmail ===
        (user.email || "").toLowerCase()
      ) {
        showMessage(
          ui.emailMessage,
          "This is already your current email.",
          "error"
        );
        return;
      }

      setLoading(
        ui.saveEmail,
        true,
        "REQUEST EMAIL CHANGE",
        "SENDING..."
      );

      try {
        // Redirect confirmation emails to our
        // dedicated result page.
        //
        // This URL must be added to:
        // Supabase > Authentication > URL Configuration
        // > Redirect URLs

        const redirectUrl = new URL(
          "email-change-result.html",
          window.location.href
        ).href;

        const { error } = await sb.auth.updateUser(
          {
            email: newEmail
          },
          {
            emailRedirectTo: redirectUrl
          }
        );

        if (error) throw error;

        ui.newEmail.value = "";

        showMessage(
          ui.emailMessage,
          "Request sent! Check the confirmation " +
          "emails. Depending on your Supabase " +
          "security settings, you may need to " +
          "confirm the change from both your " +
          "current and new email addresses. " +
          "Your email has not necessarily changed yet.",
          "success"
        );

      } catch (error) {
        showMessage(
          ui.emailMessage,
          errorMessage(error),
          "error"
        );

      } finally {
        setLoading(
          ui.saveEmail,
          false,
          "REQUEST EMAIL CHANGE",
          "SENDING..."
        );
      }
    }
  );

  // ==========================================
  // VERIFICATION CODE
  // ==========================================

  function showVerification() {
    ui.verificationBox.hidden = false;
    ui.showVerification.hidden = true;
  }

  ui.showVerification.addEventListener(
    "click",
    () => {
      showVerification();
      ui.nonce.focus();
    }
  );

  ui.sendReauth.addEventListener(
    "click",
    async () => {
      if (!user) return;

      clearMessage(ui.passwordMessage);

      setLoading(
        ui.sendReauth,
        true,
        "SEND VERIFICATION CODE",
        "SENDING..."
      );

      try {
        const { error } =
          await sb.auth.reauthenticate();

        if (error) throw error;

        showMessage(
          ui.passwordMessage,
          "Verification requested. Check the " +
          "inbox of your current account email, " +
          "enter the code, then update your password.",
          "success"
        );

      } catch (error) {
        showMessage(
          ui.passwordMessage,
          errorMessage(error),
          "error"
        );

      } finally {
        setLoading(
          ui.sendReauth,
          false,
          "SEND VERIFICATION CODE",
          "SENDING..."
        );
      }
    }
  );

  // ==========================================
  // CHANGE PASSWORD
  // ==========================================

  ui.passwordForm.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      if (!user) return;

      clearMessage(ui.passwordMessage);

      const oldPassword =
        ui.currentPassword.value;

      const newPassword =
        ui.newPassword.value;

      const confirmPassword =
        ui.confirmPassword.value;

      const nonce = ui.nonce.value.trim();

      if (!oldPassword) {
        showMessage(
          ui.passwordMessage,
          "Enter your current password.",
          "error"
        );
        return;
      }

      if (newPassword.length < 8) {
        showMessage(
          ui.passwordMessage,
          "Password must be at least 8 characters.",
          "error"
        );
        return;
      }

      if (newPassword !== confirmPassword) {
        showMessage(
          ui.passwordMessage,
          "The passwords do not match.",
          "error"
        );
        return;
      }

      if (newPassword === oldPassword) {
        showMessage(
          ui.passwordMessage,
          "Your new password must be different.",
          "error"
        );
        return;
      }

      if (!ui.verificationBox.hidden && !nonce) {
        showMessage(
          ui.passwordMessage,
          "Enter the verification code if " +
          "additional verification is required.",
          "error"
        );
        return;
      }

      setLoading(
        ui.savePassword,
        true,
        "UPDATE PASSWORD",
        "UPDATING..."
      );

      try {
        const attributes = {
          password: newPassword,
          current_password: oldPassword
        };

        if (nonce) {
          attributes.nonce = nonce;
        }

        const { error } =
          await sb.auth.updateUser(attributes);

        if (error) throw error;

        ui.passwordForm.reset();

        ui.verificationBox.hidden = true;
        ui.showVerification.hidden = false;

        // Restore hidden state after reset.
        [
          ui.currentPassword,
          ui.newPassword,
          ui.confirmPassword
        ].forEach(input => {
          input.type = "password";
        });

        document
          .querySelectorAll("[data-password-toggle]")
          .forEach(button => {
            button.setAttribute(
              "aria-pressed",
              "false"
            );
          });

        showMessage(
          ui.passwordMessage,
          "Password updated successfully! " +
          "Use your new password when signing in.",
          "success"
        );

      } catch (error) {
        if (requiresReauth(error)) {
          showVerification();

          showMessage(
            ui.passwordMessage,
            "Additional verification required. " +
            "Request a code from your email, " +
            "then enter it above.",
            "error"
          );
        } else {
          showMessage(
            ui.passwordMessage,
            errorMessage(error),
            "error"
          );
        }

      } finally {
        setLoading(
          ui.savePassword,
          false,
          "UPDATE PASSWORD",
          "UPDATING..."
        );
      }
    }
  );

  // ==========================================
  // LOGOUT
  // ==========================================

  ui.logout.addEventListener(
    "click",
    async () => {
      if (!user) return;

      clearMessage(ui.logoutMessage);

      setLoading(
        ui.logout,
        true,
        "LOGOUT",
        "SIGNING OUT..."
      );

      try {
        const { error } = await sb.auth.signOut();

        if (error) throw error;

        location.replace("index.html");

      } catch (error) {
        showMessage(
          ui.logoutMessage,
          errorMessage(error),
          "error"
        );

        setLoading(
          ui.logout,
          false,
          "LOGOUT",
          "SIGNING OUT..."
        );
      }
    }
  );

  // ==========================================
  // INITIALIZATION
  // ==========================================

  closeAllSections();

  if (!sb) {
    location.replace("auth.html?mode=login");
    return;
  }

  try {
    const {
      data: { user: currentUser },
      error
    } = await sb.auth.getUser();

    if (
      error ||
      !currentUser ||
      !currentUser.email_confirmed_at
    ) {
      location.replace("auth.html?mode=login");
      return;
    }

    user = currentUser;

    ui.email.textContent = user.email || "";
    ui.currentEmail.value = user.email || "";

    await loadProfile();

    console.log(
      "[CORTIS SETTINGS] Account loaded"
    );

  } catch (error) {
    console.error(
      "[CORTIS SETTINGS] Load error:",
      error
    );

    ui.username.textContent =
      "Unable to load profile";

    showMessage(
      ui.logoutMessage,
      "Could not load account: " +
      errorMessage(error),
      "error"
    );
  }
})();
