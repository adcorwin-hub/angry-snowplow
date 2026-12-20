import {
  createMat4,
  composeTRS,
  clamp,
  lerp,
  lerpColor,
} from "./math3d.js";
import { Renderer3D } from "./renderer.js";
import { createModels } from "./models.js";
import { SoundEngine } from "./audio.js";

const ROAD_HALF_W = 6.6;
const TRUCK_MAX_X = 5.65;
const PARKED_CAR_X = 5.25;
const MAILBOX_X = 6.75;
const HOMEOWNER_X = 9.35;
const HOUSE_X = 16.0;

const SNOW_ROWS = 74;
const SNOW_COLS = 10;
const ROW_LEN = 2.0;

const WEATHERS = [
  {
    name: "Crisp Flurries",
    icon: "❄️",
    skyColor: [0.68, 0.84, 0.98],
    groundColor: [0.58, 0.68, 0.82],
    sunColor: [1.0, 0.96, 0.88],
    sunDir: [0.55, 0.78, 0.3],
    fogColor: [0.76, 0.88, 0.98],
    fogNear: 48,
    fogFar: 132,
    headlightPower: 0.25,
    snowRate: 0.045,
    flakeCount: 110,
    windX: 25,
  },
  {
    name: "Steady Snowfall",
    icon: "🌨️",
    skyColor: [0.46, 0.62, 0.78],
    groundColor: [0.42, 0.52, 0.66],
    sunColor: [0.8, 0.86, 0.96],
    sunDir: [0.35, 0.85, 0.35],
    fogColor: [0.62, 0.74, 0.86],
    fogNear: 34,
    fogFar: 102,
    headlightPower: 0.65,
    snowRate: 0.095,
    flakeCount: 240,
    windX: 85,
  },
  {
    name: "Heavy Blizzard",
    icon: "🌬️",
    skyColor: [0.24, 0.34, 0.48],
    groundColor: [0.26, 0.34, 0.46],
    sunColor: [0.58, 0.68, 0.82],
    sunDir: [0.2, 0.7, 0.5],
    fogColor: [0.54, 0.64, 0.76],
    fogNear: 20,
    fogFar: 68,
    headlightPower: 1.35,
    snowRate: 0.165,
    flakeCount: 420,
    windX: 240,
  },
  {
    name: "Frosty Dusk",
    icon: "🌅",
    skyColor: [0.58, 0.42, 0.56],
    groundColor: [0.32, 0.32, 0.46],
    sunColor: [1.0, 0.64, 0.42],
    sunDir: [-0.65, 0.38, -0.4],
    fogColor: [0.62, 0.48, 0.6],
    fogNear: 38,
    fogFar: 115,
    headlightPower: 1.0,
    snowRate: 0.065,
    flakeCount: 160,
    windX: 45,
  },
];

export class AngrySnowplowGame {
  constructor(glCanvas, overlayCanvas, ui) {
    this.glCanvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.ctx2d = overlayCanvas.getContext("2d");
    this.ui = ui;

    this.renderer = new Renderer3D(glCanvas);
    this.models = createModels(this.renderer);
    this.audio = new SoundEngine();

    this.tmpMat = createMat4();
    // Pre-allocated dynamic vertex buffer for road + snow grid + outer ground
    this.roadFloatBuf = new Float32Array(72000);

    this.keys = {};
    this.touchInput = {
      slideActive: false,
      slideTargetX: 0,
      slideSpeedAxis: 0,
      left: false,
      right: false,
      up: false,
      down: false,
      boost: false,
    };
    this.state = "title"; // title | playing | paused | gameover
    this.bestScore = Number(localStorage.getItem("angrySnowplowBest") || 0);

    // Falling snow particles in 2D screen space
    this.flakes = [];
    for (let i = 0; i < 450; i++) {
      this.flakes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.4 + Math.random() * 2.8,
        speed: 0.25 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this._initRunState();
    this._lastTime = performance.now();
  }

  _initRunState() {
    this.time = 0;
    this.score = 0;
    this.snowScoreAccum = 0;
    this.snowPlowedTons = 0;
    this.mailboxesHit = 0;
    this.homeownersSnowed = 0;
    this.carsBuried = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.stage = 1;
    this.distance = 0;

    this.shownCarTip = false;
    this.shownReinforcedTip = false;
    this.shownHomeownerTip = false;

    // Weather state
    this.weatherIdx = 0;
    this.nextWeatherIdx = 0;
    this.weatherTimer = 0;
    this.weatherBlend = 1;
    this.currentLighting = this._sampleWeather(0, 0, 1);

    // Snowplow truck state
    this.truck = {
      x: 0,
      z: 0,
      vx: 0,
      speed: 19,
      yaw: 0,
      roll: 0,
      pitch: 0,
      bladeAngle: 0,
      wheelSpin: 0,
      steerVisual: 0,
      hp: 100,
      boost: 100,
      boosting: false,
      hitFlash: 0,
      hornTimer: 0,
      exhaustTimer: 0,
      snowWaveCooldown: 0,
      plowingNow: 0,
    };

    // Camera shake & smooth follow
    this.cam = {
      x: 0,
      y: 6.2,
      z: 9.8,
      shake: 0,
    };

    // Road snow grid: Map from integer rowIndex (rowZ = rowIndex * ROW_LEN) -> Float32Array(SNOW_COLS)
    this.snowRows = new Map();
    this.avgRoadSnow = 0.28;
    for (let r = 8; r >= -SNOW_ROWS; r--) {
      this._ensureSnowRow(r, 0.26);
    }

    // World entities
    this.mailboxes = [];
    this.parkedCars = [];
    this.homeowners = [];
    this.snowDrifts = [];
    this.repairs = [];
    this.scenery = [];
    this.snowballs = [];
    this.snowWaves = [];
    this.particles = [];
    this.popups = [];
    this.splats = []; // Windshield snowball splats
    this.damageFlash = 0;

    this.nextSceneryZ = 10;
    this.nextMailboxZ = -22;
    this.nextParkedCarZ = -88;
    this.nextDriftZ = -18;
    this.nextRepairZ = -140;

    this._populateWorldAhead();
    this._syncHud(true);
  }

  startGame() {
    this.audio.init();
    this.clearInputs();
    this._initRunState();
    this.state = "playing";
    this.audio.startMusic();
    this.ui.showScreen("playing");
    this.showToast("❄️", "Stage 1: Scrape snow & smash mailboxes!");
  }

  clearInputs() {
    this.keys = {};
    this.touchInput.slideActive = false;
    this.touchInput.slideSpeedAxis = 0;
    this.touchInput.left = false;
    this.touchInput.right = false;
    this.touchInput.up = false;
    this.touchInput.down = false;
    this.touchInput.boost = false;
  }

  togglePause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.clearInputs();
      this.audio.updateContinuous(0, 0, false, false);
      this.ui.showScreen("paused");
    } else if (this.state === "paused") {
      this.state = "playing";
      this.ui.showScreen("playing");
    }
  }

  toggleAudio() {
    this.audio.init();
    const muted = this.audio.toggleMute();
    this.ui.setMutedIcon(muted);
  }

  triggerHorn() {
    if (this.state !== "playing") return;
    if (this.truck.hornTimer > 0) return;
    this.truck.hornTimer = 0.45;
    this.audio.playHorn();
    this.cam.shake = Math.max(this.cam.shake, 0.12);

    // Startle nearby homeowners so they fumble their snowball throw briefly!
    for (const h of this.homeowners) {
      if (h.state === "angry" && Math.abs(h.z - this.truck.z) < 28) {
        h.throwCooldown = Math.max(h.throwCooldown, 1.15);
        h.jumpAnim = 0.45;
        this._spawnPopup(h.x, 3.1, h.z, "?!", "#ffe066", 0.9);
      }
    }
  }

  showToast(icon, text) {
    this.ui.showToast(icon, text);
  }

  _ensureSnowRow(rowIdx, initialBase = null) {
    if (this.snowRows.has(rowIdx)) return this.snowRows.get(rowIdx);
    const arr = new Float32Array(SNOW_COLS);
    const base = initialBase !== null ? initialBase : clamp(this.avgRoadSnow + 0.08, 0.16, 0.85);
    for (let c = 0; c < SNOW_COLS; c++) {
      // Deeper snow naturally near shoulders!
      const edgeFactor = Math.abs((c + 0.5) / SNOW_COLS - 0.5) * 2;
      const noise = Math.sin(rowIdx * 0.43 + c * 1.17) * 0.09 + Math.cos(rowIdx * 0.21 - c * 0.7) * 0.06;
      arr[c] = clamp(base + edgeFactor * 0.18 + noise, 0.1, 0.95);
    }
    this.snowRows.set(rowIdx, arr);
    return arr;
  }

  _populateWorldAhead() {
    const horizonZ = this.truck.z - 145;

    // 1. Houses, trees, streetlights, yard fences & snowmen on both sides
    while (this.nextSceneryZ > horizonZ) {
      const z = this.nextSceneryZ;
      for (const side of [-1, 1]) {
        // Low yard fence along the yard edge (visual cue that yards are protected!)
        this.scenery.push({
          mesh: "fencePost",
          x: side * 7.85,
          y: 0,
          z,
          ry: 0,
          scale: 1,
          tint: [1, 1, 1],
        });

        // Alternate house vs pine grove
        const slot = Math.abs(Math.round(z / 16)) + (side > 0 ? 1 : 0);
        if (slot % 2 === 0) {
          const variant = Math.random() < 0.5 ? "houseA" : "houseB";
          const houseTints = [
            [1.0, 1.0, 1.0],
            [0.95, 0.88, 0.78],
            [0.82, 0.94, 1.0],
            [1.0, 0.85, 0.85],
          ];
          const tint = houseTints[Math.floor(Math.random() * houseTints.length)];
          this.scenery.push({
            mesh: variant,
            x: side * HOUSE_X,
            y: 0,
            z,
            ry: side === -1 ? 0 : Math.PI,
            scale: 1,
            tint,
          });

          // Spawn an Angry Homeowner in front of some houses once past Stage 1 intro!
          const distAhead = -z;
          const ownerChance =
            distAhead < 140
              ? 0
              : clamp(0.28 + (this.stage - 1) * 0.12, 0.28, 0.72);
          if (Math.random() < ownerChance) {
            const coatTints = [
              [1.0, 1.0, 1.0],
              [0.35, 0.82, 1.0],
              [0.98, 0.8, 0.25],
              [0.75, 0.45, 0.98],
            ];
            this.homeowners.push({
              side,
              x: side * HOMEOWNER_X,
              y: 0,
              z: z + (Math.random() - 0.5) * 3.0,
              doorX: side * (HOUSE_X - 3.6),
              doorZ: z,
              state: "angry", // angry | retreating | inside
              throwCooldown: 0.4 + Math.random() * 0.9,
              bobPhase: Math.random() * Math.PI * 2,
              jumpAnim: 0,
              tint: coatTints[Math.floor(Math.random() * coatTints.length)],
              points: 150,
            });
          }

          // Occasional yard snowman
          if (Math.random() < 0.35) {
            this.scenery.push({
              mesh: "snowman",
              x: side * (10.8 + Math.random() * 1.4),
              y: 0,
              z: z + 4.8,
              ry: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
              scale: 0.95,
              tint: [1, 1, 1],
            });
          }
        } else {
          // Snowy pine trees
          for (let t = 0; t < 2; t++) {
            this.scenery.push({
              mesh: "pineTree",
              x: side * (10.5 + Math.random() * 8.5),
              y: 0,
              z: z + (t - 0.5) * 6 + (Math.random() - 0.5) * 3,
              ry: Math.random() * Math.PI * 2,
              scale: 0.85 + Math.random() * 0.55,
              tint: [1, 1, 1],
            });
          }
        }

        // Streetlight every 32m alternating sides
        if (Math.abs(Math.round(z / 16)) % 2 === (side > 0 ? 0 : 1)) {
          this.scenery.push({
            mesh: "streetLight",
            x: side * 7.6,
            y: 0,
            z: z - 6.5,
            ry: side === -1 ? 0 : Math.PI,
            scale: 1,
            tint: [1, 1, 1],
          });
        }
      }
      this.nextSceneryZ -= 16;
    }

    // 2. Mailboxes along left and right curbs
    while (this.nextMailboxZ > horizonZ) {
      const z = this.nextMailboxZ;
      const distAhead = -z;
      const side = Math.random() < 0.5 ? -1 : 1;
      this._spawnMailbox(side, z, distAhead);

      // Sometimes spawn a second mailbox across the road for exciting veer combos!
      if (Math.random() < 0.32) {
        this._spawnMailbox(-side, z - (5 + Math.random() * 4), distAhead);
      }

      const spacing = clamp(15.5 - this.stage * 0.7, 9.5, 15.5);
      this.nextMailboxZ -= spacing + Math.random() * 7;
    }

    // 3. Road Snowdrifts (bonus snow plowing mounds)
    while (this.nextDriftZ > horizonZ) {
      const weatherBonus = this.weatherIdx === 2 ? 0.65 : 0.4;
      if (Math.random() < weatherBonus) {
        this.snowDrifts.push({
          x: (Math.random() - 0.5) * 8.8,
          z: this.nextDriftZ,
          hit: false,
          points: 25,
          scale: 0.9 + Math.random() * 0.4,
        });
      }
      this.nextDriftZ -= 15 + Math.random() * 14;
    }

    // 4. Illegally Parked Cars along road curbs
    while (this.nextParkedCarZ > horizonZ) {
      const z = this.nextParkedCarZ;
      const side = Math.random() < 0.5 ? -1 : 1;
      const carTints = [
        [0.92, 0.24, 0.26], // Cherry red
        [0.98, 0.76, 0.16], // Taxi yellow
        [0.24, 0.54, 0.94], // Cobalt blue
        [0.2, 0.72, 0.54],  // Mint green
        [0.64, 0.34, 0.86], // Violet
        [0.95, 0.48, 0.18], // Tangerine
      ];
      // Avoid clipping directly on top of a mailbox on the same curb
      const blockedByMailbox = this.mailboxes.some(
        (m) => m.side === side && Math.abs(m.z - z) < 6.5
      );
      const finalSide = blockedByMailbox ? -side : side;
      const stillBlocked = this.mailboxes.some(
        (m) => m.side === finalSide && Math.abs(m.z - z) < 6.5
      );
      if (!stillBlocked) {
        this.parkedCars.push({
          side: finalSide,
          x: finalSide * PARKED_CAR_X,
          y: 0,
          z,
          rx: 0,
          ry: finalSide === 1 ? 0 : Math.PI,
          rz: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          vrx: 0,
          vry: 0,
          vrz: 0,
          state: "parked", // parked | buried | thrown
          buryPop: 0,
          points: 200,
          tint: carTints[Math.floor(Math.random() * carTints.length)],
        });
      }
      const carSpacing = clamp(56 - this.stage * 4.5, 28, 56);
      this.nextParkedCarZ -= carSpacing + Math.random() * 24;
    }

    // 5. Occasional Repair Crates when player advances
    while (this.nextRepairZ > horizonZ) {
      this.repairs.push({
        x: (Math.random() - 0.5) * 7.6,
        z: this.nextRepairZ,
        collected: false,
        spin: 0,
      });
      this.nextRepairZ -= 185 + Math.random() * 80;
    }
  }

  _spawnMailbox(side, z, distAhead) {
    // Don't overlap an illegally parked car on the same curb
    if (this.parkedCars.some((c) => c.side === side && Math.abs(c.z - z) < 6.5)) {
      return;
    }

    // Progressive introduction of reinforced mailboxes starting at ~200m
    const reinforcedChance =
      distAhead < 200
        ? 0
        : clamp(0.16 + (this.stage - 2) * 0.06, 0.16, 0.36);

    const roll = Math.random();
    let type = "normal";
    let points = 50;
    let tint = [1, 1, 1];

    if (roll < reinforcedChance) {
      type = "reinforced";
      points = 50; // Deliberately displays normal-looking point value so player spots physical clues!
    } else if (roll < reinforcedChance + 0.13) {
      type = "postbox";
      points = 250;
    } else if (roll < reinforcedChance + 0.34) {
      type = "deluxe";
      points = 100;
    } else {
      type = "normal";
      points = 50;
      const tints = [
        [1.0, 1.0, 1.0],
        [1.15, 0.72, 0.72],
        [0.75, 1.08, 0.85],
        [0.85, 0.85, 0.92],
      ];
      tint = tints[Math.floor(Math.random() * tints.length)];
    }

    this.mailboxes.push({
      type,
      side,
      x: side * (type === "postbox" ? MAILBOX_X + 0.1 : MAILBOX_X),
      y: 0,
      z,
      ry: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
      points,
      tint,
      state: "standing", // standing | flying | hitReinforced
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      wobble: 0,
    });
  }

  _sampleWeather(idxA, idxB, t) {
    const a = WEATHERS[idxA];
    const b = WEATHERS[idxB];
    return {
      skyColor: lerpColor(a.skyColor, b.skyColor, t),
      groundColor: lerpColor(a.groundColor, b.groundColor, t),
      sunColor: lerpColor(a.sunColor, b.sunColor, t),
      sunDir: lerpColor(a.sunDir, b.sunDir, t),
      fogColor: lerpColor(a.fogColor, b.fogColor, t),
      fogNear: lerp(a.fogNear, b.fogNear, t),
      fogFar: lerp(a.fogFar, b.fogFar, t),
      headlightPower: lerp(a.headlightPower, b.headlightPower, t),
      snowRate: lerp(a.snowRate, b.snowRate, t),
      flakeCount: Math.round(lerp(a.flakeCount, b.flakeCount, t)),
      windX: lerp(a.windX, b.windX, t),
    };
  }

  startLoop() {
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
      this._lastTime = now;

      this.update(dt);
      this.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  update(dt) {
    this.time += dt;

    if (this.state === "paused" || this.state === "gameover") {
      this._updateFlakes(dt * 0.4);
      return;
    }

    if (this.state === "title") {
      // Live attract-mode cruise behind the title card
      this.truck.speed = 15;
      this.truck.z -= this.truck.speed * dt;
      this.truck.x = Math.sin(this.time * 0.7) * 2.4;
      this.truck.yaw = -Math.cos(this.time * 0.7) * 0.14;
      this.truck.roll = -this.truck.yaw * 0.6;
      this.truck.bladeAngle = this.truck.yaw * 1.4;
      this.truck.wheelSpin += this.truck.speed * dt * 2.0;
      this._updateSnowGrid(dt, false);
      this._populateWorldAhead();
      this._cleanupBehind();
      this._updateCamera(dt);
      this._updateFlakes(dt);
      return;
    }

    // === PLAYING STATE ===
    this._updateWeather(dt);
    this._updateTruck(dt);
    this._updateSnowGrid(dt, true);
    this._populateWorldAhead();
    this._updateMailboxes(dt);
    this._updateParkedCars(dt);
    this._updateDriftsAndRepairs(dt);
    this._updateHomeowners(dt);
    this._updateSnowWaves(dt);
    this._updateSnowballs(dt);
    this._updateParticles(dt);
    this._updatePopupsAndSplats(dt);
    this._cleanupBehind();
    this._updateCamera(dt);
    this._updateFlakes(dt);

    // Stage progression every 160m driven
    const newStage = 1 + Math.floor(this.distance / 160);
    if (newStage > this.stage) {
      this.stage = newStage;
      if (this.stage === 2 && !this.shownHomeownerTip) {
        this.shownHomeownerTip = true;
        this.showToast("⛄", "Stage 2: Angry homeowners! Plow snow waves to send them inside!");
      } else if (this.stage === 3) {
        this.showToast("🔥", "Stage 3: Watch for concrete-base reinforced mailboxes!");
      } else {
        this.showToast("🚜", `Stage ${this.stage}: Snow & speed ramping up!`);
      }
    }

    if (!this.shownCarTip && this.distance > 58) {
      this.shownCarTip = true;
      this.showToast("🚗", "Illegally parked cars! Skim close to bury them in snow (+200) — don't hit them!");
    }

    if (!this.shownReinforcedTip && this.distance > 195) {
      this.shownReinforcedTip = true;
      this.showToast("🔩", "Watch out! Reinforced mailboxes have concrete bases & iron straps!");
    }

    // Combo timer decay
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Audio continuous update
    const speedNorm = clamp((this.truck.speed - 10) / 26, 0, 1);
    this.audio.updateContinuous(speedNorm, this.truck.plowingNow, this.truck.boosting, true);

    this._syncHud(false);
  }

  _updateWeather(dt) {
    this.weatherTimer += dt;
    const cycleDur = 26;
    if (this.weatherTimer >= cycleDur) {
      this.weatherTimer = 0;
      this.weatherIdx = this.nextWeatherIdx;
      this.nextWeatherIdx = (this.weatherIdx + 1) % WEATHERS.length;
      this.weatherBlend = 0;
      const targetW = WEATHERS[this.nextWeatherIdx];
      this.audio.playWeatherShift();
      this.showToast(targetW.icon, `Weather shifting: ${targetW.name}!`);
    }
    if (this.weatherBlend < 1) {
      this.weatherBlend = Math.min(1, this.weatherBlend + dt * 0.22);
    }
    this.currentLighting = this._sampleWeather(
      this.weatherIdx,
      this.nextWeatherIdx,
      this.weatherBlend
    );
  }

  _updateTruck(dt) {
    const t = this.truck;
    const ti = this.touchInput;
    const steerLeft = this.keys["ArrowLeft"] || this.keys["KeyA"] || ti.left;
    const steerRight = this.keys["ArrowRight"] || this.keys["KeyD"] || ti.right;
    const accel = this.keys["ArrowUp"] || this.keys["KeyW"] || ti.up;
    const brake = this.keys["ArrowDown"] || this.keys["KeyS"] || ti.down;
    const wantBoost = this.keys["ShiftLeft"] || this.keys["ShiftRight"] || ti.boost;

    const buttonSteer = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
    const speedAxis = clamp(
      (accel ? 1 : 0) - (brake ? 1 : 0) + (ti.slideActive ? ti.slideSpeedAxis : 0),
      -1,
      1
    );

    // Boost logic
    if (wantBoost && t.boost > 5) {
      t.boosting = true;
      t.boost = Math.max(0, t.boost - dt * 34);
    } else {
      t.boosting = false;
      t.boost = Math.min(100, t.boost + dt * 18);
    }

    // Speed scales gently with stage so the game gets more exhilarating!
    const baseCruise = 20 + Math.min(8, (this.stage - 1) * 1.4);
    let targetSpeed = baseCruise + speedAxis * 8.5;
    if (t.boosting) targetSpeed += 11.5;

    // Deep snow gives a tiny tactile drag feel unless boosting
    targetSpeed -= this.avgRoadSnow * (t.boosting ? 0.5 : 2.2);
    targetSpeed = clamp(targetSpeed, 10.5, 42);

    t.speed = lerp(t.speed, targetSpeed, clamp(dt * 5.2, 0, 1));

    // Snappy, super-responsive lateral veering physics (supports both keyboard/buttons & 1:1 touch slide!)
    const maxLatSpeed = t.boosting ? 17.5 : 14.5;
    let steerVisualTarget = -buttonSteer * 0.42;

    if (buttonSteer !== 0) {
      const targetVx = buttonSteer * maxLatSpeed;
      t.vx = lerp(t.vx, targetVx, clamp(dt * 15.0, 0, 1));
    } else if (ti.slideActive) {
      const clampedTarget = clamp(ti.slideTargetX, -TRUCK_MAX_X, TRUCK_MAX_X);
      const diff = clampedTarget - t.x;
      const targetVx = clamp(diff * 9.5, -maxLatSpeed * 1.15, maxLatSpeed * 1.15);
      t.vx = lerp(t.vx, targetVx, clamp(dt * 18.0, 0, 1));
      steerVisualTarget = clamp(-targetVx / maxLatSpeed, -1, 1) * 0.42;
    } else {
      t.vx = lerp(t.vx, 0, clamp(dt * 12.0, 0, 1));
    }

    t.x += t.vx * dt;
    t.z -= t.speed * dt;
    this.distance = -t.z;

    // Soft snowbank yard barrier: plow can reach mailboxes on curb, CANNOT run over homeowners!
    if (t.x < -TRUCK_MAX_X) {
      t.x = -TRUCK_MAX_X;
      if (t.vx < -2) {
        t.vx = 2.6;
        this._spawnSnowSpray(-ROAD_HALF_W, t.z - 1.8, -1, 5);
      }
    } else if (t.x > TRUCK_MAX_X) {
      t.x = TRUCK_MAX_X;
      if (t.vx > 2) {
        t.vx = -2.6;
        this._spawnSnowSpray(ROAD_HALF_W, t.z - 1.8, 1, 5);
      }
    }

    // Expressive cartoon body roll, yaw & angry angled plow blade!
    const targetYaw = clamp(-t.vx * 0.025, -0.36, 0.36);
    const targetRoll = clamp(t.vx * 0.015, -0.22, 0.22);
    const targetPitch = t.boosting ? -0.055 : speedAxis < -0.2 ? 0.045 : 0;
    const targetBlade = clamp(-t.vx * 0.032, -0.42, 0.42);

    t.yaw = lerp(t.yaw, targetYaw, clamp(dt * 12, 0, 1));
    t.roll = lerp(t.roll, targetRoll, clamp(dt * 10, 0, 1));
    t.pitch = lerp(t.pitch, targetPitch, clamp(dt * 8, 0, 1));
    t.bladeAngle = lerp(t.bladeAngle, targetBlade, clamp(dt * 14, 0, 1));
    t.steerVisual = lerp(t.steerVisual, steerVisualTarget, clamp(dt * 14, 0, 1));
    t.wheelSpin += t.speed * dt * 2.1;

    if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt * 3.5);
    if (t.hornTimer > 0) t.hornTimer = Math.max(0, t.hornTimer - dt);
    if (t.snowWaveCooldown > 0) t.snowWaveCooldown = Math.max(0, t.snowWaveCooldown - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);

    // Exhaust smoke puffs (darker/thicker when damaged!)
    t.exhaustTimer -= dt;
    if (t.exhaustTimer <= 0) {
      t.exhaustTimer = t.boosting ? 0.05 : 0.11;
      const damagedSmoke = t.hp < 45;
      const col = damagedSmoke ? [0.22, 0.22, 0.25] : [0.82, 0.86, 0.92];
      for (const ex of [-0.95, 0.95]) {
        this.particles.push({
          x: t.x + ex,
          y: 2.75,
          z: t.z - 0.1,
          vx: (Math.random() - 0.5) * 1.2,
          vy: 2.5 + Math.random() * 1.6,
          vz: t.speed * 0.25,
          size: damagedSmoke ? 0.34 : 0.22,
          life: 0.55,
          maxLife: 0.55,
          gravity: -1.5,
          color: col,
        });
      }
    }
  }

  _updateSnowGrid(dt, allowPlowing) {
    const t = this.truck;
    const baseRow = Math.floor(t.z / ROW_LEN);
    const accumRate = this.currentLighting.snowRate;

    let snowSum = 0;
    let snowCount = 0;

    // Ensure rows in visible window & accumulate live snow!
    for (let r = baseRow + 8; r >= baseRow - SNOW_ROWS; r--) {
      const row = this._ensureSnowRow(r);
      for (let c = 0; c < SNOW_COLS; c++) {
        // Actual live snow accumulation across the road!
        if (row[c] < 1.0) {
          row[c] = Math.min(1.0, row[c] + accumRate * dt * (0.85 + ((r * 7 + c * 3) & 3) * 0.1));
        }
        snowSum += row[c];
        snowCount++;
      }
    }
    this.avgRoadSnow = snowCount > 0 ? snowSum / snowCount : 0.25;

    // Remove old snow rows behind camera
    for (const key of this.snowRows.keys()) {
      if (key > baseRow + 14) {
        this.snowRows.delete(key);
      }
    }

    if (!allowPlowing) return;

    // Scrape snow directly under the front plow blade!
    const bladeZ = t.z - 2.95;
    const bladeRow = Math.floor(bladeZ / ROW_LEN);
    const bladeHalfW = t.boosting ? 2.15 : 1.85;
    let scrapedTotal = 0;

    for (let r = bladeRow - 1; r <= bladeRow + 1; r++) {
      const row = this.snowRows.get(r);
      if (!row) continue;
      const cellW = (ROAD_HALF_W * 2) / SNOW_COLS;
      for (let c = 0; c < SNOW_COLS; c++) {
        const cellX = -ROAD_HALF_W + (c + 0.5) * cellW;
        if (Math.abs(cellX - t.x) <= bladeHalfW) {
          const depth = row[c];
          if (depth > 0.04) {
            const removed = depth - 0.02;
            row[c] = 0.02;
            scrapedTotal += removed;
          }
        }
      }
    }

    t.plowingNow = lerp(t.plowingNow, clamp(scrapedTotal * 1.4, 0, 1.3), clamp(dt * 12, 0, 1));

    if (scrapedTotal > 0.02) {
      // Steady small points for plowing snow!
      this.snowPlowedTons += scrapedTotal * 0.16;
      this.snowScoreAccum += scrapedTotal * (t.boosting ? 14 : 9);
      if (this.snowScoreAccum >= 1) {
        const pts = Math.floor(this.snowScoreAccum);
        this.snowScoreAccum -= pts;
        this.score += pts;
      }

      // Throw 3D snow chunks outward off the angled plow blade!
      const throwDir = t.vx > 0.8 ? 1 : t.vx < -0.8 ? -1 : t.x >= 0 ? 1 : -1;
      const chunkCount = Math.min(6, Math.ceil(scrapedTotal * 3));
      this._spawnSnowSpray(t.x + throwDir * 1.5, bladeZ, throwDir, chunkCount);

      // Launch a physical Snow Wave plume into the yard when plowing near a curb or boosting!
      const nearCurb = Math.abs(t.x) > 2.2 || t.boosting || Math.abs(t.vx) > 5.0;
      if (nearCurb && t.snowWaveCooldown <= 0) {
        const waveSide = Math.abs(t.x) > 1.5 ? Math.sign(t.x) : throwDir;
        t.snowWaveCooldown = t.boosting ? 0.08 : 0.13;
        this.snowWaves.push({
          x: t.x + waveSide * 1.6,
          y: 0.65,
          z: bladeZ,
          vx: waveSide * (12.5 + Math.abs(t.vx) * 0.45 + (t.boosting ? 6.5 : 0)),
          vy: 3.4 + (t.boosting ? 1.5 : 0),
          vz: -t.speed * 0.45,
          life: 0.72,
          radius: t.boosting ? 1.55 : 1.2,
          side: waveSide,
        });
      }
    }
  }

  _spawnSnowSpray(x, z, sideDir, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.6,
        y: 0.45 + Math.random() * 0.45,
        z: z + (Math.random() - 0.5) * 0.6,
        vx: sideDir * (5.5 + Math.random() * 7.5),
        vy: 3.2 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 4 - this.truck.speed * 0.2,
        size: 0.22 + Math.random() * 0.28,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 14,
        color: [0.95, 0.98, 1.0],
      });
    }
  }

  _updateMailboxes(dt) {
    const t = this.truck;
    const bladeZ = t.z - 2.85;
    const bladeHalfW = 1.9;

    for (const m of this.mailboxes) {
      if (m.state === "flying") {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.vy -= 22 * dt;
        m.rx += m.vrx * dt;
        m.ry += m.vry * dt;
        m.rz += m.vrz * dt;
        if (m.y < 0.2) {
          m.y = 0.2;
          m.vy = Math.abs(m.vy) * 0.38;
          m.vx *= 0.72;
          m.vz *= 0.72;
        }
        continue;
      }

      if (m.wobble > 0) {
        m.wobble = Math.max(0, m.wobble - dt * 4);
      }

      if (m.state !== "standing") continue;

      // Check collision with plow blade & front fenders
      const dz = Math.abs(m.z - bladeZ);
      const hitW = m.type === "postbox" ? 0.75 : 0.48;
      const dx = Math.abs(m.x - t.x);

      if (dz < 1.55 && dx < bladeHalfW + hitW) {
        if (m.type === "reinforced") {
          // REINFORCED MAILBOX: Damages plow, resets combo, sparks fly!
          m.state = "hitReinforced";
          m.wobble = 1.0;

          const dmg = 22;
          t.hp = Math.max(0, t.hp - dmg);
          t.hitFlash = 1.0;
          this.damageFlash = 1.0;
          t.speed = Math.max(10, t.speed * 0.55);
          t.vx = -m.side * 10.5;
          if (this.touchInput.slideActive) {
            this.touchInput.slideTargetX = clamp(t.x - m.side * 1.4, -TRUCK_MAX_X, TRUCK_MAX_X);
          }
          this.combo = 1;
          this.comboTimer = 0;
          this.cam.shake = 0.85;

          this.audio.playReinforcedHit();
          this._spawnPopup(m.x, 2.8, m.z, `REINFORCED! -${dmg} HP`, "#ff4d5a", 1.35);

          // Metal spark burst!
          for (let i = 0; i < 18; i++) {
            this.particles.push({
              x: m.x,
              y: 1.2 + Math.random() * 0.5,
              z: m.z,
              vx: (Math.random() - 0.5) * 14,
              vy: 4 + Math.random() * 8,
              vz: (Math.random() - 0.5) * 12,
              size: 0.14 + Math.random() * 0.14,
              life: 0.45 + Math.random() * 0.3,
              maxLife: 0.75,
              gravity: 16,
              color: Math.random() < 0.5 ? [1.0, 0.85, 0.2] : [1.0, 0.4, 0.1],
            });
          }

          if (t.hp <= 0) {
            this._triggerGameOver();
            return;
          }
        } else {
          // DESTRUCTIBLE MAILBOX: Launch it flying + award juicy points!
          m.state = "flying";
          const launchDir = m.side;
          const speedBoost = 1 + t.speed * 0.035;
          m.vx = launchDir * (10 + Math.random() * 7) + t.vx * 0.5;
          m.vy = (m.type === "postbox" ? 9.5 : 13.5) * speedBoost;
          m.vz = -t.speed * (0.85 + Math.random() * 0.35);
          m.vrx = (Math.random() - 0.5) * 14;
          m.vry = launchDir * (8 + Math.random() * 7);
          m.vrz = -launchDir * (10 + Math.random() * 8);

          const earned = m.points * this.combo;
          this.score += earned;
          this.mailboxesHit++;
          this.combo = Math.min(8, this.combo + 1);
          this.comboTimer = 4.2;
          this.cam.shake = Math.max(this.cam.shake, m.type === "postbox" ? 0.52 : 0.28);

          this.audio.playMailboxHit(m.type, this.combo);

          const label =
            m.type === "postbox"
              ? `POST BOX! +${earned}`
              : m.type === "deluxe"
              ? `DELUXE! +${earned}`
              : `+${earned}`;
          const col =
            m.type === "postbox"
              ? "#ffe047"
              : m.type === "deluxe"
              ? "#7cf2ff"
              : "#ffffff";
          this._spawnPopup(m.x, 2.7, m.z, label, col, m.type === "postbox" ? 1.45 : 1.15);

          // Letters & wood splinters flying out!
          const pieces = m.type === "postbox" ? 18 : 11;
          for (let i = 0; i < pieces; i++) {
            const isLetter = i % 2 === 0;
            this.particles.push({
              x: m.x,
              y: 1.5,
              z: m.z,
              vx: launchDir * (3 + Math.random() * 9) + (Math.random() - 0.5) * 6,
              vy: 5 + Math.random() * 8,
              vz: -t.speed * 0.4 + (Math.random() - 0.5) * 6,
              size: isLetter ? 0.26 : 0.18,
              life: 0.75 + Math.random() * 0.55,
              maxLife: 1.3,
              gravity: isLetter ? 5.5 : 16,
              color: isLetter ? [0.98, 0.96, 0.9] : [0.62, 0.42, 0.24],
            });
          }
        }
      }
    }
  }

  _updateParkedCars(dt) {
    const t = this.truck;
    const truckMidZ = t.z - 1.1;

    for (const c of this.parkedCars) {
      if (c.buryPop > 0) {
        c.buryPop = Math.max(0, c.buryPop - dt * 2.8);
      }

      if (c.state === "thrown") {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        c.vy -= 21 * dt;
        c.rx += c.vrx * dt;
        c.ry += c.vry * dt;
        c.rz += c.vrz * dt;
        if (c.y < 0.25) {
          c.y = 0.25;
          c.vy = Math.abs(c.vy) * 0.34;
          c.vx *= 0.7;
          c.vz *= 0.7;
          c.vrx *= 0.65;
          c.vrz *= 0.65;
        }
        continue;
      }

      const dz = Math.abs(c.z - truckMidZ);
      const dx = Math.abs(c.x - t.x);

      // Direct collision: car gets thrown aside, plow suffers damage!
      if (dz < 3.05 && dx < 2.25) {
        c.state = "thrown";
        const throwDir = c.side;
        c.vx = throwDir * (14 + Math.random() * 5.5) + t.vx * 0.35;
        c.vy = 7.6 + Math.random() * 3.0;
        c.vz = -t.speed * (0.65 + Math.random() * 0.25);
        c.vrx = (Math.random() - 0.5) * 6;
        c.vry = throwDir * (4.5 + Math.random() * 4);
        c.vrz = -throwDir * (6.5 + Math.random() * 4.5);

        const dmg = 16;
        t.hp = Math.max(0, t.hp - dmg);
        t.hitFlash = 0.9;
        this.damageFlash = 0.85;
        t.speed = Math.max(10, t.speed * 0.64);
        t.vx = -c.side * 8.5;
        if (this.touchInput.slideActive) {
          this.touchInput.slideTargetX = clamp(t.x - c.side * 1.5, -TRUCK_MAX_X, TRUCK_MAX_X);
        }
        this.combo = 1;
        this.comboTimer = 0;
        this.cam.shake = Math.max(this.cam.shake, 0.68);

        this.audio.playCarHit();
        this._spawnPopup(c.x, 2.7, c.z, `CAR SMASH! -${dmg} HP`, "#ff5c6c", 1.3);

        // Metal sparks & snow burst
        for (let i = 0; i < 20; i++) {
          const isSpark = i % 2 === 0;
          this.particles.push({
            x: c.x + (Math.random() - 0.5) * 1.5,
            y: 0.9 + Math.random() * 0.8,
            z: c.z + (Math.random() - 0.5) * 2.0,
            vx: throwDir * (4 + Math.random() * 10) + (Math.random() - 0.5) * 8,
            vy: 4 + Math.random() * 8,
            vz: -t.speed * 0.3 + (Math.random() - 0.5) * 8,
            size: isSpark ? 0.16 : 0.28,
            life: 0.55 + Math.random() * 0.35,
            maxLife: 0.9,
            gravity: 16,
            color: isSpark ? [1.0, 0.78, 0.18] : [0.95, 0.98, 1.0],
          });
        }

        if (t.hp <= 0) {
          this._triggerGameOver();
          return;
        }
        continue;
      }

      // Close pass without hitting: plow piles snow right onto the illegally parked car for a bonus!
      if (c.state === "parked" && dz < 3.4 && dx >= 2.25 && dx < 4.75) {
        this._buryParkedCar(c);
      }
    }
  }

  _buryParkedCar(c) {
    if (c.state !== "parked") return;
    c.state = "buried";
    c.buryPop = 1.0;

    const pts = c.points * this.combo;
    this.score += pts;
    this.carsBuried++;
    this.snowPlowedTons += 0.6;
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 4.2;

    this.audio.playCarBuried();
    this._spawnPopup(c.x, 2.95, c.z, `BURIED CAR! +${pts}`, "#7cf2ff", 1.32);

    // Big cascade of snow arching off the plow onto the parked car!
    for (let i = 0; i < 22; i++) {
      this.particles.push({
        x: c.x - c.side * (0.4 + Math.random() * 1.2),
        y: 0.8 + Math.random() * 1.2,
        z: c.z + (Math.random() - 0.5) * 3.2,
        vx: c.side * (3.5 + Math.random() * 5.5),
        vy: 3.5 + Math.random() * 5.5,
        vz: (Math.random() - 0.5) * 4,
        size: 0.26 + Math.random() * 0.3,
        life: 0.65 + Math.random() * 0.3,
        maxLife: 0.95,
        gravity: 12,
        color: [0.96, 0.99, 1.0],
      });
    }
  }

  _updateDriftsAndRepairs(dt) {
    const t = this.truck;
    const bladeZ = t.z - 2.6;

    for (const d of this.snowDrifts) {
      if (d.hit) continue;
      if (Math.abs(d.z - bladeZ) < 1.6 && Math.abs(d.x - t.x) < 2.25) {
        d.hit = true;
        const pts = d.points * this.combo;
        this.score += pts;
        this.snowPlowedTons += 0.45;
        this.audio.playSnowDriftPop();
        this._spawnPopup(d.x, 1.8, d.z, `DRIFT! +${pts}`, "#a6ecff", 1.0);
        this._spawnSnowSpray(d.x, d.z, d.x >= t.x ? 1 : -1, 10);
      }
    }

    for (const r of this.repairs) {
      r.spin += dt * 2.8;
      if (r.collected) continue;
      if (Math.abs(r.z - t.z) < 2.4 && Math.abs(r.x - t.x) < 2.1) {
        r.collected = true;
        const heal = 25;
        t.hp = Math.min(100, t.hp + heal);
        t.boost = 100;
        this.audio.playRepair();
        this._spawnPopup(r.x, 2.1, r.z, `REPAIR +${heal} HP!`, "#52ff9b", 1.25);
      }
    }
  }

  _updateHomeowners(dt) {
    const t = this.truck;
    for (const h of this.homeowners) {
      h.bobPhase += dt * 7;
      if (h.jumpAnim > 0) h.jumpAnim = Math.max(0, h.jumpAnim - dt * 2.5);

      if (h.state === "retreating") {
        // Scurry comically back toward their front door!
        const dx = h.doorX - h.x;
        const dz = h.doorZ - h.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.7) {
          h.state = "inside";
        } else {
          const runSpeed = 8.2;
          h.x += (dx / dist) * runSpeed * dt;
          h.z += (dz / dist) * runSpeed * dt;
        }
        continue;
      }

      if (h.state !== "angry") continue;

      // Throw snowballs when the truck approaches within range!
      const aheadDist = t.z - h.z; // positive while homeowner is ahead of truck
      if (aheadDist > 9 && aheadDist < 48) {
        h.throwCooldown -= dt;
        if (h.throwCooldown <= 0) {
          h.throwCooldown = clamp(1.7 - this.stage * 0.1, 0.85, 1.7);
          h.jumpAnim = 0.5;
          this._throwSnowball(h);
        }
      }
    }
  }

  _throwSnowball(h) {
    const t = this.truck;
    const flightTime = clamp((t.z - h.z) / (t.speed + 16), 0.48, 0.92);
    // Lead the snowplow slightly (fair & dodgeable!)
    const targetX = clamp(t.x + t.vx * 0.22, -4.8, 4.8);
    const targetZ = t.z - t.speed * flightTime;

    const startX = h.x - h.side * 0.5;
    const startY = 1.9;
    const startZ = h.z;

    const gravity = 15.0;
    const vx = (targetX - startX) / flightTime;
    const vz = (targetZ - startZ) / flightTime;
    const vy = (1.2 - startY + 0.5 * gravity * flightTime * flightTime) / flightTime;

    this.snowballs.push({
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      gravity,
      life: flightTime + 0.55,
    });
    this.audio.playSnowballThrow();
  }

  _updateSnowWaves(dt) {
    for (let i = this.snowWaves.length - 1; i >= 0; i--) {
      const w = this.snowWaves[i];
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z += w.vz * dt;
      w.vy -= 9.5 * dt;
      if (w.y < 0.35) w.y = 0.35;
      w.life -= dt;
      w.radius += dt * 1.4;

      // Check if snow wave splashes an Angry Homeowner!
      for (const h of this.homeowners) {
        if (h.state !== "angry") continue;
        const dx = w.x - h.x;
        const dz = w.z - h.z;
        if (dx * dx + dz * dz < (w.radius + 1.15) * (w.radius + 1.15)) {
          h.state = "retreating";
          const pts = h.points * this.combo;
          this.score += pts;
          this.homeownersSnowed++;
          this.combo = Math.min(8, this.combo + 1);
          this.comboTimer = 4.2;

          this.audio.playHomeownerSnowed();
          this._spawnPopup(h.x, 3.0, h.z, `SNOWED IN! +${pts}`, "#7cf2ff", 1.3);

          // Big comical snow poof covering the homeowner (harmlessly!)
          for (let p = 0; p < 16; p++) {
            this.particles.push({
              x: h.x + (Math.random() - 0.5) * 0.8,
              y: 1.0 + Math.random() * 1.2,
              z: h.z + (Math.random() - 0.5) * 0.8,
              vx: h.side * (2 + Math.random() * 4) + (Math.random() - 0.5) * 4,
              vy: 2 + Math.random() * 5,
              vz: (Math.random() - 0.5) * 4,
              size: 0.28 + Math.random() * 0.25,
              life: 0.65,
              maxLife: 0.65,
              gravity: 10,
              color: [0.96, 0.99, 1.0],
            });
          }
        }
      }

      // Check if snow wave buries an illegally parked car!
      for (const c of this.parkedCars) {
        if (c.state !== "parked") continue;
        const dx = w.x - c.x;
        const dz = w.z - c.z;
        if (dx * dx + dz * dz < (w.radius + 1.9) * (w.radius + 1.9)) {
          this._buryParkedCar(c);
        }
      }

      if (w.life <= 0) {
        this.snowWaves.splice(i, 1);
      }
    }
  }

  _updateSnowballs(dt) {
    const t = this.truck;
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const s = this.snowballs[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy -= s.gravity * dt;
      s.life -= dt;

      // Hit truck cab/windshield!
      const dx = Math.abs(s.x - t.x);
      const dz = Math.abs(s.z - (t.z - 0.5));
      if (dx < 1.35 && dz < 2.2 && s.y > 0.3 && s.y < 2.8) {
        this.snowballs.splice(i, 1);
        this.audio.playSnowballSplat();
        this.cam.shake = Math.max(this.cam.shake, 0.25);
        t.hp = Math.max(0, t.hp - 5);
        t.vx += (Math.random() < 0.5 ? -1 : 1) * 3.2;

        // Add comical windshield snowball splat!
        this.splats.push({
          x: 0.2 + Math.random() * 0.6,
          y: 0.18 + Math.random() * 0.52,
          r: 42 + Math.random() * 34,
          life: 2.6,
          maxLife: 2.6,
          seed: Math.random() * 100,
        });
        this._spawnPopup(t.x, 3.0, t.z - 1, "SPLAT! -5 HP", "#e0f7ff", 1.0);
        this._spawnSnowSpray(s.x, s.z, Math.sign(s.vx) || 1, 8);

        if (t.hp <= 0) {
          this._triggerGameOver();
          return;
        }
        continue;
      }

      if (s.y <= 0.1 || s.life <= 0) {
        this._spawnSnowSpray(s.x, s.z, 1, 4);
        this.snowballs.splice(i, 1);
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= p.gravity * dt;
      p.life -= dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.25;
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _updatePopupsAndSplats(dt) {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y += dt * 2.2;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.splats.length - 1; i >= 0; i--) {
      const s = this.splats[i];
      s.life -= dt;
      s.y += dt * 0.015; // Slowly slides down the windshield!
      if (s.life <= 0) this.splats.splice(i, 1);
    }
  }

  _spawnPopup(x, y, z, text, color, scale = 1) {
    this.popups.push({ x, y, z, text, color, scale, life: 1.15, maxLife: 1.15 });
  }

  _cleanupBehind() {
    const cutZ = this.truck.z + 20;
    this.mailboxes = this.mailboxes.filter((m) => m.z < cutZ && m.y > -20);
    this.parkedCars = this.parkedCars.filter((c) => c.z < cutZ + 4 && c.y > -20);
    this.homeowners = this.homeowners.filter((h) => h.z < cutZ && h.state !== "inside");
    this.snowDrifts = this.snowDrifts.filter((d) => d.z < cutZ && !d.hit);
    this.repairs = this.repairs.filter((r) => r.z < cutZ && !r.collected);
    this.scenery = this.scenery.filter((s) => s.z < cutZ + 12);
  }

  _updateCamera(dt) {
    const t = this.truck;
    const targetX = t.x * 0.64;
    const targetY = t.boosting ? 5.95 : 6.45;
    const targetZ = t.z + (t.boosting ? 11.1 : 10.1);

    this.cam.x = lerp(this.cam.x, targetX, clamp(dt * 8, 0, 1));
    this.cam.y = lerp(this.cam.y, targetY, clamp(dt * 6, 0, 1));
    this.cam.z = lerp(this.cam.z, targetZ, clamp(dt * 12, 0, 1));

    if (this.cam.shake > 0) {
      this.cam.shake = Math.max(0, this.cam.shake - dt * 2.4);
    }
  }

  _updateFlakes(dt) {
    const wind = this.currentLighting.windX;
    const w = this.overlayCanvas.clientWidth || 1280;
    const h = this.overlayCanvas.clientHeight || 720;
    const count = this.currentLighting.flakeCount;
    for (let i = 0; i < count; i++) {
      const f = this.flakes[i];
      f.y += f.speed * dt * (1.1 + this.truck.speed * 0.025);
      f.x += ((wind * dt) / w) + Math.sin(this.time * 2.4 + f.phase) * dt * 0.03;
      if (f.y > 1.04) {
        f.y = -0.04;
        f.x = Math.random();
      }
      if (f.x > 1.04) f.x -= 1.08;
      if (f.x < -0.04) f.x += 1.08;
    }
    void h;
  }

  _triggerGameOver() {
    this.state = "gameover";
    this.clearInputs();
    this.audio.updateContinuous(0, 0, false, false);
    this.audio.stopMusic();
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem("angrySnowplowBest", String(this.bestScore));
    }
    this.ui.showGameOver({
      score: this.score,
      best: this.bestScore,
      mailboxes: this.mailboxesHit,
      homeowners: this.homeownersSnowed,
      carsBuried: this.carsBuried,
      snow: this.snowPlowedTons.toFixed(1),
      stage: this.stage,
    });
  }

  _syncHud(force) {
    const activeWeather = WEATHERS[this.nextWeatherIdx];
    this.ui.updateHud({
      score: this.score,
      combo: this.combo,
      snowTons: this.snowPlowedTons.toFixed(1),
      stage: this.stage,
      weatherIcon: activeWeather.icon,
      weatherName: activeWeather.name,
      snowDepthPct: Math.round(this.avgRoadSnow * 100),
      hp: Math.round(this.truck.hp),
      boost: Math.round(this.truck.boost),
      force,
    });
  }

  // ==================== 3D & 2D RENDERING ====================

  render() {
    const shakeAmt = this.cam.shake * 0.42;
    const sx = (Math.random() - 0.5) * shakeAmt;
    const sy = (Math.random() - 0.5) * shakeAmt;

    const camera = {
      eye: [this.cam.x + sx, this.cam.y + sy, this.cam.z],
      target: [this.truck.x * 0.58, 1.35, this.truck.z - 12.5],
      up: [this.truck.roll * -0.18, 1, 0],
      fovRad: ((this.truck.boosting ? 60 : 54) * Math.PI) / 180,
    };

    const lighting = {
      ...this.currentLighting,
      headlightPos: [this.truck.x, 1.15, this.truck.z - 2.6],
    };

    this.renderer.beginFrame(camera, lighting);

    // 1. Dynamic 3D road, center lane markings, accumulating snow surface, & outer snowfields
    this._renderRoadAndSnow();

    // 2. Scenery (houses, pines, streetlights, yard fences, snowmen)
    for (const s of this.scenery) {
      composeTRS(this.tmpMat, s.x, s.y, s.z, 0, s.ry, 0, s.scale, s.scale, s.scale);
      this.renderer.drawMesh(this.models[s.mesh], this.tmpMat, s.tint);
    }

    // 3. Snowdrifts on road
    for (const d of this.snowDrifts) {
      if (d.hit) continue;
      composeTRS(this.tmpMat, d.x, 0, d.z, 0, 0, 0, d.scale, d.scale, d.scale);
      this.renderer.drawMesh(this.models.snowDrift, this.tmpMat);
    }

    // 4. Repair crates
    for (const r of this.repairs) {
      if (r.collected) continue;
      const bob = Math.sin(this.time * 4 + r.z) * 0.18;
      composeTRS(this.tmpMat, r.x, 0.25 + bob, r.z, 0, r.spin, 0, 1, 1, 1);
      this.renderer.drawMesh(this.models.repairCrate, this.tmpMat);
    }

    // 5. Mailboxes
    for (const m of this.mailboxes) {
      const meshName =
        m.type === "postbox"
          ? "mailboxPostbox"
          : m.type === "deluxe"
          ? "mailboxDeluxe"
          : m.type === "reinforced"
          ? "mailboxReinforced"
          : "mailboxNormal";
      const wob = m.wobble > 0 ? Math.sin(this.time * 45) * m.wobble * 0.16 : 0;
      composeTRS(this.tmpMat, m.x, m.y, m.z, m.rx, m.ry, m.rz + wob, 1, 1, 1);
      this.renderer.drawMesh(this.models[meshName], this.tmpMat, m.tint, m.wobble * 0.45);
    }

    // 5b. Illegally Parked Cars (normal, snow-buried, or tossed flying!)
    for (const c of this.parkedCars) {
      const isBuried = c.state === "buried";
      const mesh = isBuried ? this.models.parkedCarBuried : this.models.parkedCar;
      const popScale = c.buryPop > 0 ? 1 + Math.sin(c.buryPop * Math.PI) * 0.16 : 1;
      composeTRS(
        this.tmpMat,
        c.x,
        c.y,
        c.z,
        c.rx,
        c.ry,
        c.rz,
        popScale,
        popScale,
        popScale
      );
      this.renderer.drawMesh(mesh, this.tmpMat, isBuried ? [1, 1, 1] : c.tint, c.buryPop * 0.3);
    }

    // 6. Angry Homeowners
    for (const h of this.homeowners) {
      if (h.state === "inside") continue;
      const retreating = h.state === "retreating";
      const mesh = retreating ? this.models.homeownerSnowed : this.models.homeowner;
      const hop = retreating
        ? Math.abs(Math.sin(h.bobPhase * 2.2)) * 0.28
        : Math.sin(h.jumpAnim * Math.PI) * 0.55;
      // Face toward the road when angry, or face toward front door when retreating!
      const faceRoadAngle = h.side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const rotY = retreating ? faceRoadAngle + Math.PI : faceRoadAngle;
      composeTRS(this.tmpMat, h.x, hop, h.z, 0, rotY, 0, 1.05, 1.05, 1.05);
      this.renderer.drawMesh(mesh, this.tmpMat, retreating ? [1, 1, 1] : h.tint);
    }

    // 7. Snowballs in flight
    for (const s of this.snowballs) {
      composeTRS(this.tmpMat, s.x, s.y, s.z, 0, 0, 0, 1.15, 1.15, 1.15);
      this.renderer.drawMesh(this.models.snowball, this.tmpMat);
    }

    // 8. Plowed Snow Wave plumes flying into yards
    for (const w of this.snowWaves) {
      const sc = w.radius * (0.6 + w.life * 0.6);
      composeTRS(this.tmpMat, w.x, w.y, w.z, 0, this.time * 6, 0, sc * 0.85, sc * 0.52, sc * 0.95);
      this.renderer.drawMesh(this.models.snowDrift, this.tmpMat, [0.95, 0.99, 1.0]);
    }

    // 9. Angry Snowplow Truck (shadow + body + angled blade + 4 spinning wheels + flashing roof beacon)
    this._renderTruck();

    // 10. 3D Particles (snow spray, sparks, letters, wood splinters, exhaust)
    for (const p of this.particles) {
      const s = p.size * clamp(p.life / p.maxLife, 0.2, 1);
      composeTRS(this.tmpMat, p.x, p.y, p.z, p.life * 7, p.life * 5, 0, s, s, s);
      this.renderer.drawMesh(this.models.cube, this.tmpMat, p.color);
    }

    // Flush 3D software pass if in Canvas 2D fallback mode
    this.renderer.endFrame();

    // 11. 2D Overlay: Hovering 3D-projected point icons, falling snow, windshield splats, popups
    this._renderOverlay2D();
  }

  _renderTruck() {
    const t = this.truck;
    const bounce = Math.sin(this.time * 24) * 0.025 + (t.boosting ? Math.sin(this.time * 42) * 0.03 : 0);

    // Shadow under truck
    composeTRS(this.tmpMat, t.x, 0.03, t.z, 0, t.yaw, 0, 1.5, 1, 2.8);
    this.renderer.drawMesh(this.models.shadow, this.tmpMat);

    // Main truck body
    composeTRS(this.tmpMat, t.x, bounce, t.z, t.pitch, t.yaw, t.roll, 1, 1, 1);
    this.renderer.drawMesh(this.models.truckBody, this.tmpMat, [1, 1, 1], t.hitFlash * 0.75);

    // Rotating amber roof beacon
    const sinY = Math.sin(t.yaw);
    const cosY = Math.cos(t.yaw);
    const beaconPulse = 0.7 + 0.3 * Math.sin(this.time * 18);
    composeTRS(
      this.tmpMat,
      t.x - sinY * 0.9,
      2.28 + bounce,
      t.z - cosY * 0.9,
      t.pitch,
      this.time * 10,
      t.roll,
      1,
      1,
      1
    );
    this.renderer.drawMesh(this.models.beacon, this.tmpMat, [1.0, 0.75 * beaconPulse + 0.25, 0.2]);

    // Angled Snowplow Blade mounted in front of truck!
    const bladeOffsetZ = -2.88;
    const bx = t.x + sinY * bladeOffsetZ;
    const bz = t.z + cosY * bladeOffsetZ;
    composeTRS(
      this.tmpMat,
      bx,
      0.04 + bounce * 0.5,
      bz,
      t.pitch * 0.5,
      t.yaw + t.bladeAngle,
      t.roll * 0.5,
      1,
      1,
      1
    );
    this.renderer.drawMesh(this.models.plowBlade, this.tmpMat, [1, 1, 1], t.hitFlash * 0.85);

    // 4 Spinning Wheels
    const wheelOffsets = [
      [-1.02, 0.48, -1.45, true],
      [1.02, 0.48, -1.45, true],
      [-1.02, 0.48, 1.28, false],
      [1.02, 0.48, 1.28, false],
    ];
    for (const [ox, oy, oz, isFront] of wheelOffsets) {
      const wx = t.x + ox * cosY + oz * sinY;
      const wz = t.z - ox * sinY + oz * cosY;
      composeTRS(
        this.tmpMat,
        wx,
        oy,
        wz,
        -t.wheelSpin,
        t.yaw + (isFront ? t.steerVisual : 0),
        0,
        1,
        1,
        1
      );
      this.renderer.drawMesh(this.models.wheel, this.tmpMat);
    }
  }

  _renderRoadAndSnow() {
    const buf = this.roadFloatBuf;
    let ptr = 0;

    const pushQuad = (x1, y1, z1, x2, y2, z2, x3, y3, z3, x4, y4, z4, r, g, b, mat = 0.05) => {
      // Flat upward normal (0, 1, 0) for crisp fast snow/road surface
      const nx = 0, ny = 1, nz = 0;
      buf[ptr++] = x1; buf[ptr++] = y1; buf[ptr++] = z1; buf[ptr++] = nx; buf[ptr++] = ny; buf[ptr++] = nz; buf[ptr++] = r; buf[ptr++] = g; buf[ptr++] = b; buf[ptr++] = mat;
      buf[ptr++] = x2; buf[ptr++] = y2; buf[ptr++] = z2; buf[ptr++] = nx; buf[ptr++] = ny; buf[ptr++] = nz; buf[ptr++] = r; buf[ptr++] = g; buf[ptr++] = b; buf[ptr++] = mat;
      buf[ptr++] = x3; buf[ptr++] = y3; buf[ptr++] = z3; buf[ptr++] = nx; buf[ptr++] = ny; buf[ptr++] = nz; buf[ptr++] = r; buf[ptr++] = g; buf[ptr++] = b; buf[ptr++] = mat;

      buf[ptr++] = x1; buf[ptr++] = y1; buf[ptr++] = z1; buf[ptr++] = nx; buf[ptr++] = ny; buf[ptr++] = nz; buf[ptr++] = r; buf[ptr++] = g; buf[ptr++] = b; buf[ptr++] = mat;
      buf[ptr++] = x3; buf[ptr++] = y3; buf[ptr++] = z3; buf[ptr++] = nx; buf[ptr++] = ny; buf[ptr++] = nz; buf[ptr++] = r; buf[ptr++] = g; buf[ptr++] = b; buf[ptr++] = mat;
      buf[ptr++] = x4; buf[ptr++] = y4; buf[ptr++] = z4; buf[ptr++] = nx; buf[ptr++] = ny; buf[ptr++] = nz; buf[ptr++] = r; buf[ptr++] = g; buf[ptr++] = b; buf[ptr++] = mat;
    };

    const baseRow = Math.floor(this.truck.z / ROW_LEN);

    // Outer winter snowbanks & curbs in 4-row (8m) strips for clean near-clipping & smooth fog
    for (let r = baseRow + 4; r >= baseRow - SNOW_ROWS + 4; r -= 4) {
      const szNear = (r + 1) * ROW_LEN;
      const szFar = (r - 3) * ROW_LEN;
      pushQuad(-52, 0.06, szNear, -ROAD_HALF_W - 0.35, 0.06, szNear, -ROAD_HALF_W - 0.35, 0.06, szFar, -52, 0.06, szFar, 0.9, 0.94, 0.99, 0.08);
      pushQuad(ROAD_HALF_W + 0.35, 0.06, szNear, 52, 0.06, szNear, 52, 0.06, szFar, ROAD_HALF_W + 0.35, 0.06, szFar, 0.9, 0.94, 0.99, 0.08);
      pushQuad(-ROAD_HALF_W - 0.35, 0.14, szNear, -ROAD_HALF_W, 0.14, szNear, -ROAD_HALF_W, 0.14, szFar, -ROAD_HALF_W - 0.35, 0.14, szFar, 0.72, 0.78, 0.86, 0.1);
      pushQuad(ROAD_HALF_W, 0.14, szNear, ROAD_HALF_W + 0.35, 0.14, szNear, ROAD_HALF_W + 0.35, 0.14, szFar, ROAD_HALF_W, 0.14, szFar, 0.72, 0.78, 0.86, 0.1);
    }

    // Per-row road asphalt + dynamic accumulating 3D snow cells!
    const cellW = (ROAD_HALF_W * 2) / SNOW_COLS;
    for (let r = baseRow + 7; r >= baseRow - SNOW_ROWS + 1; r--) {
      const row = this.snowRows.get(r);
      if (!row) continue;
      const z0 = (r + 1) * ROW_LEN;
      const z1 = r * ROW_LEN;

      for (let c = 0; c < SNOW_COLS; c++) {
        const x0 = -ROAD_HALF_W + c * cellW;
        const x1 = x0 + cellW;
        const depth = row[c]; // 0.02 = scraped asphalt, 1.0 = deep white snow!

        // Blend dark wet winter asphalt -> frosty slush -> deep crisp snow
        const t = clamp((depth - 0.03) / 0.55, 0, 1);
        const cr = lerp(0.17, 0.93, t);
        const cg = lerp(0.2, 0.96, t);
        const cb = lerp(0.26, 1.0, t);
        const y = depth > 0.05 ? 0.03 + depth * 0.22 : 0.0;
        const spec = depth < 0.08 ? 0.35 : 0.08;

        pushQuad(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1, cr, cg, cb, spec);
      }

      // Dashed yellow center road stripe (peeks cleanly through plowed snow!)
      if ((r & 3) < 2) {
        const midSnow = (row[4] + row[5]) * 0.5;
        if (midSnow < 0.38) {
          const yStripe = 0.035 + midSnow * 0.22;
          pushQuad(-0.14, yStripe, z0 - 0.15, 0.14, yStripe, z0 - 0.15, 0.14, yStripe, z1 + 0.15, -0.14, yStripe, z1 + 0.15, 0.95, 0.78, 0.18, 0.1);
        }
      }
    }

    this.renderer.drawDynamic(buf, ptr / 10);
  }

  _renderOverlay2D() {
    const canvas = this.overlayCanvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 1;
    const cssH = canvas.clientHeight || 1;
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = this.ctx2d;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // 1. Falling weather snow flakes / blizzard streaks
    const flakeCount = this.currentLighting.flakeCount;
    const wind = this.currentLighting.windX;
    ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
    ctx.strokeStyle = "rgba(235, 246, 255, 0.65)";
    for (let i = 0; i < flakeCount; i++) {
      const f = this.flakes[i];
      const fx = f.x * cssW;
      const fy = f.y * cssH;
      if (wind > 130) {
        ctx.lineWidth = f.r * 0.75;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx - wind * 0.045, fy - 7);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.state !== "title") {
      // 2. Hovering 3D-projected point value icons above mailboxes, snowdrifts, repairs & homeowners!
      this._drawHoverBadges(ctx, cssW, cssH);

      // 3. Floating score / feedback popups
      for (const p of this.popups) {
        const proj = this.renderer.project(p.x, p.y, p.z, cssW, cssH);
        if (!proj) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${Math.round(20 * p.scale)}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(10, 18, 30, 0.85)";
        ctx.strokeText(p.text, proj.x, proj.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, proj.x, proj.y);
        ctx.restore();
      }

      // 4. Windshield Snowball Splats
      for (const s of this.splats) {
        const alpha = clamp(s.life / 1.1, 0, 0.92);
        const cx = s.x * cssW;
        const cy = s.y * cssH;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#f2f9ff";
        ctx.shadowColor = "rgba(35, 70, 110, 0.35)";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        const lobes = 9;
        for (let k = 0; k <= lobes; k++) {
          const ang = (k / lobes) * Math.PI * 2;
          const rad = s.r * (0.68 + 0.38 * Math.sin(ang * 3 + s.seed));
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 5. Damage red edge vignette flash
      if (this.damageFlash > 0) {
        const grad = ctx.createRadialGradient(
          cssW * 0.5,
          cssH * 0.5,
          cssW * 0.25,
          cssW * 0.5,
          cssH * 0.5,
          cssW * 0.65
        );
        grad.addColorStop(0, "rgba(255, 30, 45, 0)");
        grad.addColorStop(1, `rgba(255, 30, 45, ${this.damageFlash * 0.55})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cssW, cssH);
      }
    }
  }

  _drawHoverBadges(ctx, cssW, cssH) {
    const drawBadge = (worldX, worldY, worldZ, icon, label, bg, border, textCol) => {
      const proj = this.renderer.project(worldX, worldY, worldZ, cssW, cssH);
      if (!proj || proj.depth > 76 || proj.depth < 3.5) return;
      const scale = clamp(24 / proj.depth, 0.56, 1.12);
      const bob = Math.sin(this.time * 4.5 + worldZ * 0.5) * 4 * scale;
      const x = proj.x;
      const y = proj.y + bob;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      const fullText = `${icon} ${label}`;
      const tw = ctx.measureText(fullText).width;
      const pw = tw + 16;
      const ph = 24;

      // Pill background
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 2;
      this._roundRect(ctx, -pw / 2, -ph / 2, pw, ph, 12);
      ctx.fill();
      ctx.stroke();

      // Little downward pointer
      ctx.beginPath();
      ctx.moveTo(-5, ph / 2 - 1);
      ctx.lineTo(5, ph / 2 - 1);
      ctx.lineTo(0, ph / 2 + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = textCol;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fullText, 0, 0.5);
      ctx.restore();
    };

    // Mailboxes (note: reinforced mailboxes display a normal-looking point badge with only a super-subtle steel rim!)
    for (const m of this.mailboxes) {
      if (m.state !== "standing") continue;
      if (m.z > this.truck.z + 2 || m.z < this.truck.z - 72) continue;

      if (m.type === "postbox") {
        drawBadge(m.x, 3.05, m.z, "📮", `+${m.points}`, "rgba(24, 52, 120, 0.92)", "#ffd447", "#ffe97a");
      } else if (m.type === "deluxe") {
        drawBadge(m.x, 2.75, m.z, "✨", `+${m.points}`, "rgba(16, 62, 82, 0.9)", "#6de8ff", "#e8fbff");
      } else if (m.type === "reinforced") {
        // Subtle: same "+50" mail badge, with a slightly cooler steel border if you look closely!
        drawBadge(m.x, 2.58, m.z, "📬", `+${m.points}`, "rgba(22, 34, 48, 0.88)", "#9fb0c2", "#eef4fa");
      } else {
        drawBadge(m.x, 2.58, m.z, "📬", `+${m.points}`, "rgba(18, 36, 58, 0.88)", "#ffd25a", "#fff7d6");
      }
    }

    // Road snowdrifts
    for (const d of this.snowDrifts) {
      if (d.hit || d.z > this.truck.z + 1 || d.z < this.truck.z - 56) continue;
      drawBadge(d.x, 1.55, d.z, "❄️", `+${d.points}`, "rgba(16, 48, 76, 0.82)", "#8be6ff", "#e8faff");
    }

    // Illegally Parked Cars (skim close to bury in snow for +200!)
    for (const c of this.parkedCars) {
      if (c.state !== "parked") continue;
      if (c.z > this.truck.z + 3 || c.z < this.truck.z - 72) continue;
      drawBadge(c.x, 2.6, c.z, "🚗❄️", `+${c.points}`, "rgba(24, 38, 66, 0.9)", "#6de8ff", "#ffffff");
    }

    // Angry Homeowners (snow-blast them back inside!)
    for (const h of this.homeowners) {
      if (h.state !== "angry") continue;
      if (h.z > this.truck.z + 4 || h.z < this.truck.z - 64) continue;
      drawBadge(h.x, 2.95, h.z, "🌊❄️", `+${h.points}`, "rgba(110, 26, 38, 0.88)", "#7ce4ff", "#ffffff");
    }

    // Repair Crates
    for (const r of this.repairs) {
      if (r.collected || r.z > this.truck.z + 1 || r.z < this.truck.z - 68) continue;
      drawBadge(r.x, 1.95, r.z, "🔧", "+25 HP", "rgba(14, 72, 42, 0.92)", "#58ff9f", "#d8ffe8");
    }
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
