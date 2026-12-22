
/*
 * CORTIS CITY RUN
 * RUNNER.JS — GAMEPLAY + SUPABASE SESSION
 *
 * Browser scores are stored as PENDING.
 * Pending scores are for private game history,
 * NOT verified public leaderboard rankings.
 */

(() => {
  "use strict";

  // ==========================================
  // 1. CONFIG
  // ==========================================

  const W = 960;
  const H = 540;

  const GROUND = 467;
  const GRAVITY = 1750;
  const JUMP_POWER = -850;

  const BASE_SPEED = 240;
  const MAX_SPEED = 390;
  const SPEED_STEP = 25;
  const SPEED_INTERVAL = 30;

  const MEMBERS = [
    "james",
    "martin",
    "juhoon",
    "seonghyeon",
    "keonho"
  ];

  const $ = id => document.getElementById(id);

  if (!window.Phaser) {
    console.error("[CORTIS] Phaser not loaded");
    return;
  }

  const required = [
    "game",
    "game-shell",
    "screen",
    "modalTitle",
    "modalDesc",
    "startBtn",
    "jumpBtn",
    "slideBtn",
    "pauseBtn"
  ];

  const missing = required.filter(id => !$(id));

  if (missing.length) {
    console.error(
      "[CORTIS] Missing HTML IDs:",
      missing
    );
    return;
  }

  const stored = localStorage.getItem("cortis_runner");

  const selectedMember = MEMBERS.includes(stored)
    ? stored
    : "james";

  const ui = {
    screen: $("screen"),
    title: $("modalTitle"),
    desc: $("modalDesc"),
    start: $("startBtn"),
    restart: $("restartBtn"),
    pause: $("pauseBtn"),
    gate: $("gameGate"),
    roster: $("roster")
  };

  let currentScene = null;
  let menuMode = "none";

  // ==========================================
  // 2. GAME MENU
  // ==========================================

  function showMenu(gameOver = false) {
    const scene = currentScene;
    if (!scene) return;

    menuMode = gameOver ? "over" : "pause";

    ui.screen.style.display = "grid";

    if (ui.roster) {
      ui.roster.style.display = "none";
    }

    ui.title.textContent = gameOver
      ? "GAME OVER!"
      : "GAME PAUSED";

    if (gameOver) {
      ui.desc.textContent =
        `SCORE ${scene.getScore().toLocaleString("en-US")}` +
        ` · COINS ${scene.coins}` +
        " · Saving run...";
    } else {
      ui.desc.textContent =
        "Take a break! Press Resume to continue.";
    }

    ui.start.textContent = gameOver
      ? "↻ PLAY AGAIN"
      : "▶ RESUME";

    if (ui.restart) {
      ui.restart.hidden = gameOver;
    }

    ui.pause.textContent = gameOver
      ? "GAME OVER"
      : "▶ RESUME";
  }

  function setPaused(value) {
    const scene = currentScene;

    if (!scene || scene.stopped) return;
    if (scene.paused === value) return;

    scene.paused = value;

    if (value) {
      scene.player.anims.pause();
      scene.tweens.pauseAll();
      showMenu(false);
    } else {
      scene.player.anims.resume();
      scene.tweens.resumeAll();

      ui.screen.style.display = "none";
      ui.pause.textContent = "Ⅱ PAUSE";

      menuMode = "none";
    }
  }

  function restartGame() {
    const scene = currentScene;
    if (!scene) return;

    scene.tweens.resumeAll();

    ui.screen.style.display = "none";
    menuMode = "none";

    scene.scene.restart({
      member: scene.member
    });
  }

  ui.start.addEventListener("click", () => {
    if (menuMode === "over") {
      restartGame();
    } else {
      setPaused(false);
    }
  });

  ui.restart?.addEventListener(
    "click",
    restartGame
  );

  // ==========================================
  // 3. FULLSCREEN
  // ==========================================

  async function toggleFullscreen() {
    const shell = $("game-shell");

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await shell.requestFullscreen();
      }
    } catch (error) {
      console.warn("[CORTIS] Fullscreen:", error);
    }
  }

  document.addEventListener(
    "fullscreenchange",
    () => currentScene?.scale.refresh()
  );

  // ==========================================
  // 4. PHASER SCENE
  // ==========================================

  class Runner extends Phaser.Scene {
    constructor() {
      super("Runner");
    }

    init(data = {}) {
      this.member = MEMBERS.includes(data.member)
        ? data.member
        : selectedMember;
    }

    // ========================================
    // 5. PRELOAD
    // ========================================

    preload() {
      this.load.image(
        "bg-game",
        "assets/backgrounds/bg_game.webp"
      );

      this.load.image(
        "road-hazard",
        "assets/items/road_hazard.webp"
      );

      this.load.image(
        "coin",
        "assets/items/coin.png"
      );

      this.load.image(
        "acai",
        "assets/items/acai.png"
      );

      this.load.image(
        "bonus_bill",
        "assets/items/bonus_bill.png"
      );

      MEMBERS.forEach(member => {
        for (const action of [
          "run",
          "jump",
          "slide"
        ]) {
          this.load.spritesheet(
            `${member}-${action}`,
            `assets/characters/${member}/${member}_${action}.png`,
            {
              frameWidth: 256,
              frameHeight: 256
            }
          );
        }

        for (const action of [
          "idle",
          "hit"
        ]) {
          this.load.image(
            `${member}-${action}`,
            `assets/characters/${member}/${member}_${action}.png`
          );
        }
      });
    }

    // ========================================
    // 6. CREATE
    // ========================================

    create() {
      currentScene = this;

      this.stopped = false;
      this.paused = false;

      // Reset save flag for EVERY run.
      this.sessionSaveAttempted = false;
      this.sessionSaveState = "not-started";

      this.distance = 0;
      this.bonusScore = 0;
      this.coins = 0;
      this.energy = 100;

      this.playSeconds = 0;
      this.speed = BASE_SPEED;

      this.vy = 0;
      this.isAir = false;
      this.sliding = false;

      this.slideTimer = 0;
      this.hitTimer = 0;
      this.invuln = 0;
      this.spawnTimer = 0;

      this.bg = [];
      this.nextBgX = 0;

      this.pickups = [];
      this.obstacles = [];

      this.lastAction = "";

      const requiredTextures = [
        "bg-game",
        "road-hazard",
        "coin",
        "acai",
        "bonus_bill",
        `${this.member}-idle`,
        `${this.member}-run`,
        `${this.member}-jump`,
        `${this.member}-slide`,
        `${this.member}-hit`
      ];

      const missingTextures = requiredTextures.filter(
        key => !this.textures.exists(key)
      );

      if (missingTextures.length) {
        this.stopped = true;

        console.error(
          "[CORTIS] Missing assets:",
          missingTextures
        );

        this.add.text(
          35,
          70,
          "Missing game assets:\n" +
          missingTextures.join("\n"),
          {
            fontFamily: "Arial",
            fontSize: "20px",
            color: "#ffffff",
            backgroundColor: "#a32222",
            padding: {
              x: 15,
              y: 15
            }
          }
        );

        if (ui.gate) ui.gate.hidden = true;
        return;
      }

      this.appendBackgrounds();

      // Character animations.
      const animations = [
        ["run", 6, 10],
        ["jump", 3, 7],
        ["slide", 3, 10]
      ];

      animations.forEach(([action, frames, fps]) => {
        const animationKey =
          `${this.member}-${action}-anim`;

        if (!this.anims.exists(animationKey)) {
          this.anims.create({
            key: animationKey,
            frames: this.anims.generateFrameNumbers(
              `${this.member}-${action}`,
              {
                start: 0,
                end: frames - 1
              }
            ),
            frameRate: fps,
            repeat: action === "run" ? -1 : 0
          });
        }
      });

      this.player = this.add.sprite(
        172,
        GROUND,
        `${this.member}-idle`
      )
        .setOrigin(0.5, 1)
        .setDisplaySize(146, 146)
        .setDepth(8);

      this.playAction("run");

      this.buildHUD();
      this.spawn(1);
      this.renderHUD();

      // Tap game area to jump.
      this.input.on("pointerdown", pointer => {
        if (
          pointer.y > 80 &&
          pointer.y < H - 15
        ) {
          this.jump();
        }
      });

      ui.screen.style.display = "none";
      ui.pause.textContent = "Ⅱ PAUSE";
      menuMode = "none";

      if (ui.gate) {
        ui.gate.hidden = true;
      }

      console.log(
        "[CORTIS] Game started:",
        this.member
      );
    }

    // ========================================
    // 7. HUD
    // ========================================

    buildHUD() {
      const graphics = this.add.graphics()
        .setDepth(19);

      graphics.fillStyle(0x202124, 0.95);

      graphics.fillRoundedRect(
        12, 12, 168, 42, 10
      );
      graphics.fillRoundedRect(
        186, 12, 133, 42, 10
      );
      graphics.fillRoundedRect(
        325, 12, 247, 42, 10
      );
      graphics.fillRoundedRect(
        665, 12, 96, 42, 10
      );

      const style = {
        fontFamily: "Arial, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#ffffff"
      };

      this.scoreText = this.add.text(
        22, 25, "SCORE 000,000", style
      ).setDepth(20);

      this.add.image(205, 33, "coin")
        .setDisplaySize(24, 24)
        .setDepth(20);

      this.coinText = this.add.text(
        227, 25, "000", style
      ).setDepth(20);

      this.add.image(346, 33, "acai")
        .setDisplaySize(26, 26)
        .setDepth(20);

      this.add.text(
        365, 25, "ENERGY",
        { ...style, fontSize: "12px" }
      ).setDepth(20);

      this.energyCount = this.add.text(
        529, 25, "100%",
        { ...style, fontSize: "12px" }
      ).setDepth(20);

      this.energyGraphic = this.add.graphics()
        .setDepth(20);

      this.areaText = this.add.text(
        713, 25, "CITY",
        { ...style, fontSize: "14px" }
      )
        .setOrigin(0.5, 0)
        .setDepth(20);

      this.hudButton(
        769,
        12,
        "?",
        () => {
          setPaused(true);
          ui.desc.textContent =
            "SPACE / ↑ Jump · ↓ Slide · " +
            "P Pause · F Fullscreen · R Restart";
        }
      );

      this.hudButton(
        826,
        12,
        "⛶",
        toggleFullscreen
      );

      this.hudButton(
        883,
        12,
        "Ⅱ",
        () => setPaused(!this.paused)
      );
    }

    hudButton(x, y, label, callback) {
      const button = this.add.rectangle(
        x,
        y,
        45,
        42,
        0xfffdf8
      )
        .setOrigin(0, 0)
        .setStrokeStyle(2, 0x202124)
        .setDepth(21)
        .setInteractive({
          useHandCursor: true
        });

      this.add.text(
        x + 22.5,
        y + 21,
        label,
        {
          fontFamily: "Arial",
          fontSize: "22px",
          fontStyle: "bold",
          color: "#202124"
        }
      )
        .setOrigin(0.5)
        .setDepth(22);

      button.on(
        "pointerdown",
        (_pointer, _lx, _ly, event) => {
          event?.stopPropagation();
          callback();
        }
      );
    }

    renderHUD() {
      const score = String(this.getScore())
        .padStart(6, "0")
        .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

      this.scoreText.setText("SCORE " + score);

      this.coinText.setText(
        String(this.coins).padStart(3, "0")
      );

      this.energyCount.setText(
        `${Math.ceil(this.energy)}%`
      );

      this.energyGraphic.clear();

      this.energyGraphic.fillStyle(0x777777)
        .fillRoundedRect(426, 28, 94, 12, 6);

      const width =
        90 * Math.max(0, this.energy) / 100;

      const color = this.energy > 55
        ? 0xd66b3c
        : this.energy > 25
          ? 0xf1bf51
          : 0xee6262;

      if (width > 0) {
        this.energyGraphic.fillStyle(color)
          .fillRoundedRect(
            428, 30, width, 8, 4
          );
      }
    }

    // ========================================
    // 8. PLAYER ANIMATION
    // ========================================

    playAction(action) {
      if (this.stopped) return;
      if (this.lastAction === action) return;

      this.lastAction = action;

      if (
        action === "hit" ||
        action === "idle"
      ) {
        this.player.anims.stop();

        this.player.setTexture(
          `${this.member}-${action}`
        );
        return;
      }

      this.player.play(
        `${this.member}-${action}-anim`,
        true
      );
    }

    // ========================================
    // 9. BACKGROUND
    // ========================================

    appendBackgrounds() {
      while (this.nextBgX < W + 2) {
        const image = this.add.image(
          this.nextBgX,
          0,
          "bg-game"
        )
          .setOrigin(0, 0)
          .setDepth(0);

        image.setDisplaySize(
          image.width * H / image.height,
          H
        );

        this.bg.push(image);

        this.nextBgX += image.displayWidth;
      }
    }

    updateBackground(dx) {
      this.nextBgX -= dx;

      this.bg.forEach(image => {
        image.x -= dx;
      });

      this.bg = this.bg.filter(image => {
        if (image.x + image.displayWidth < -2) {
          image.destroy();
          return false;
        }

        return true;
      });

      this.appendBackgrounds();

      const active = this.bg.find(image => (
        image.x <= this.player.x &&
        image.x + image.displayWidth > this.player.x
      ));

      if (active) {
        const fraction =
          (this.player.x - active.x) /
          active.displayWidth;

        const zone = fraction < 0.32
          ? "CITY"
          : fraction < 0.65
            ? "DESERT"
            : "NIGHT";

        this.areaText.setText(zone);
      }
    }

    // ========================================
    // 10. MOVEMENT
    // ========================================

    jump() {
      if (
        this.stopped ||
        this.paused ||
        this.isAir ||
        this.sliding ||
        this.hitTimer > 0
      ) return;

      this.isAir = true;
      this.vy = JUMP_POWER;

      this.playAction("jump");
    }

    slide() {
      if (
        this.stopped ||
        this.paused ||
        this.isAir ||
        this.hitTimer > 0
      ) return;

      this.sliding = true;
      this.slideTimer = 0.78;

      this.playAction("slide");
    }

    // ========================================
    // 11. SPAWN
    // ========================================

    spawn(start = 0) {
      const roll = Math.random();

      const x = W + 80 + start * 120;

      if (roll < 0.45) {
        const obstacle = this.add.image(
          x,
          GROUND,
          "road-hazard"
        )
          .setOrigin(0.5, 1)
          .setDisplaySize(110, 110)
          .setDepth(5);

        this.obstacles.push(obstacle);
        return;
      }

      const type = roll < 0.70
        ? "coin"
        : roll < 0.90
          ? "acai"
          : "bonus_bill";

      const size = type === "bonus_bill"
        ? 83
        : type === "acai"
          ? 52
          : 42;

      const height = type === "acai"
        ? 116
        : type === "coin"
          ? 105
          : 148;

      const item = this.add.image(
        x,
        GROUND - height,
        type
      )
        .setDisplaySize(size, size)
        .setDepth(5);

      item.itemType = type;

      this.pickups.push(item);
    }

    // ========================================
    // 12. COLLISION / REWARDS
    // ========================================

    hitObstacle() {
      if (this.invuln > 0) return;

      this.invuln = 1.25;
      this.hitTimer = 0.48;

      this.energy = Math.max(
        0,
        this.energy - 30
      );

      this.playAction("hit");

      this.cameras.main.shake(
        110,
        0.006
      );

      if (this.energy <= 0) {
        this.finish();
      } else {
        this.renderHUD();
      }
    }

    
  collectPickup(item) {
    switch (item.itemType) {

      case "coin":
        // Regular coin reward.
        this.coins += 3;
        this.bonusScore += 10;
        break;

      case "bonus_bill":
        // Rare money item.
        this.coins += 10;
        this.bonusScore += 100;
        break;

      case "acai":
        // Restore energy.
        this.energy = Math.min(
          100,
          this.energy + 30
        );

        this.bonusScore += 20;
        break;
    }

    // Update the HUD immediately.
    this.renderHUD();

    item.destroy();
  }

    getScore() {
      return Math.floor(this.distance / 32) +
        this.bonusScore;
    }

    // ========================================
    // 13. SAVE GAME SESSION
    // ========================================

    async saveGameSession() {
      // Prevent duplicate saves per run.
      if (this.sessionSaveAttempted) return;

      this.sessionSaveAttempted = true;
      this.sessionSaveState = "saving";

      const score = this.getScore();
      const coins = this.coins;
      const character = this.member;

      console.log(
        "[CORTIS] Saving run:",
        { score, coins, character }
      );

      const updateResultText = message => {
        if (
          currentScene === this &&
          this.stopped &&
          menuMode === "over"
        ) {
          ui.desc.textContent =
            `SCORE ${score.toLocaleString("en-US")}` +
            ` · COINS ${coins} · ${message}`;
        }
      };

      try {
        const sb = window.CORTIS_AUTH;

        if (!sb) {
          throw new Error(
            "Supabase client is missing."
          );
        }

        const {
          data: { user },
          error: userError
        } = await sb.auth.getUser();

        if (userError) throw userError;

        if (!user) {
          throw new Error("You are not logged in.");
        }

        const endedAt = new Date();

        const startedAt = new Date(
          endedAt.getTime() -
          Math.floor(this.playSeconds * 1000)
        );

        const payload = {
          user_id: user.id,
          character_id: character,
          score: score,
          coins_collected: coins,
          status: "pending",
          started_at: startedAt.toISOString(),
          ended_at: endedAt.toISOString()
        };

        const { error } = await sb
          .from("game_sessions")
          .insert(payload);

        if (error) throw error;

        this.sessionSaveState = "saved";

        console.log(
          "[CORTIS] Game session saved:",
          payload
        );

        updateResultText(
          "RUN SAVED ✓"
        );

      } catch (error) {
        this.sessionSaveState = "failed";

        const reason = error?.message ||
          "Unknown database error";

        console.error(
          "[CORTIS] GAME SAVE FAILED:",
          error
        );

        updateResultText(
          "SAVE FAILED: " + reason
        );
      }
    }

    // ========================================
    // 14. GAME OVER
    // ========================================

    finish() {
      if (this.stopped) return;

      this.stopped = true;

      this.player.anims.stop();
      this.player.setTint(0xffbbbb);

      this.tweens.pauseAll();

      this.renderHUD();
      showMenu(true);

      // Save finished run as unverified history.
      void this.saveGameSession();
    }

    // ========================================
    // 15. UPDATE
    // ========================================

    update(time, delta) {
      if (this.stopped || this.paused) return;

      const dt = Math.min(delta / 1000, 0.048);

      this.playSeconds += dt;

      // Speed increases every 30 seconds.
      const tier = Math.floor(
        this.playSeconds / SPEED_INTERVAL
      );

      this.speed = Math.min(
        BASE_SPEED + tier * SPEED_STEP,
        MAX_SPEED
      );

      const dx = this.speed * dt;

      // Background scroll.
      this.updateBackground(dx);

      // Jump physics.
      if (this.isAir) {
        this.vy += GRAVITY * dt;
        this.player.y += this.vy * dt;

        if (this.player.y >= GROUND) {
          this.player.y = GROUND;
          this.vy = 0;
          this.isAir = false;

          if (this.hitTimer <= 0) {
            this.playAction("run");
          }
        }
      }

      // Slide timer.
      if (this.sliding) {
        this.slideTimer -= dt;

        if (this.slideTimer <= 0) {
          this.sliding = false;
          this.slideTimer = 0;

          if (this.hitTimer <= 0) {
            this.playAction("run");
          }
        }
      }

      // Hit recovery.
      if (this.hitTimer > 0) {
        this.hitTimer -= dt;

        if (this.hitTimer <= 0) {
          this.hitTimer = 0;

          this.playAction(
            this.isAir
              ? "jump"
              : this.sliding
                ? "slide"
                : "run"
          );
        }
      }

      // Temporary invulnerability.
      if (this.invuln > 0) {
        this.invuln -= dt;

        this.player.setAlpha(
          Math.floor(time / 90) % 2
            ? 0.48
            : 1
        );
      } else {
        this.player.setAlpha(1);
      }

      // Object spawning.
      const spawnInterval = Math.max(
        0.92,
        1.6 * BASE_SPEED / this.speed
      );

      this.spawnTimer += dt;

      if (this.spawnTimer >= spawnInterval) {
        this.spawnTimer -= spawnInterval;
        this.spawn();
      }

      this.obstacles.forEach(obstacle => {
        obstacle.x -= dx;
      });

      this.pickups.forEach(item => {
        item.x -= dx;
      });

      // Player collision bounds.
      const playerWidth = 54;

      const playerHeight = this.sliding
        ? 57
        : 112;

      const playerCenterY =
        this.player.y - playerHeight / 2;

      // Road Hazards.
      this.obstacles = this.obstacles.filter(
        obstacle => {
          if (obstacle.x < -100) {
            obstacle.destroy();
            return false;
          }

          const collision =
            Math.abs(
              obstacle.x - this.player.x
            ) < (playerWidth / 2 + 34) &&
            Math.abs(
              obstacle.y - 53 - playerCenterY
            ) < (playerHeight / 2 + 42);

          if (collision) {
            this.hitObstacle();
            obstacle.destroy();
            return false;
          }

          return true;
        }
      );

      if (this.stopped) return;

      // Coins / Açaí / Bonus.
      this.pickups = this.pickups.filter(
        item => {
          if (item.x < -90) {
            item.destroy();
            return false;
          }

          const collision =
            Math.abs(
              item.x - this.player.x
            ) < (
              playerWidth / 2 +
              item.displayWidth * 0.38
            ) &&
            Math.abs(
              item.y - playerCenterY
            ) < (
              playerHeight / 2 +
              item.displayHeight * 0.38
            );

          if (collision) {
            this.collectPickup(item);
            return false;
          }

          return true;
        }
      );

      this.distance += dx;
      this.renderHUD();
    }
  }

  // ==========================================
  // 16. PHASER CONFIG
  // ==========================================

  new Phaser.Game({
    type: Phaser.AUTO,

    parent: "game",

    width: W,
    height: H,

    backgroundColor: "#addbf2",

    render: {
      antialias: true,
      pixelArt: false
    },

    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },

    scene: [Runner]
  });

  // ==========================================
  // 17. HTML CONTROLS
  // ==========================================

  $("jumpBtn").addEventListener(
    "pointerdown",
    event => {
      event.preventDefault();
      currentScene?.jump();
    }
  );

  $("slideBtn").addEventListener(
    "pointerdown",
    event => {
      event.preventDefault();
      currentScene?.slide();
    }
  );

  $("pauseBtn").addEventListener(
    "click",
    () => {
      if (
        currentScene &&
        !currentScene.stopped
      ) {
        setPaused(!currentScene.paused);
      }
    }
  );

  // ==========================================
  // 18. KEYBOARD
  // ==========================================

  document.addEventListener(
    "keydown",
    event => {
      const activeTag =
        document.activeElement?.tagName;

      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(
          activeTag
        )
      ) return;

      const key = event.code;

      if (
        ["Space", "ArrowUp", "ArrowDown"].includes(key)
      ) {
        event.preventDefault();
      }

      if (event.repeat) return;

      switch (key) {
        case "Space":
        case "ArrowUp":
          currentScene?.jump();
          break;

        case "ArrowDown":
          currentScene?.slide();
          break;

        case "KeyP":
          event.preventDefault();

          if (
            currentScene &&
            !currentScene.stopped
          ) {
            setPaused(!currentScene.paused);
          }
          break;

        case "KeyF":
          event.preventDefault();
          void toggleFullscreen();
          break;

        case "KeyR":
          event.preventDefault();
          restartGame();
          break;
      }
    }
  );

})();
