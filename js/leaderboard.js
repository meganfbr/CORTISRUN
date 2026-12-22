
/*
 * CORTIS CITY RUN
 * HALL OF FAME — BETA LEADERBOARD
 *
 * Features:
 * - Supabase RPC
 * - All Time ranking
 * - Weekly ranking
 * - Top 100
 * - Top 3 podium
 * - Username and character
 * - Beta / Unverified notice
 *
 * IMPORTANT:
 * This leaderboard displays unverified
 * browser-reported scores.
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
  
    const ui = {
      rows: $("rows"),
      podium: $("podium"),
      status: $("status"),
      all: $("all"),
      weekly: $("weekly")
    };
  
    let currentMode = "all";
    let requestVersion = 0;
  
    // ==========================================
    // 2. CHECK HTML
    // ==========================================
  
    const missing = Object.entries(ui)
      .filter(([, value]) => !value)
      .map(([key]) => key);
  
    if (missing.length) {
      console.error(
        "[CORTIS LEADERBOARD] Missing HTML IDs:",
        missing
      );
  
      return;
    }
  
    // ==========================================
    // 3. HELPERS
    // ==========================================
  
    function formatNumber(value) {
      return Number(value || 0)
        .toLocaleString("en-US");
    }
  
    function formatRank(value) {
      return "#" + String(value).padStart(2, "0");
    }
  
    function capitalize(value) {
      if (!value) return "";
  
      return (
        value.charAt(0).toUpperCase() +
        value.slice(1)
      );
    }
  
    function getMember(value) {
      return MEMBERS.includes(value)
        ? value
        : "james";
    }
  
    function getUsername(value) {
      return typeof value === "string" &&
        value.trim()
        ? value.trim()
        : "Private Runner";
    }
  
    function setStatus(message) {
      ui.status.textContent = message;
    }
  
    // ==========================================
    // 4. EMPTY STATE
    // ==========================================
  
    function renderEmpty(message) {
      ui.rows.replaceChildren();
      ui.podium.replaceChildren();
  
      const empty = document.createElement("div");
  
      empty.className = "leader-empty";
      empty.textContent = message;
  
      empty.style.cssText = `
        box-sizing: border-box;
        display: block;
        width: 100%;
        grid-column: 1 / -1;
        padding: 45px 24px;
        text-align: center;
        color: #666665;
        line-height: 1.7;
        font-size: 15px;
        overflow-wrap: break-word;
      `;
  
      ui.rows.appendChild(empty);
    }
  
    // ==========================================
    // 5. CREATE LEADERBOARD ROW
    // ==========================================
  
    function createRow(entry, index) {
      const row = document.createElement("div");
  
      row.className = "leader-row";
  
      const rank = document.createElement("strong");
  
      rank.textContent = formatRank(
        entry.rank ?? index + 1
      );
  
      const runner = document.createElement("span");
  
      runner.textContent =
        "@" + getUsername(entry.username);
  
      runner.style.minWidth = "0";
      runner.style.overflowWrap = "anywhere";
  
      const score = document.createElement("strong");
  
      score.textContent = formatNumber(
        entry.best_score
      );
  
      score.style.textAlign = "right";
  
      row.append(
        rank,
        runner,
        score
      );
  
      return row;
    }
  
    // ==========================================
    // 6. CREATE PODIUM CARD
    // ==========================================
  
    function createPodium(entry, index) {
      const member = getMember(
        entry.best_character
      );
  
      const name = getUsername(
        entry.username
      );
  
      const card = document.createElement("div");
  
      card.className =
        "card center" +
        (index === 0 ? " soft" : "");
  
      const rank = document.createElement("div");
  
      rank.className = "chip";
      rank.textContent = formatRank(index + 1);
  
      const image = document.createElement("img");
  
      image.src =
        `assets/characters/${member}/` +
        `${member}_idle.png`;
  
      image.alt =
        capitalize(member) + " runner";
  
      image.className = "avatar";
      image.loading = "lazy";
  
      image.style.objectFit = "contain";
  
      const username = document.createElement("h3");
  
      username.textContent = "@" + name;
  
      username.style.overflowWrap = "anywhere";
  
      const character = document.createElement("p");
  
      character.textContent =
        capitalize(member);
  
      character.className = "muted";
  
      character.style.margin = "4px 0";
  
      const score = document.createElement("div");
  
      score.className = "num";
      score.textContent = formatNumber(
        entry.best_score
      );
  
      card.append(
        rank,
        image,
        username,
        character,
        score
      );
  
      return card;
    }
  
    // ==========================================
    // 7. LOAD FROM SUPABASE RPC
    // ==========================================
  
    async function loadLeaderboard() {
      const version = ++requestVersion;
      const mode = currentMode;
  
      ui.all.disabled = true;
      ui.weekly.disabled = true;
  
      renderEmpty("Loading rankings...");
  
      if (!sb) {
        renderEmpty(
          "Supabase client is unavailable."
        );
  
        setStatus("Database connection is missing.");
  
        ui.all.disabled = false;
        ui.weekly.disabled = false;
  
        return;
      }
  
      setStatus(
        "Loading Beta · Unverified rankings..."
      );
  
      try {
        // Check login for authenticated-only RPC.
        const {
          data: { user },
          error: authError
        } = await sb.auth.getUser();
  
        if (authError) throw authError;
  
        if (!user) {
          throw new Error(
            "Please log in to view the Beta leaderboard."
          );
        }
  
        // Supabase database function.
        const { data, error } = await sb.rpc(
          "get_beta_leaderboard",
          {
            p_mode: mode
          }
        );
  
        if (error) throw error;
  
        // Ignore stale responses.
        if (
          version !== requestVersion ||
          mode !== currentMode
        ) {
          return;
        }
  
        const scores = Array.isArray(data)
          ? data
          : [];
  
        if (!scores.length) {
          renderEmpty(
            mode === "weekly"
              ? "No recorded scores this week yet."
              : "No recorded scores yet. " +
                "Play a round to join the Beta ranking!"
          );
  
          setStatus(
            "BETA · UNVERIFIED — Scores are " +
            "not yet validated by the server."
          );
  
          return;
        }
  
        // Clear existing cards.
        ui.rows.replaceChildren();
        ui.podium.replaceChildren();
  
        // Top 100 ranking.
        scores.forEach((entry, index) => {
          ui.rows.appendChild(
            createRow(entry, index)
          );
        });
  
        // Top 3 podium.
        scores.slice(0, 3).forEach(
          (entry, index) => {
            ui.podium.appendChild(
              createPodium(entry, index)
            );
          }
        );
  
        const period = mode === "weekly"
          ? "Weekly"
          : "All Time";
  
        setStatus(
          `BETA · UNVERIFIED — Showing ` +
          `${scores.length} ${period} runners. ` +
          "Scores are not yet validated."
        );
  
        console.log(
          "[CORTIS LEADERBOARD] Loaded:",
          {
            mode,
            count: scores.length,
            scores
          }
        );
  
      } catch (error) {
        if (
          version !== requestVersion ||
          mode !== currentMode
        ) {
          return;
        }
  
        console.error(
          "[CORTIS LEADERBOARD] Load failed:",
          error
        );
  
        renderEmpty(
          "Unable to load leaderboard."
        );
  
        setStatus(
          "Leaderboard error: " +
          (error.message || "Unknown error")
        );
  
      } finally {
        if (
          version === requestVersion
        ) {
          ui.all.disabled = false;
          ui.weekly.disabled = false;
        }
      }
    }
  
    // ==========================================
    // 8. CHANGE RANKING MODE
    // ==========================================
  
    function setMode(mode) {
      if (
        mode !== "all" &&
        mode !== "weekly"
      ) {
        return;
      }
  
      currentMode = mode;
  
      ui.all.classList.toggle(
        "primary",
        mode === "all"
      );
  
      ui.weekly.classList.toggle(
        "primary",
        mode === "weekly"
      );
  
      void loadLeaderboard();
    }
  
    // ==========================================
    // 9. BUTTON EVENTS
    // ==========================================
  
    ui.all.addEventListener(
      "click",
      () => setMode("all")
    );
  
    ui.weekly.addEventListener(
      "click",
      () => setMode("weekly")
    );
  
    // ==========================================
    // 10. INITIALIZE
    // ==========================================
  
    setMode("all");
  
  })();
  