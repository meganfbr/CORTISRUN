
/*
 * CORTIS CITY RUN
 * PROFILE MANAGEMENT
 *
 * Features:
 * - Verified Supabase account
 * - Edit Profile mode
 * - Username editing
 * - Avatar preview before saving
 * - Save username + avatar together
 * - Cancel unsaved changes
 * - Remove avatar
 * - Favorite runner
 * - Verified statistics
 * - Logout
 */

(async () => {
    "use strict";
  
    // ==========================================
    // 1. CONFIGURATION
    // ==========================================
  
    const sb = window.CORTIS_AUTH;
  
    const $ = (id) => document.getElementById(id);
  
    const AVATAR_BUCKET = "avatars";
    const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
  
    const MEMBERS = [
      "james",
      "martin",
      "juhoon",
      "seonghyeon",
      "keonho"
    ];
  
    const IMAGE_TYPES = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp"
    };
  
    // ==========================================
    // 2. DOM ELEMENTS
    // ==========================================
  
    const ui = {
      username: $("username"),
      email: $("email"),
  
      avatar: $("profileAvatar"),
      placeholder: $("avatarPlaceholder"),
      avatarInput: $("avatarInput"),
      changeAvatar: $("changeAvatar"),
      removeAvatar: $("removeAvatar"),
      avatarEditShortcut: $("avatarEditShortcut"),
      avatarActions: $("avatarActions"),
      avatarStatus: $("avatarStatus"),
  
      edit: $("edit"),
      editForm: $("editForm"),
      editActions: $("editActions"),
      viewActions: $("viewActions"),
      newUsername: $("newUsername"),
      saveProfile: $("saveProfile"),
      cancelProfile: $("cancelProfile"),
  
      favoriteImage: $("avatar"),
      favoriteName: $("favoriteName"),
      favorite: $("favorite"),
  
      best: $("best"),
      runs: $("runs"),
      coins: $("coins"),
  
      logout: $("logout"),
      message: $("message")
    };
  
    // ==========================================
    // 3. STATE
    // ==========================================
  
    let currentUser = null;
    let currentProfile = null;
  
    let editing = false;
    let saving = false;
  
    let pendingFile = null;
    let pendingRemoveAvatar = false;
    let previewUrl = null;
  
    // ==========================================
    // 4. HELPERS
    // ==========================================
  
    function capitalize(value) {
      if (!value) return "";
  
      return value.charAt(0).toUpperCase() +
        value.slice(1);
    }
  
    function formatNumber(value) {
      return Number(value || 0).toLocaleString(
        "en-US"
      );
    }
  
    function showMessage(text) {
      if (!ui.message) return;
  
      ui.message.textContent = text;
      ui.message.hidden = false;
    }
  
    function hideMessage() {
      if (!ui.message) return;
  
      ui.message.textContent = "";
      ui.message.hidden = true;
    }
  
    function setStatus(text) {
      ui.avatarStatus.textContent = text || "";
    }
  
    function releasePreview() {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
    }
  
    function setSaving(value) {
      saving = value;
  
      ui.saveProfile.disabled = value;
      ui.cancelProfile.disabled = value;
      ui.changeAvatar.disabled = value;
      ui.removeAvatar.disabled = value;
      ui.avatarEditShortcut.disabled = value;
      ui.newUsername.disabled = value;
  
      ui.saveProfile.textContent = value
        ? "SAVING..."
        : "✓ SAVE CHANGES";
    }
  
    function getPublicAvatarUrl(path) {
      if (!path) return null;
  
      const { data } = sb.storage
        .from(AVATAR_BUCKET)
        .getPublicUrl(path);
  
      return data?.publicUrl || null;
    }
  
    // ==========================================
    // 5. AVATAR DISPLAY
    // ==========================================
  
    function showDefaultAvatar() {
      ui.avatar.hidden = true;
      ui.avatar.removeAttribute("src");
  
      ui.placeholder.hidden = false;
  
      const username =
        currentProfile?.username || "?";
  
      ui.placeholder.textContent =
        username.charAt(0).toUpperCase();
    }
  
    function showAvatarImage(url) {
      if (!url) {
        showDefaultAvatar();
        return;
      }
  
      ui.avatar.onload = () => {
        ui.avatar.hidden = false;
        ui.placeholder.hidden = true;
      };
  
      ui.avatar.onerror = () => {
        showDefaultAvatar();
        setStatus("Unable to display this image.");
      };
  
      ui.avatar.src = url;
    }
  
    function renderSavedAvatar() {
      const path =
        currentProfile?.avatar_path || null;
  
      if (!path) {
        showDefaultAvatar();
        return;
      }
  
      showAvatarImage(
        getPublicAvatarUrl(path)
      );
    }
  
    function renderPendingAvatar() {
      if (pendingFile) {
        if (!previewUrl) {
          previewUrl = URL.createObjectURL(
            pendingFile
          );
        }
  
        showAvatarImage(previewUrl);
  
        ui.removeAvatar.hidden = false;
  
        setStatus(
          "Photo selected. Click Save Changes to save."
        );
  
        return;
      }
  
      if (pendingRemoveAvatar) {
        showDefaultAvatar();
        ui.removeAvatar.hidden = true;
  
        setStatus(
          "Photo will be removed when you save."
        );
  
        return;
      }
  
      renderSavedAvatar();
  
      ui.removeAvatar.hidden =
        !currentProfile?.avatar_path;
    }
  
    // ==========================================
    // 6. EDIT MODE
    // ==========================================
  
    function updateEditMode() {
      ui.editForm.hidden = !editing;
      ui.editActions.hidden = !editing;
      ui.avatarActions.hidden = !editing;
      ui.avatarEditShortcut.hidden = !editing;
      ui.viewActions.hidden = editing;
  
      if (editing) {
        renderPendingAvatar();
      } else {
        ui.removeAvatar.hidden = true;
      }
    }
  
    function startEdit() {
      if (saving) return;
  
      editing = true;
  
      pendingFile = null;
      pendingRemoveAvatar = false;
  
      releasePreview();
  
      ui.newUsername.value =
        currentProfile.username || "";
  
      hideMessage();
      setStatus("");
  
      updateEditMode();
  
      ui.newUsername.focus();
    }
  
    function cancelEdit() {
      if (saving) return;
  
      pendingFile = null;
      pendingRemoveAvatar = false;
  
      releasePreview();
  
      ui.avatarInput.value = "";
  
      editing = false;
  
      renderAccount();
      updateEditMode();
  
      setStatus("Changes discarded.");
    }
  
    // ==========================================
    // 7. ACCOUNT DISPLAY
    // ==========================================
  
    function renderAccount() {
      ui.username.textContent =
        "@" + (currentProfile.username || "");
  
      ui.email.textContent =
        currentUser.email || "";
  
      ui.newUsername.value =
        currentProfile.username || "";
  
      renderSavedAvatar();
    }
  
    // ==========================================
    // 8. FAVORITE RUNNER
    // ==========================================
  
    function renderFavorite() {
      let favorite =
        currentProfile.favorite_character ||
        localStorage.getItem("cortis_runner") ||
        "james";
  
      if (!MEMBERS.includes(favorite)) {
        favorite = "james";
      }
  
      const name = capitalize(favorite);
  
      ui.favorite.textContent = name;
      ui.favoriteName.textContent = name;
  
      ui.favoriteImage.src =
        `assets/characters/${favorite}/` +
        `${favorite}_idle.png`;
  
      ui.favoriteImage.alt =
        `${name} runner illustration`;
    }
  
    // ==========================================
    // 9. FILE SELECTION
    // ==========================================
  
    function openFilePicker() {
      if (!editing || saving) return;
  
      ui.avatarInput.click();
    }
  
    function onFileSelected(file) {
      if (!file || !editing || saving) return;
  
      const extension = IMAGE_TYPES[file.type];
  
      if (!extension) {
        setStatus(
          "Choose a JPG, PNG, or WebP image."
        );
        return;
      }
  
      if (file.size === 0) {
        setStatus("The selected image is empty.");
        return;
      }
  
      if (file.size > MAX_IMAGE_SIZE) {
        setStatus(
          "Image too large. Maximum size is 2 MB."
        );
        return;
      }
  
      releasePreview();
  
      pendingFile = file;
      pendingRemoveAvatar = false;
  
      previewUrl = URL.createObjectURL(file);
  
      renderPendingAvatar();
    }
  
    function markAvatarForRemoval() {
      if (!editing || saving) return;
  
      releasePreview();
  
      pendingFile = null;
      pendingRemoveAvatar = true;
  
      ui.avatarInput.value = "";
  
      renderPendingAvatar();
    }
  
    // ==========================================
    // 10. SAVE PROFILE
    // ==========================================
  
    async function saveProfile(event) {
      event.preventDefault();
  
      if (!editing || saving) return;
  
      const username =
        ui.newUsername.value.trim();
  
      if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
        showMessage(
          "Username must contain 3–20 letters, " +
          "numbers or underscores."
        );
        return;
      }
  
      const usernameChanged =
        username !== currentProfile.username;
  
      const avatarChanged =
        !!pendingFile || pendingRemoveAvatar;
  
      if (!usernameChanged && !avatarChanged) {
        editing = false;
        releasePreview();
        updateEditMode();
        setStatus("No changes to save.");
        return;
      }
  
      hideMessage();
      setSaving(true);
  
      const oldPath =
        currentProfile.avatar_path || null;
  
      let newPath = oldPath;
      let uploadedPath = null;
  
      try {
        // STEP 1: UPLOAD NEW PHOTO, IF SELECTED
        if (pendingFile) {
          const extension =
            IMAGE_TYPES[pendingFile.type];
  
          uploadedPath =
            `${currentUser.id}/` +
            `${crypto.randomUUID()}.${extension}`;
  
          setStatus("Uploading photo...");
  
          const { error: uploadError } =
            await sb.storage
              .from(AVATAR_BUCKET)
              .upload(uploadedPath, pendingFile, {
                contentType: pendingFile.type,
                cacheControl: "3600",
                upsert: false
              });
  
          if (uploadError) {
            throw uploadError;
          }
  
          newPath = uploadedPath;
        }
  
        // STEP 2: HANDLE REMOVE PHOTO
        if (pendingRemoveAvatar) {
          newPath = null;
        }
  
        // STEP 3: SAVE USERNAME AND AVATAR
        const updates = {};
  
        if (usernameChanged) {
          updates.username = username;
        }
  
        if (avatarChanged) {
          updates.avatar_path = newPath;
        }
  
        setStatus("Saving profile changes...");
  
        const { data, error: updateError } =
          await sb
            .from("profiles")
            .update(updates)
            .eq("id", currentUser.id)
            .select("username, avatar_path")
            .single();
  
        if (updateError) {
          throw updateError;
        }
  
        // STEP 4: REFRESH LOCAL PROFILE
        currentProfile.username = data.username;
        currentProfile.avatar_path = data.avatar_path;
  
        pendingFile = null;
        pendingRemoveAvatar = false;
  
        releasePreview();
  
        editing = false;
  
        renderAccount();
        updateEditMode();
  
        setStatus(
          "Profile changes saved successfully!"
        );
  
        showMessage(
          "Your profile has been updated successfully."
        );
  
        // STEP 5: REMOVE OLD AVATAR FILE
        if (
          avatarChanged &&
          oldPath &&
          oldPath !== newPath
        ) {
          const { error: cleanupError } =
            await sb.storage
              .from(AVATAR_BUCKET)
              .remove([oldPath]);
  
          if (cleanupError) {
            console.warn(
              "Old avatar cleanup failed:",
              cleanupError
            );
          }
        }
  
      } catch (error) {
        console.error(
          "Save profile failed:",
          error
        );
  
        // If upload succeeded but DB update failed,
        // remove the newly uploaded orphan file.
        if (uploadedPath) {
          const { error: cleanupError } =
            await sb.storage
              .from(AVATAR_BUCKET)
              .remove([uploadedPath]);
  
          if (cleanupError) {
            console.warn(
              "Avatar rollback cleanup failed:",
              cleanupError
            );
          }
        }
  
        const message =
          error.code === "23505"
            ? "Username is already taken."
            : (
              error.message ||
              "Could not save profile changes."
            );
  
        showMessage(message);
        setStatus("Changes were not saved.");
  
      } finally {
        setSaving(false);
      }
    }
  
    // ==========================================
    // 11. VERIFIED STATISTICS
    // ==========================================
  
    async function loadGameStatistics() {
        ui.best.textContent = "—";
        ui.runs.textContent = "—";
        ui.coins.textContent = "—";
    
        try {
        const pageSize = 500;
    
        let from = 0;
        let totalRuns = 0;
        let totalCoins = 0;
        let personalBest = 0;
    
        while (true) {
            const { data, error } = await sb
            .from("game_sessions")
            .select("score, coins_collected, status")
            .eq("user_id", currentUser.id)
            .in("status", ["pending", "verified"])
            .order("started_at", {
                ascending: false
            })
            .range(from, from + pageSize - 1);
    
            if (error) throw error;
    
            const rows = data || [];
    
            for (const session of rows) {
            totalRuns += 1;
    
            totalCoins += Number(
                session.coins_collected || 0
            );
    
            personalBest = Math.max(
                personalBest,
                Number(session.score || 0)
            );
            }
    
            if (rows.length < pageSize) break;
    
            from += pageSize;
        }
    
        ui.best.textContent = totalRuns
            ? formatNumber(personalBest)
            : "—";
    
        ui.runs.textContent =
            formatNumber(totalRuns);
    
        ui.coins.textContent =
            formatNumber(totalCoins);
    
        return true;
    
        } catch (error) {
        console.error(
            "Failed to load game statistics:",
            error
        );
    
        return false;
        }
    }
    
    // ==========================================
    // 12. AUTHENTICATION
    // ==========================================
  
    if (!sb) {
      location.replace("auth.html?mode=login");
      return;
    }
  
    if (
      typeof window.CORTIS_PROFILE !== "function"
    ) {
      showMessage(
        "Profile service is unavailable."
      );
      return;
    }
  
    try {
      const {
        data: { user },
        error: authError
      } = await sb.auth.getUser();
  
      if (
        authError ||
        !user ||
        !user.email_confirmed_at
      ) {
        location.replace("auth.html?mode=login");
        return;
      }
  
      currentUser = user;
  
      const {
        data: profile,
        error: profileError
      } = await window.CORTIS_PROFILE(user);
  
      if (profileError) throw profileError;
  
      if (!profile) {
        location.replace("auth.html?mode=profile");
        return;
      }
  
      currentProfile = profile;
  
      // Fetch avatar_path directly to ensure it is
      // available even if the profile helper omits it.
      const {
        data: avatarData,
        error: avatarError
      } = await sb
        .from("profiles")
        .select("avatar_path")
        .eq("id", currentUser.id)
        .single();
  
      if (avatarError) {
        console.warn(
          "Avatar path fetch failed:",
          avatarError
        );
      } else {
        currentProfile.avatar_path =
          avatarData.avatar_path;
      }
  
      // ========================================
      // 13. EVENT LISTENERS
      // ========================================
  
      ui.edit.addEventListener(
        "click",
        startEdit
      );
  
      ui.cancelProfile.addEventListener(
        "click",
        cancelEdit
      );
  
      // Works because Save Changes uses
      // form="editForm" in profile.html.
      ui.editForm.addEventListener(
        "submit",
        saveProfile
      );
  
      ui.changeAvatar.addEventListener(
        "click",
        openFilePicker
      );
  
      ui.avatarEditShortcut.addEventListener(
        "click",
        openFilePicker
      );
  
      ui.avatarInput.addEventListener(
        "change",
        (event) => {
          const file = event.target.files?.[0];
  
          if (file) {
            onFileSelected(file);
          }
  
          // Allows choosing the same file again.
          ui.avatarInput.value = "";
        }
      );
  
      ui.removeAvatar.addEventListener(
        "click",
        markAvatarForRemoval
      );
  
      ui.logout.addEventListener(
        "click",
        async () => {
          if (saving) return;
  
          ui.logout.disabled = true;
  
          const { error } =
            await sb.auth.signOut();
  
          if (error) {
            showMessage(error.message);
            ui.logout.disabled = false;
            return;
          }
  
          location.replace("index.html");
        }
      );
  
      
    // ========================================
    // 14. INITIAL RENDER
    // ========================================

    renderAccount();
    renderFavorite();
    updateEditMode();

    // Load personal gameplay statistics.
    const statsLoaded = await loadGameStatistics();

    if (!statsLoaded) {
      showMessage(
        "Unable to load game statistics. " +
        "Please check your database permissions."
      );
    }

  } catch (error) {
    console.error(
      "Profile initialization failed:",
      error
    );

    showMessage(
      error.message ||
      "Unable to load your profile."
    );
  }
})();
