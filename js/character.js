/*
 * CORTIS CITY RUN
 * CHARACTER SELECTION
 */

(async () => {
    "use strict";
  
    // ==========================================
    // 1. CONFIGURATION
    // ==========================================
  
    const sb = window.CORTIS_AUTH;
  
    const $ = (id) => document.getElementById(id);
  
    const MEMBERS = [
      "james",
      "martin",
      "juhoon",
      "seonghyeon",
      "keonho"
    ];
  
    const ASSET_PATH = "assets/characters/";
  
    // ==========================================
    // 2. DOM ELEMENTS
    // ==========================================
  
    const elements = {
      message: $("message"),
      container: $("members"),
      selectedName: $("selectedName"),
      selectedImage: $("selectedImage"),
      counter: $("counter"),
      start: $("start")
    };
  
    document.body.classList.add("is-loading");
    elements.start.disabled = true;
  
    // ==========================================
    // 3. SELECTED CHARACTER
    // ==========================================
  
    const savedRunner = localStorage.getItem(
      "cortis_runner"
    );
  
    let chosen = MEMBERS.includes(savedRunner)
      ? savedRunner
      : "james";
  
    const imageCache = new Map();
  
    // ==========================================
    // 4. HELPER FUNCTIONS
    // ==========================================
  
    function capitalize(value) {
      return (
        value.charAt(0).toUpperCase() +
        value.slice(1)
      );
    }
  
    function notice(message) {
      if (!elements.message) return;
  
      elements.message.hidden = false;
      elements.message.textContent = message;
    }
  
    function getIdleImage(member) {
      return `${ASSET_PATH}${member}/${member}_idle.png`;
    }
  
    function getSelectImage(member) {
      return `${ASSET_PATH}${member}/${member}_select.webp`;
    }
  
    // ==========================================
    // 5. IMAGE PRELOADING
    // ==========================================
  
    function preloadImage(src) {
      return new Promise((resolve) => {
        const image = new Image();
  
        image.onload = async () => {
          try {
            await image.decode();
          } catch {
            // Image has already loaded.
          }
  
          resolve(src);
        };
  
        image.onerror = () => {
          console.warn("Unable to load image:", src);
          resolve(null);
        };
  
        image.src = src;
      });
    }
  
    async function preloadCharacter(member) {
      const [portrait, thumbnail] = await Promise.all([
        preloadImage(getSelectImage(member)),
        preloadImage(getIdleImage(member))
      ]);
  
      imageCache.set(member, {
        portrait: portrait || thumbnail,
        thumbnail: thumbnail || portrait
      });
    }
  
    async function preloadAllCharacters() {
      await Promise.all(
        MEMBERS.map(preloadCharacter)
      );
    }
  
    // ==========================================
    // 6. CHARACTER PREVIEW
    // ==========================================
  
    function updatePreview() {
      const name = capitalize(chosen);
      const assets = imageCache.get(chosen);
  
      elements.selectedName.textContent = name;
  
      elements.counter.textContent =
        String(
          MEMBERS.indexOf(chosen) + 1
        ).padStart(2, "0") +
        " / " +
        String(MEMBERS.length).padStart(2, "0");
  
      elements.selectedImage.alt =
        `${name} character illustration`;
  
      if (assets?.portrait) {
        elements.selectedImage.src = assets.portrait;
        elements.selectedImage.hidden = false;
      } else {
        elements.selectedImage.removeAttribute("src");
        elements.selectedImage.hidden = true;
      }
    }
  
    // ==========================================
    // 7. MEMBER LINEUP
    // ==========================================
  
    function renderMembers() {
      elements.container.innerHTML = "";
  
      MEMBERS.forEach((member, index) => {
        const assets = imageCache.get(member);
        const isSelected = chosen === member;
  
        const button = document.createElement("button");
  
        button.type = "button";
  
        button.className =
          "member" + (isSelected ? " active" : "");
  
        button.setAttribute(
          "aria-pressed",
          String(isSelected)
        );
  
        // Thumbnail
  
        const thumbnail = document.createElement("img");
  
        thumbnail.alt = "";
  
        if (assets?.thumbnail) {
          thumbnail.src = assets.thumbnail;
        }
  
        // Text wrapper
  
        const label = document.createElement("span");
  
        const name = document.createElement("strong");
  
        name.textContent = capitalize(member);
  
        const info = document.createElement("span");
  
        info.className = "meta";
  
        info.textContent =
          String(index + 1).padStart(2, "0") +
          (isSelected ? " · SELECTED" : "");
  
        label.append(name, info);
        button.append(thumbnail, label);
  
        // Character selection
  
        button.addEventListener("click", () => {
          chosen = member;
  
          updatePreview();
          renderMembers();
        });
  
        elements.container.appendChild(button);
      });
    }
  
    // ==========================================
    // 8. AUTHENTICATION CHECK
    // ==========================================
  
    if (!sb) {
      window.location.replace(
        "auth.html?mode=login"
      );
      return;
    }
  
    try {
      const {
        data: { user },
        error
      } = await sb.auth.getUser();
  
      if (
        error ||
        !user ||
        !user.email_confirmed_at
      ) {
        window.location.replace(
          "auth.html?mode=login&next=character.html"
        );
  
        return;
      }
  
      // ========================================
      // 9. PROFILE CHECK
      // ========================================
  
      if (
        typeof window.CORTIS_PROFILE !== "function"
      ) {
        throw new Error(
          "Player profile service is unavailable."
        );
      }
  
      const {
        data: profile,
        error: profileError
      } = await window.CORTIS_PROFILE(user);
  
      if (profileError) {
        throw new Error(
          "Cannot load your account: " +
          profileError.message
        );
      }
  
      if (!profile) {
        window.location.replace(
          "auth.html?mode=profile"
        );
        return;
      }
  
      // ========================================
      // 10. PRELOAD ALL CHARACTER ASSETS
      // ========================================
  
      await preloadAllCharacters();
  
      // ========================================
      // 11. INITIAL RENDER
      // ========================================
  
      updatePreview();
      renderMembers();
  
      if (imageCache.get(chosen)?.portrait) {
        try {
          await elements.selectedImage.decode();
        } catch {
          // Keep the loaded image.
        }
      }
  
      // Reveal the finished page.
  
      document.body.classList.remove("is-loading");
  
      elements.start.disabled = false;
  
      // ========================================
      // 12. SELECT & RUN
      // ========================================
  
      elements.start.addEventListener(
        "click",
        () => {
          localStorage.setItem(
            "cortis_runner",
            chosen
          );
  
          window.location.href = "game.html";
        }
      );
  
    } catch (error) {
      console.error(
        "Character selection error:",
        error
      );
  
      document.body.classList.remove("is-loading");
  
      notice(
        error.message ||
        "Unable to load character selection."
      );
  
      elements.start.disabled = true;
    }
  })();