
/*
 * CORTIS CITY RUN
 * HOME — ACCOUNT NAVIGATION
 *
 * Features:
 * - Supabase authentication
 * - User profile avatar
 * - Dynamic username
 * - Account dropdown
 * - My Runner Profile
 * - Account Settings
 * - Logout
 * - Play Now authentication guard
 * - Guest / incomplete profile handling
 */

(() => {
    "use strict";
  
    // ==========================================
    // 1. CONFIGURATION
    // ==========================================
  
    const sb = window.CORTIS_AUTH;
  
    const $ = (id) => document.getElementById(id);
  
    // ==========================================
    // 2. DOM ELEMENTS
    // ==========================================
  
    const ui = {
      accountButton: $("accountButton"),
      accountLabel: $("account-label"),
      accountMenu: $("accountMenu"),
      accountChevron: $("accountChevron"),
      accountWrapper: $("accountWrapper"),
  
      avatar: $("navAvatarImage"),
      avatarInitial: $("navAvatarInitial"),
  
      menuUsername: $("menuUsername"),
      menuEmail: $("menuEmail"),
  
      logout: $("navLogout"),
  
      playLinks: document.querySelectorAll(
        "[data-play-link]"
      ),
  
      guestNote: document.querySelector(
        ".guest-note"
      ),
  
      dialog: $("ui-dialog"),
      dialogTitle: $("dialog-title"),
      dialogContent: $("dialog-content"),
  
      closeDialog: document.querySelector(
        ".close-dialog"
      )
    };
  
    // ==========================================
    // 3. STATE
    // ==========================================
  
    let loggedIn = false;
    let accountTarget = "auth.html";
    let profileLoaded = false;
  
    // ==========================================
    // 4. INFORMATION DIALOG
    // ==========================================
  
    const panels = {
      account: {
        title: "YOUR ACCOUNT",
        html: `
          <p>
            Register and confirm your email
            before playing CORTIS CITY RUN.
          </p>
  
          <a
            class="modal-cta"
            href="auth.html"
          >
            REGISTER / LOG IN →
          </a>
        `
      }
    };
  
    document
      .querySelectorAll("[data-dialog]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          if (button === ui.guestNote && loggedIn) {
            window.location.href = "profile.html";
            return;
          }
  
          if (
            button === ui.guestNote &&
            accountTarget === "auth.html?mode=profile"
          ) {
            window.location.href = accountTarget;
            return;
          }
  
          const panel = panels[button.dataset.dialog];
  
          if (!panel || !ui.dialog) return;
  
          ui.dialogTitle.textContent =
            panel.title;
  
          ui.dialogContent.innerHTML =
            panel.html;
  
          ui.dialog.showModal();
        });
      });
  
    ui.closeDialog?.addEventListener(
      "click",
      () => {
        ui.dialog?.close();
      }
    );
  
    ui.dialog?.addEventListener(
      "click",
      (event) => {
        if (event.target === ui.dialog) {
          ui.dialog.close();
        }
      }
    );
  
    // ==========================================
    // 5. DROPDOWN
    // ==========================================
  
    function closeMenu() {
      ui.accountMenu.hidden = true;
  
      ui.accountButton.setAttribute(
        "aria-expanded",
        "false"
      );
    }
  
    function toggleMenu() {
      if (!loggedIn) {
        window.location.href = accountTarget;
        return;
      }
  
      const shouldOpen =
        ui.accountMenu.hidden;
  
      ui.accountMenu.hidden =
        !shouldOpen;
  
      ui.accountButton.setAttribute(
        "aria-expanded",
        String(shouldOpen)
      );
    }
  
    ui.accountButton.addEventListener(
      "click",
      toggleMenu
    );
  
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (
          !ui.accountWrapper.contains(
            event.target
          )
        ) {
          closeMenu();
        }
      }
    );
  
    document.addEventListener(
      "keydown",
      (event) => {
        if (
          event.key === "Escape" &&
          !ui.accountMenu.hidden
        ) {
          closeMenu();
          ui.accountButton.focus();
        }
      }
    );
  
    // ==========================================
    // 6. AVATAR FALLBACK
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
  
    // ==========================================
    // 7. LOAD PROFILE AVATAR
    // ==========================================
  
    async function loadAvatar(
      userId,
      username
    ) {
      showInitial(username);
  
      try {
        const {
          data,
          error
        } = await sb
          .from("profiles")
          .select("avatar_path")
          .eq("id", userId)
          .maybeSingle();
  
        if (error) {
          throw error;
        }
  
        if (!data?.avatar_path) {
          return;
        }
  
        const {
          data: imageData
        } = sb.storage
          .from("avatars")
          .getPublicUrl(
            data.avatar_path
          );
  
        if (!imageData?.publicUrl) {
          return;
        }
  
        ui.avatar.onload = () => {
          ui.avatar.hidden = false;
  
          ui.avatarInitial.hidden = true;
        };
  
        ui.avatar.onerror = () => {
          showInitial(username);
        };
  
        ui.avatar.src =
          imageData.publicUrl;
  
      } catch (error) {
        console.warn(
          "[HOME] Could not load avatar:",
          error
        );
      }
    }
  
    // ==========================================
    // 8. GUEST STATE
    // ==========================================
  
    function showGuest() {
      loggedIn = false;
      profileLoaded = false;
  
      accountTarget = "auth.html";
  
      closeMenu();
  
      ui.accountLabel.textContent =
        "Join the Run";
  
      ui.accountChevron.hidden = true;
  
      ui.menuUsername.textContent = "";
      ui.menuEmail.textContent = "";
  
      showInitial("?");
  
      ui.guestNote.hidden = false;
  
      ui.guestNote.textContent =
        "Register to start your run ↗";
  
      ui.playLinks.forEach((link) => {
        link.href = "auth.html";
      });
    }
  
    // ==========================================
    // 9. INCOMPLETE PROFILE STATE
    // ==========================================
  
    function showIncompleteProfile() {
      loggedIn = false;
      profileLoaded = false;
  
      accountTarget =
        "auth.html?mode=profile";
  
      closeMenu();
  
      ui.accountLabel.textContent =
        "Complete Profile";
  
      ui.accountChevron.hidden = true;
  
      ui.guestNote.hidden = false;
  
      ui.guestNote.textContent =
        "Complete your username before playing";
  
      showInitial("?");
  
      ui.playLinks.forEach((link) => {
        link.href =
          "auth.html?mode=profile";
      });
    }
  
    // ==========================================
    // 10. SIGNED-IN STATE
    // ==========================================
  
    function showSignedIn(
      user,
      profile
    ) {
      loggedIn = true;
      profileLoaded = true;
  
      const username =
        profile.username || "Runner";
  
      ui.accountLabel.textContent =
        "@" + username;
  
      ui.accountChevron.hidden = false;
  
      ui.menuUsername.textContent =
        "@" + username;
  
      ui.menuEmail.textContent =
        user.email || "";
  
      ui.guestNote.hidden = false;
  
      ui.guestNote.textContent =
        "Signed in as @" + username;
  
      ui.playLinks.forEach((link) => {
        link.href = "character.html";
      });
  
      void loadAvatar(
        user.id,
        username
      );
    }
  
    // ==========================================
    // 11. LOGOUT
    // ==========================================
  
    ui.logout.addEventListener(
      "click",
      async () => {
        if (!sb || !loggedIn) {
          return;
        }
  
        ui.logout.disabled = true;
  
        const originalText =
          ui.logout.innerHTML;
  
        ui.logout.textContent =
          "Signing out...";
  
        try {
          const {
            error
          } = await sb.auth.signOut();
  
          if (error) {
            throw error;
          }
  
          window.location.replace(
            "index.html"
          );
  
        } catch (error) {
          console.error(
            "[HOME] Logout failed:",
            error
          );
  
          ui.logout.disabled = false;
  
          ui.logout.innerHTML =
            originalText;
  
          alert(
            "Could not sign out. Please try again."
          );
        }
      }
    );
  
    // ==========================================
    // 12. INITIALIZE ACCOUNT
    // ==========================================
  
    async function initialize() {
      showGuest();
  
      if (!sb) {
        console.warn(
          "[HOME] Supabase client unavailable."
        );
  
        ui.accountLabel.textContent =
          "Set Up Supabase";
  
        return;
      }
  
      try {
        const {
          data: {
            user
          },
          error
        } = await sb.auth.getUser();
  
        if (
          error ||
          !user ||
          !user.email_confirmed_at
        ) {
          return;
        }
  
        if (
          typeof window.CORTIS_PROFILE !==
          "function"
        ) {
          throw new Error(
            "CORTIS_PROFILE helper unavailable."
          );
        }
  
        const {
          data: profile,
          error: profileError
        } = await window.CORTIS_PROFILE(
          user
        );
  
        if (profileError) {
          throw profileError;
        }
  
        if (
          !profile ||
          !profile.username
        ) {
          showIncompleteProfile();
          return;
        }
  
        showSignedIn(
          user,
          profile
        );
  
        console.log(
          "[CORTIS HOME] Account loaded"
        );
  
      } catch (error) {
        console.warn(
          "[HOME] Could not check session:",
          error
        );
      }
    }
  
    // ==========================================
    // 13. START
    // ==========================================
  
    void initialize();
  
  })();
  