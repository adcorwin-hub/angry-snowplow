import { AngrySnowplowGame } from "./game.js";

const el = (id) => document.getElementById(id);
const TRUCK_MAX_X = 5.65;

// Detect primary touch device (phones/tablets); also supports ?touch=1 preview and upgrades live on first touch
const forceTouchParam = new URLSearchParams(window.location.search).get("touch") === "1";
let touchEnabled =
  forceTouchParam ||
  Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);

let touchMode = localStorage.getItem("angrySnowplowTouchMode") === "buttons" ? "buttons" : "slide";
let currentScreenMode = "title";

const ui = {
  hud: el("hud"),
  controlsBar: el("controls-bar"),
  touchControls: el("touch-controls"),
  touchSlideZone: el("touch-slide-zone"),
  touchBtnZone: el("touch-btn-zone"),
  slidePuck: el("slide-puck"),
  titleTouchPicker: el("title-touch-picker"),
  pauseTouchPicker: el("pause-touch-picker"),
  previewDesktop: document.querySelector(".controls-preview-desktop"),
  previewTouch: document.querySelector(".controls-preview-touch"),

  screenTitle: el("screen-title"),
  screenPause: el("screen-pause"),
  screenGameover: el("screen-gameover"),

  score: el("hud-score"),
  comboPill: el("combo-pill"),
  combo: el("hud-combo"),
  snow: el("hud-snow"),
  stage: el("hud-stage"),
  weatherIcon: el("hud-weather-icon"),
  weather: el("hud-weather"),
  snowDepth: el("hud-snow-depth"),
  hpText: el("hud-hp-text"),
  hpFill: el("hud-hp-fill"),
  boostFill: el("hud-boost-fill"),
  btnAudio: el("btn-audio"),

  toast: el("toast-banner"),
  toastIcon: el("toast-icon"),
  toastText: el("toast-text"),
  toastTimer: null,

  syncTouchVisibility() {
    this.titleTouchPicker.classList.toggle("hidden", !touchEnabled);
    this.pauseTouchPicker.classList.toggle("hidden", !touchEnabled);
    if (this.previewDesktop) this.previewDesktop.classList.toggle("hidden", touchEnabled);
    if (this.previewTouch) this.previewTouch.classList.toggle("hidden", !touchEnabled);

    const playing = currentScreenMode === "playing";
    this.controlsBar.classList.toggle("hidden", !playing || touchEnabled);
    this.touchControls.classList.toggle("hidden", !playing || !touchEnabled);
    this.touchSlideZone.classList.toggle("hidden", touchMode !== "slide");
    this.touchBtnZone.classList.toggle("hidden", touchMode !== "buttons");

    document.querySelectorAll(".seg-btn[data-touch-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.touchMode === touchMode);
    });
  },

  showScreen(mode) {
    currentScreenMode = mode;
    this.screenTitle.classList.toggle("hidden", mode !== "title");
    this.screenPause.classList.toggle("hidden", mode !== "paused");
    this.screenGameover.classList.toggle("hidden", mode !== "gameover");
    const showHud = mode === "playing" || mode === "paused";
    this.hud.classList.toggle("hidden", !showHud);
    this.syncTouchVisibility();
    if (mode !== "playing") {
      resetTouchVisuals();
    }
  },

  updateHud(d) {
    this.score.textContent = d.score.toLocaleString();
    this.snow.textContent = `${d.snowTons} t`;
    this.stage.textContent = `STAGE ${d.stage}`;
    this.weatherIcon.textContent = d.weatherIcon;
    this.weather.textContent = d.weatherName;
    this.snowDepth.style.width = `${Math.max(8, Math.min(100, d.snowDepthPct))}%`;

    if (d.combo > 1) {
      this.comboPill.classList.remove("hidden");
      this.combo.textContent = `x${d.combo} COMBO!`;
    } else {
      this.comboPill.classList.add("hidden");
    }

    this.hpText.textContent = `${d.hp}%`;
    this.hpFill.style.width = `${d.hp}%`;
    if (d.hp > 55) {
      this.hpFill.style.background = "linear-gradient(90deg, #35d67c, #7cf59b)";
      this.hpText.style.color = "#46e08c";
    } else if (d.hp > 25) {
      this.hpFill.style.background = "linear-gradient(90deg, #ff9926, #ffd44d)";
      this.hpText.style.color = "#ffbe26";
    } else {
      this.hpFill.style.background = "linear-gradient(90deg, #ff2e43, #ff6b6b)";
      this.hpText.style.color = "#ff5c6c";
    }

    this.boostFill.style.width = `${d.boost}%`;
  },

  setMutedIcon(muted) {
    this.btnAudio.textContent = muted ? "🔇" : "🔊";
  },

  showToast(icon, text) {
    this.toastIcon.textContent = icon;
    this.toastText.textContent = text;
    this.toast.classList.remove("hidden");
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toast.classList.add("hidden");
    }, 3800);
  },

  showGameOver(stats) {
    el("go-score").textContent = stats.score.toLocaleString();
    el("go-best").textContent = stats.best.toLocaleString();
    el("go-mailboxes").textContent = String(stats.mailboxes);
    el("go-homeowners").textContent = String(stats.homeowners);
    const goCars = el("go-cars");
    if (goCars) goCars.textContent = String(stats.carsBuried || 0);
    el("go-snow").textContent = `${stats.snow} t`;
    el("go-stage").textContent = String(stats.stage);
    this.showScreen("gameover");
  },
};

const game = new AngrySnowplowGame(el("gl-canvas"), el("overlay-canvas"), ui);
game.startLoop();

// Expose for debugging/inspection if needed
window.__angrySnowplow = game;

function setTouchMode(mode) {
  touchMode = mode === "buttons" ? "buttons" : "slide";
  localStorage.setItem("angrySnowplowTouchMode", touchMode);
  game.touchInput.slideActive = false;
  game.touchInput.slideSpeedAxis = 0;
  game.touchInput.left = false;
  game.touchInput.right = false;
  game.touchInput.up = false;
  game.touchInput.down = false;
  resetTouchVisuals();
  ui.syncTouchVisibility();
}

function enableTouchUI() {
  if (!touchEnabled) {
    touchEnabled = true;
    ui.syncTouchVisibility();
  }
}

// Mode picker buttons on Title & Pause screens
document.querySelectorAll(".seg-btn[data-touch-mode]").forEach((btn) => {
  btn.addEventListener("click", () => setTouchMode(btn.dataset.touchMode));
});

// Button bindings
el("btn-start").addEventListener("click", () => game.startGame());
el("btn-resume").addEventListener("click", () => game.togglePause());
el("btn-restart-pause").addEventListener("click", () => game.startGame());
el("btn-play-again").addEventListener("click", () => game.startGame());
el("btn-pause").addEventListener("click", () => game.togglePause());
el("btn-audio").addEventListener("click", () => game.toggleAudio());

// Unlock Web Audio reliably on iOS Safari / Android Chrome first touch
window.addEventListener(
  "touchstart",
  () => {
    enableTouchUI();
    game.audio.init();
  },
  { passive: true }
);

// ==================== MULTI-TOUCH SLIDE-TO-STEER ====================
let activeSlidePointerId = null;
let slideStartX = 0;
let slideStartY = 0;
let slideStartTruckX = 0;

function updateSlidePuck(truckTargetX) {
  const pct = 50 + (truckTargetX / TRUCK_MAX_X) * 38;
  ui.slidePuck.style.left = `${Math.max(12, Math.min(88, pct))}%`;
}

function endSlide() {
  activeSlidePointerId = null;
  game.touchInput.slideActive = false;
  game.touchInput.slideSpeedAxis = 0;
  ui.touchSlideZone.classList.remove("dragging");
  ui.slidePuck.classList.add("hidden");
}

ui.touchSlideZone.addEventListener("pointerdown", (e) => {
  if (game.state !== "playing" || touchMode !== "slide") return;
  if (activeSlidePointerId !== null) return;
  if (e.pointerType === "touch") enableTouchUI();
  e.preventDefault();

  activeSlidePointerId = e.pointerId;
  slideStartX = e.clientX;
  slideStartY = e.clientY;
  slideStartTruckX = game.truck.x;

  game.touchInput.slideActive = true;
  game.touchInput.slideTargetX = slideStartTruckX;
  game.touchInput.slideSpeedAxis = 0;

  ui.touchSlideZone.classList.add("dragging");
  ui.slidePuck.classList.remove("hidden");
  updateSlidePuck(slideStartTruckX);

  try {
    ui.touchSlideZone.setPointerCapture(e.pointerId);
  } catch {
    // Ignore if synthetic pointer cannot be captured
  }
});

ui.touchSlideZone.addEventListener("pointermove", (e) => {
  if (e.pointerId !== activeSlidePointerId) return;
  e.preventDefault();

  // Dragging ~52% of screen width traverses the full road width (snappy on portrait & landscape)
  const dragSpanPx = Math.max(180, Math.min(420, window.innerWidth * 0.52));
  const dx = e.clientX - slideStartX;
  const worldPerPx = (TRUCK_MAX_X * 2) / dragSpanPx;
  const nextTarget = Math.max(
    -TRUCK_MAX_X,
    Math.min(TRUCK_MAX_X, slideStartTruckX + dx * worldPerPx)
  );
  game.touchInput.slideTargetX = nextTarget;

  // Vertical slide with a comfortable deadzone controls speed/brake
  const dy = slideStartY - e.clientY;
  const deadzone = 24;
  if (Math.abs(dy) <= deadzone) {
    game.touchInput.slideSpeedAxis = 0;
  } else {
    const sign = Math.sign(dy);
    game.touchInput.slideSpeedAxis = sign * Math.min(1, (Math.abs(dy) - deadzone) / 68);
  }

  updateSlidePuck(nextTarget);
});

ui.touchSlideZone.addEventListener("pointerup", (e) => {
  if (e.pointerId === activeSlidePointerId) endSlide();
});
ui.touchSlideZone.addEventListener("pointercancel", (e) => {
  if (e.pointerId === activeSlidePointerId) endSlide();
});
ui.touchSlideZone.addEventListener("lostpointercapture", (e) => {
  if (e.pointerId === activeSlidePointerId) endSlide();
});

// ==================== MULTI-TOUCH HOLD & ACTION BUTTONS ====================
const holdButtons = [];

function bindHoldButton(btnId, prop) {
  const btn = el(btnId);
  if (!btn) return;
  let pointerId = null;

  const release = () => {
    pointerId = null;
    game.touchInput[prop] = false;
    btn.classList.remove("active");
  };

  holdButtons.push(release);

  btn.addEventListener("pointerdown", (e) => {
    if (game.state !== "playing") return;
    if (e.pointerType === "touch") enableTouchUI();
    e.preventDefault();
    pointerId = e.pointerId;
    game.touchInput[prop] = true;
    btn.classList.add("active");
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  });

  btn.addEventListener("pointerup", (e) => {
    if (e.pointerId === pointerId) release();
  });
  btn.addEventListener("pointercancel", (e) => {
    if (e.pointerId === pointerId) release();
  });
  btn.addEventListener("lostpointercapture", (e) => {
    if (e.pointerId === pointerId) release();
  });
}

bindHoldButton("touch-left", "left");
bindHoldButton("touch-right", "right");
bindHoldButton("touch-up", "up");
bindHoldButton("touch-down", "down");
bindHoldButton("touch-turbo", "boost");

// Horn tap button
const hornBtn = el("touch-horn");
if (hornBtn) {
  hornBtn.addEventListener("pointerdown", (e) => {
    if (game.state !== "playing") return;
    if (e.pointerType === "touch") enableTouchUI();
    e.preventDefault();
    hornBtn.classList.add("active");
    game.audio.init();
    game.triggerHorn();
  });
  const clearHorn = () => hornBtn.classList.remove("active");
  hornBtn.addEventListener("pointerup", clearHorn);
  hornBtn.addEventListener("pointercancel", clearHorn);
  hornBtn.addEventListener("pointerleave", clearHorn);
}

function resetTouchVisuals() {
  endSlide();
  holdButtons.forEach((fn) => fn());
  if (hornBtn) hornBtn.classList.remove("active");
}

// ==================== DESKTOP KEYBOARD CONTROLS ====================
window.addEventListener("keydown", (e) => {
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)
  ) {
    e.preventDefault();
  }
  game.keys[e.code] = true;

  if (e.code === "Space") {
    if (game.state === "title" || game.state === "gameover") {
      game.startGame();
    } else if (game.state === "playing") {
      game.triggerHorn();
    }
  } else if (e.code === "KeyP" || e.code === "Escape") {
    if (game.state === "playing" || game.state === "paused") {
      game.togglePause();
    }
  } else if (e.code === "KeyM") {
    game.toggleAudio();
  }
});

window.addEventListener("keyup", (e) => {
  game.keys[e.code] = false;
});

window.addEventListener("blur", () => {
  game.clearInputs();
  resetTouchVisuals();
});

// Auto-pause cleanly when switching mobile apps or locking phone
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.state === "playing") {
    game.togglePause();
  }
});

// Initialize UI state
ui.syncTouchVisibility();
