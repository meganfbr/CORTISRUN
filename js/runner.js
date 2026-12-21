
/*
 * CORTIS CITY RUN — RUNNER.JS
 * Phaser 3 Gameplay Engine
 *
 * Features:
 * - Five playable characters
 * - City / Desert / Night panorama
 * - Score, Coins, Açaí Energy HUD
 * - Jump / Slide
 * - Road Hazard
 * - Pause / Resume
 * - Fullscreen
 * - Progressive speed
 * - Game Over / Retry
 */

(() => {
    "use strict";
  
    // ==========================================
    // 1. GAME CONFIGURATION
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
  
    const PATH = "assets/characters/";
  
    const $ = (id) => document.getElementById(id);
  
    // ==========================================
    // 2. VALIDATE HTML
    // ==========================================
  
    const requiredIDs = [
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
  
    const missing = requiredIDs.filter(id => !$(id));
  
    if (missing.length) {
      console.error(
        "CORTIS RUN: Missing HTML elements:",
        missing
      );
      return;
    }
  
    if (!window.Phaser) {
      console.error("Phaser is not loaded.");
      return;
    }
  
    // ==========================================
    // 3. GLOBAL STATE
    // ==========================================
  
    const savedRunner = localStorage.getItem(
      "cortis_runner"
    );
  
    const selectedRunner = MEMBERS.includes(savedRunner)
      ? savedRunner
      : "james";
  
    let currentScene = null;
    let menuMode = "none";
  
    const ui = {
      screen: $("screen"),
      title: $("modalTitle"),
      desc: $("modalDesc"),
      start: $("startBtn"),
      restart: $("restartBtn"),
      pause: $("pauseBtn"),
      roster: $("roster")
    };
  
    // ==========================================
    // 4. GAME MENU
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
          `SCORE: ${scene.getScore().toLocaleString("en-US")}` +
          ` · COINS: ${scene.coins}` +
          ` · TIME: ${Math.floor(scene.playSeconds)}s`;
      } else {
        ui.desc.textContent =
          "Your run is paused. " +
          "Take a break and resume when you're ready!";
      }
  
      ui.start.textContent = gameOver
        ? "↻ PLAY AGAIN"
        : "▶ RESUME";
  
      if (ui.restart) {
        ui.restart.hidden = gameOver;
      }
  
      if (ui.pause) {
        ui.pause.textContent = gameOver
          ? "GAME OVER"
          : "▶ RESUME";
      }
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
  
      // Restore paused animations before restarting.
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
    // 5. FULLSCREEN
    // ==========================================
  
    async function toggleFullscreen() {
      const shell = $("game-shell");
      if (!shell) return;
  
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await shell.requestFullscreen();
        }
      } catch (error) {
        console.warn(
          "Fullscreen unavailable:",
          error
        );
      }
    }
  
    document.addEventListener(
      "fullscreenchange",
      () => {
        if (currentScene) {
          currentScene.scale.refresh();
        }
      }
    );
  
    // ==========================================
    // 6. PHASER SCENE
    // ==========================================
  
    class Runner extends Phaser.Scene {
      constructor() {
        super("Runner");
      }
  
      init(data) {
        this.member = MEMBERS.includes(data?.member)
          ? data.member
          : selectedRunner;
      }
  
      // ========================================
      // 7. LOAD ASSETS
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
          ["run", "jump", "slide"].forEach(action => {
            this.load.spritesheet(
              `${member}-${action}`,
              `${PATH}${member}/${member}_${action}.png`,
              {
                frameWidth: 256,
                frameHeight: 256
              }
            );
          });
  
          ["idle", "hit"].forEach(action => {
            this.load.image(
              `${member}-${action}`,
              `${PATH}${member}/${member}_${action}.png`
            );
          });
        });
      }
  
      // ========================================
      // 8. CREATE
      // ========================================
  
      create() {
        currentScene = this;
  
        this.stopped = false;
        this.paused = false;
  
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
  
        // Check assets before creating gameplay.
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
          console.error(
            "Missing game assets:",
            missingTextures
          );
  
          this.add.text(
            40,
            70,
            "Missing assets:\n" +
            missingTextures.join("\n"),
            {
              fontFamily: "Arial",
              fontSize: "22px",
              color: "#ffffff",
              backgroundColor: "#a32222",
              padding: {
                x: 15,
                y: 15
              }
            }
          );
  
          this.stopped = true;
  
          if ($("gameGate")) {
            $("gameGate").hidden = true;
          }
  
          return;
        }
  
        // Background.
        this.appendBackgrounds();
  
        // Character animations.
        [
          ["run", 6, 10],
          ["jump", 3, 7],
          ["slide", 3, 10]
        ].forEach(([action, count, fps]) => {
          const key =
            `${this.member}-${action}-anim`;
  
          if (!this.anims.exists(key)) {
            this.anims.create({
              key,
              frames: this.anims.generateFrameNumbers(
                `${this.member}-${action}`,
                {
                  start: 0,
                  end: count - 1
                }
              ),
              frameRate: fps,
              repeat: action === "run" ? -1 : 0
            });
          }
        });
  
        // Player.
        this.player = this.add.sprite(
          172,
          GROUND,
          `${this.member}-idle`
        );
  
        this.player
          .setOrigin(0.5, 1)
          .setDisplaySize(146, 146)
          .setDepth(8);
  
        this.playAction("run");
  
        // HUD.
        this.buildHUD();
  
        // Spawn first object.
        this.spawn(1);
  
        this.renderHUD();
  
        // Start game.
        ui.screen.style.display = "none";
        ui.pause.textContent = "Ⅱ PAUSE";
        menuMode = "none";
  
        if ($("gameGate")) {
          $("gameGate").hidden = true;
        }
      }
  
      // ========================================
      // 9. HUD
      // ========================================
  
      buildHUD() {
        const graphics = this.add.graphics()
          .setDepth(19)
          .setScrollFactor(0);
  
        graphics.fillStyle(0x202124, 0.95);
  
        // SCORE BACKGROUND
        graphics.fillRoundedRect(
          12, 12, 168, 42, 10
        );
  
        // COINS BACKGROUND
        graphics.fillRoundedRect(
          186, 12, 133, 42, 10
        );
  
        // ENERGY BACKGROUND
        graphics.fillRoundedRect(
          325, 12, 247, 42, 10
        );
  
        // ZONE BACKGROUND
        graphics.fillRoundedRect(
          665, 12, 96, 42, 10
        );
  
        const textStyle = {
          fontFamily: "Arial, sans-serif",
          fontSize: "15px",
          fontStyle: "bold",
          color: "#ffffff"
        };
  
        // SCORE
        this.scoreText = this.add.text(
          22,
          25,
          "SCORE 000,000",
          textStyle
        ).setDepth(20);
  
        // COIN ICON — uses original asset
        this.add.image(
          205,
          33,
          "coin"
        )
          .setDisplaySize(24, 24)
          .setDepth(20);
  
        // COIN COUNT
        this.coinText = this.add.text(
          226,
          25,
          "000",
          textStyle
        ).setDepth(20);
  
        // AÇAÍ ICON
        this.add.image(
          346,
          33,
          "acai"
        )
          .setDisplaySize(26, 26)
          .setDepth(20);
  
        // ENERGY TITLE
        this.energyText = this.add.text(
          365,
          25,
          "ENERGY",
          {
            ...textStyle,
            fontSize: "12px"
          }
        ).setDepth(20);
  
        // ENERGY VALUE
        this.energyCount = this.add.text(
          529,
          25,
          "100%",
          {
            ...textStyle,
            fontSize: "12px"
          }
        ).setDepth(20);
  
        // ENERGY BAR
        this.energyGraphic = this.add.graphics()
          .setDepth(20)
          .setScrollFactor(0);
  
        // CURRENT ZONE
        this.areaText = this.add.text(
          713,
          25,
          "CITY",
          {
            ...textStyle,
            fontSize: "14px"
          }
        )
          .setOrigin(0.5, 0)
          .setDepth(20);
  
        // HELP BUTTON
        this.hudButton(
          769,
          12,
          "?",
          () => {
            setPaused(true);
  
            ui.desc.textContent =
              "SPACE / ↑ = JUMP · ↓ = SLIDE · " +
              "P = PAUSE · F = FULLSCREEN · " +
              "R = RESTART";
          }
        );
  
        // FULLSCREEN BUTTON
        this.hudButton(
          826,
          12,
          "⛶",
          toggleFullscreen
        );
  
        // PAUSE BUTTON
        this.hudButton(
          883,
          12,
          "Ⅱ",
          () => {
            setPaused(!this.paused);
          }
        );
      }
  
      // ========================================
      // 10. INTERACTIVE HUD BUTTON
      // ========================================
  
      hudButton(x, y, symbol, callback) {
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
          symbol,
          {
            fontFamily: "Arial, sans-serif",
            fontSize: "22px",
            fontStyle: "bold",
            color: "#202124"
          }
        )
          .setOrigin(0.5)
          .setDepth(22);
  
        button.on(
          "pointerdown",
          (_pointer, _localX, _localY, event) => {
            event?.stopPropagation();
            callback();
          }
        );
      }
  
      // ========================================
      // 11. SCORE
      // ========================================
  
      getScore() {
        return (
          Math.floor(this.distance / 32) +
          this.bonusScore
        );
      }
  
      // ========================================
      // 12. UPDATE HUD
      // ========================================
  
      renderHUD() {
        const score = String(this.getScore())
          .padStart(6, "0")
          .replace(
            /\B(?=(\d{3})+(?!\d))/g,
            ","
          );
  
        this.scoreText.setText(
          "SCORE " + score
        );
  
        this.coinText.setText(
          String(this.coins).padStart(3, "0")
        );
  
        this.energyCount.setText(
          Math.ceil(this.energy) + "%"
        );
  
        this.energyGraphic.clear();
  
        // Bar background
        this.energyGraphic
          .fillStyle(0x73777b, 1)
          .fillRoundedRect(
            426, 28, 94, 12, 6
          );
  
        const width =
          90 * Math.max(0, this.energy) / 100;
  
        const color =
          this.energy > 55
            ? 0xd66b3c
            : this.energy > 25
              ? 0xf1bf51
              : 0xee6262;
  
        if (width > 0) {
          this.energyGraphic
            .fillStyle(color, 1)
            .fillRoundedRect(
              428, 30, width, 8, 4
            );
        }
      }
  
      // ========================================
      // 13. CHARACTER ANIMATION
      // ========================================
  
      playAction(action) {
        if (this.stopped) return;
  
        if (this.lastAction === action) {
          return;
        }
  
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
  
        const key =
          `${this.member}-${action}-anim`;
  
        this.player.play(key, true);
      }
  
      // ========================================
      // 14. BACKGROUND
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
  
          const scale = H / image.height;
  
          image.setDisplaySize(
            image.width * scale,
            H
          );
  
          this.bg.push({
            img: image
          });
  
          this.nextBgX += image.displayWidth;
        }
      }
  
      updateBackground(dx) {
        this.nextBgX -= dx;
  
        this.bg.forEach(({ img }) => {
          img.x -= dx;
        });
  
        this.bg = this.bg.filter(({ img }) => {
          if (
            img.x + img.displayWidth < -2
          ) {
            img.destroy();
            return false;
          }
  
          return true;
        });
  
        this.appendBackgrounds();
  
        const active = this.bg.find(({ img }) => (
          img.x <= this.player.x &&
          img.x + img.displayWidth > this.player.x
        ));
  
        if (active) {
          const fraction =
            (this.player.x - active.img.x) /
            active.img.displayWidth;
  
          const zone =
            fraction < 0.32
              ? "CITY"
              : fraction < 0.65
                ? "DESERT"
                : "NIGHT";
  
          this.areaText.setText(zone);
        }
      }
  
      // ========================================
      // 15. JUMP — FIXED
      // ========================================
  
      jump() {
        if (
          this.stopped ||
          this.paused ||
          this.isAir ||
          this.sliding ||
          this.hitTimer > 0
        ) {
          return;
        }
  
        this.isAir = true;
  
        // Stronger jump for the road barrier
        this.vy = JUMP_POWER;
  
        this.playAction("jump");
      }
  
      // ========================================
      // 16. SLIDE
      // ========================================
  
      slide() {
        if (
          this.stopped ||
          this.paused ||
          this.isAir ||
          this.hitTimer > 0
        ) {
          return;
        }
  
        this.sliding = true;
        this.slideTimer = 0.78;
  
        this.playAction("slide");
      }
  
      // ========================================
      // 17. SPAWN HAZARDS / ITEMS
      // ========================================
  
      spawn(start = 0) {
        const roll = Math.random();
  
        const x =
          W + 80 + start * 120;
  
        if (roll < 0.45) {
          const obstacle = this.add.image(
            x,
            GROUND,
            "road-hazard"
          )
            .setOrigin(0.5, 1)
            .setDepth(5)
            .setDisplaySize(110, 110);
  
          this.obstacles.push(obstacle);
          return;
        }
  
        const kind =
          roll < 0.70
            ? "coin"
            : roll < 0.90
              ? "acai"
              : "bonus_bill";
  
        const size =
          kind === "bonus_bill"
            ? 83
            : kind === "acai"
              ? 52
              : 42;
  
        const y =
          GROUND - (
            kind === "acai"
              ? 116
              : kind === "coin"
                ? 105
                : 148
          );
  
        const pickup = this.add.image(
          x,
          y,
          kind
        )
          .setDepth(5)
          .setDisplaySize(size, size);
  
        pickup.itemType = kind;
  
        this.pickups.push(pickup);
      }
  
      // ========================================
      // 18. OBSTACLE DAMAGE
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
  
      // ========================================
      // 19. ITEM REWARDS
      // ========================================
  
      collectPickup(pickup) {
        if (pickup.itemType === "coin") {
          this.coins += 1;
          this.bonusScore += 10;
        }
  
        else if (pickup.itemType === "acai") {
          this.energy = Math.min(
            100,
            this.energy + 30
          );
  
          this.bonusScore += 20;
        }
  
        else if (pickup.itemType === "bonus_bill") {
          this.bonusScore += 100;
        }
  
        // Pickup animation
        this.tweens.add({
          targets: pickup,
          y: pickup.y - 40,
          alpha: 0,
          duration: 170,
          onComplete: () => {
            pickup.destroy();
          }
        });
      }
  
      // ========================================
      // 20. GAME OVER
      // ========================================
  
      finish() {
        if (this.stopped) return;
  
        this.stopped = true;
  
        this.player.anims.stop();
        this.player.setTint(0xffbbbb);
  
        this.tweens.pauseAll();
  
        this.renderHUD();
  
        showMenu(true);
      }
  
      // ========================================
      // 21. MAIN UPDATE LOOP
      // ========================================
  
      update(time, delta) {
        if (this.stopped || this.paused) {
          return;
        }
  
        const dt = Math.min(
          delta / 1000,
          0.048
        );
  
        // --------------------------------------
        // PROGRESSIVE SPEED
        // --------------------------------------
  
        this.playSeconds += dt;
  
        const tier = Math.floor(
          this.playSeconds / SPEED_INTERVAL
        );
  
        this.speed = Math.min(
          BASE_SPEED + tier * SPEED_STEP,
          MAX_SPEED
        );
  
        const dx = this.speed * dt;
  
        // --------------------------------------
        // BACKGROUND
        // --------------------------------------
  
        this.updateBackground(dx);
  
        // --------------------------------------
        // JUMP PHYSICS
        // --------------------------------------
  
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
  
        // --------------------------------------
        // SLIDE
        // --------------------------------------
  
        if (this.sliding) {
          this.slideTimer -= dt;
  
          if (this.slideTimer <= 0) {
            this.slideTimer = 0;
            this.sliding = false;
  
            if (this.hitTimer <= 0) {
              this.playAction("run");
            }
          }
        }
  
        // --------------------------------------
        // HIT RECOVERY
        // --------------------------------------
  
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
  
        // --------------------------------------
        // INVULNERABILITY EFFECT
        // --------------------------------------
  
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
  
        // --------------------------------------
        // SPAWN RATE
        // --------------------------------------
  
        const spawnInterval = Math.max(
          0.92,
          1.6 * BASE_SPEED / this.speed
        );
  
        this.spawnTimer += dt;
  
        if (
          this.spawnTimer >= spawnInterval
        ) {
          this.spawnTimer -= spawnInterval;
          this.spawn();
        }
  
        // --------------------------------------
        // MOVE OBSTACLES
        // --------------------------------------
  
        this.obstacles.forEach(obstacle => {
          obstacle.x -= dx;
        });
  
        // --------------------------------------
        // MOVE PICKUPS
        // --------------------------------------
  
        this.pickups.forEach(pickup => {
          pickup.x -= dx;
        });
  
        // --------------------------------------
        // PLAYER HITBOX
        // --------------------------------------
  
        const playerWidth = 54;
  
        const playerHeight = this.sliding
          ? 57
          : 112;
  
        const playerCenterY =
          this.player.y - playerHeight / 2;
  
        // --------------------------------------
        // OBSTACLE COLLISION
        // --------------------------------------
  
        this.obstacles = this.obstacles.filter(
          obstacle => {
            if (obstacle.x < -100) {
              obstacle.destroy();
              return false;
            }
  
            const collide =
              Math.abs(
                obstacle.x - this.player.x
              ) < (
                playerWidth / 2 + 34
              ) &&
              Math.abs(
                (obstacle.y - 53) -
                playerCenterY
              ) < (
                playerHeight / 2 + 42
              );
  
            if (collide) {
              this.hitObstacle();
              obstacle.destroy();
              return false;
            }
  
            return true;
          }
        );
  
        if (this.stopped) {
          return;
        }
  
        // --------------------------------------
        // PICKUP COLLISION
        // --------------------------------------
  
        this.pickups = this.pickups.filter(
          pickup => {
            if (pickup.x < -90) {
              pickup.destroy();
              return false;
            }
  
            const overlap =
              Math.abs(
                pickup.x - this.player.x
              ) < (
                playerWidth / 2 +
                pickup.displayWidth * 0.38
              ) &&
              Math.abs(
                pickup.y - playerCenterY
              ) < (
                playerHeight / 2 +
                pickup.displayHeight * 0.38
              );
  
            if (overlap) {
              this.collectPickup(pickup);
              return false;
            }
  
            return true;
          }
        );
  
        // --------------------------------------
        // SCORE / HUD
        // --------------------------------------
  
        this.distance += dx;
  
        this.renderHUD();
      }
    }
  
    // ==========================================
    // 22. PHASER GAME CONFIG
    // ==========================================
  
    const config = {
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
    };
  
    const game = new Phaser.Game(config);
  
    // ==========================================
    // 23. HTML BUTTON CONTROLS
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
          setPaused(
            !currentScene.paused
          );
        }
      }
    );
  
    // ==========================================
    // 24. KEYBOARD CONTROLS — FIXED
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
        ) {
          return;
        }
  
        const key = event.code;
  
        if (
          key === "Space" ||
          key === "ArrowUp" ||
          key === "ArrowDown"
        ) {
          event.preventDefault();
        }
  
        if (event.repeat) return;
  
        // JUMP
        if (
          key === "Space" ||
          key === "ArrowUp"
        ) {
          currentScene?.jump();
          return;
        }
  
        // SLIDE
        if (key === "ArrowDown") {
          currentScene?.slide();
          return;
        }
  
        // PAUSE
        if (key === "KeyP") {
          event.preventDefault();
  
          if (
            currentScene &&
            !currentScene.stopped
          ) {
            setPaused(
              !currentScene.paused
            );
          }
  
          return;
        }
  
        // FULLSCREEN
        if (key === "KeyF") {
          event.preventDefault();
  
          toggleFullscreen();
          return;
        }
  
        // RESTART
        if (key === "KeyR") {
          event.preventDefault();
  
          restartGame();
        }
      }
    );
  
  })();
  