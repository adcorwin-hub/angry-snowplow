import { AngrySnowplowGame } from "./game.js";

const el = (id) => document.getElementById(id);

const ui = {
  hud: el("hud"),
  controlsBar: el("controls-bar"),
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

  showScreen(mode) {
    this.screenTitle.classList.toggle("hidden", mode !== "title");
    this.screenPause.classList.toggle("hidden", mode !== "paused");
    this.screenGameover.classList.toggle("hidden", mode !== "gameover");
    const showHud = mode === "playing" || mode === "paused";
    this.hud.classList.toggle("hidden", !showHud);
    this.controlsBar.classList.toggle("hidden", mode !== "playing");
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
    el("go-snow").textContent = `${stats.snow} t`;
    el("go-stage").textContent = String(stats.stage);
    this.showScreen("gameover");
  },
};

const game = new AngrySnowplowGame(el("gl-canvas"), el("overlay-canvas"), ui);
game.startLoop();

// Expose for debugging/inspection if needed
window.__angrySnowplow = game;

// Button bindings
el("btn-start").addEventListener("click", () => game.startGame());
el("btn-resume").addEventListener("click", () => game.togglePause());
el("btn-restart-pause").addEventListener("click", () => game.startGame());
el("btn-play-again").addEventListener("click", () => game.startGame());
el("btn-pause").addEventListener("click", () => game.togglePause());
el("btn-audio").addEventListener("click", () => game.toggleAudio());

// Keyboard controls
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
  game.keys = {};
});
