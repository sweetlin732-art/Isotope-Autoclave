/* ==========================================================================
   G0790 – Isotope Autoclave (2D Simulation Engine)
   Beginner-friendly modular structure:
     1. Level Definitions & Simulation Constants
     2. DOM References & Web Audio Synthesizer
     3. Simulation State & Level Initialization
     4. Keyboard & Mouse Input (Buttons, Keys, and Canvas Clicks)
     5. Physics, Half-Life Decay & Sterilization Update Loop
     6. 2D HTML5 Canvas Rendering (Autoclave, Trays, Gauges, Decay Graph)
     7. Animation Loop & Startup
   ========================================================================== */

"use strict";

// --------------------------------------------------------------------------
// 1. LEVEL DEFINITIONS & SIMULATION CONSTANTS
// --------------------------------------------------------------------------
const LEVELS = {
  1: {
    id: 1,
    name: "Level 1 – Basic Autoclave Alignment",
    isotopeName: "Co-60 Sim",
    initialParticles: 64,
    targetTrays: 1,
    timeLimit: 60,      // 60-second timer for Level 1
    halfLife: 24,       // simulated half-life in seconds
    isotopePower: 5.3,  // auxiliary core heat output at 100% activity (steam sterilizes trays)
    bayCount: 1,        // 1 sealed tray bay
    pellets: 3,         // refuel pellets available
    steamBleed: 1.6,    // natural steam loss per second
    sterilizeRate: 9.0  // % per second (~11s hold in safe range)
  },
  2: {
    id: 2,
    name: "Level 2 – Advanced Autoclave Challenge",
    isotopeName: "Ir-192 Sim",
    initialParticles: 128,
    targetTrays: 4,
    timeLimit: 90,          // Tighter 90-second timer for Level 2
    speedBonusThreshold: 25,// Time-based bonus if >= 25s remaining
    halfLife: 18,           // Faster half-life decay
    isotopePower: 7.2,      // Hotter peak initially, decays faster
    bayCount: 2,            // Dual tray bays with complex alignment
    pellets: 4,
    steamBleed: 2.6,
    sterilizeRate: 10.5
  }
};

const OPTIMAL = {
  tempTarget: 128,
  tempMin: 121,
  tempMax: 135,
  tempOverheat: 145,
  tempShutdownLimit: 158,
  pressureMin: 160,
  pressureMax: 230,
  pressureWarn: 265,
  pressureMaxLimit: 300,
  tempMinLimit: 20,
  tempMaxLimit: 160,
  pressureMinLimit: 100
};

const STORAGE_KEY = "g0790_autoclave_sim_best";
const MUTE_STORAGE_KEY = "g0790_autoclave_sim_muted";

// Logical Canvas Dimensions (840x480 2D simulation viewport)
const CANVAS_WIDTH = 840;
const CANVAS_HEIGHT = 480;

// --------------------------------------------------------------------------
// 2. CANVAS SETUP, DOM REFERENCES & AUDIO SYNTHESIZER
// --------------------------------------------------------------------------
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

function initCanvas() {
  const rawDpr = typeof window !== "undefined" && Number.isFinite(window.devicePixelRatio)
    ? window.devicePixelRatio
    : 1;
  const dpr = Math.max(1, Math.min(2, rawDpr));
  canvas.width = Math.round(CANVAS_WIDTH * dpr);
  canvas.height = Math.round(CANVAS_HEIGHT * dpr);
  if (typeof ctx.setTransform === "function") {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

const ui = {
  levelSubtitle: document.getElementById("levelSubtitle"),
  levelValue: document.getElementById("levelValue"),
  traysValue: document.getElementById("traysValue"),
  timerCard: document.getElementById("timerCard"),
  timerValue: document.getElementById("timerValue"),
  scoreValue: document.getElementById("scoreValue"),
  comboValue: document.getElementById("comboValue"),
  bestScorePanel: document.getElementById("bestScorePanel"),
  soundBtn: document.getElementById("soundToggleBtn"),
  pauseBtn: document.getElementById("pauseBtn"),
  restartBtn: document.getElementById("restartBtn"),
  menuTopBtn: document.getElementById("menuTopBtn"),
  pelletCountText: document.getElementById("pelletCountText"),
  coachMessage: document.getElementById("coachMessage"),
  objectiveText: document.getElementById("objectiveText"),
  panelTempReadout: document.getElementById("panelTempReadout"),
  tempStateBadge: document.getElementById("tempStateBadge"),
  tempRangeFill: document.getElementById("tempRangeFill"),
  tempMarker: document.getElementById("tempMarker"),
  overheatBanner: document.getElementById("overheatBanner"),
  panelPressureReadout: document.getElementById("panelPressureReadout"),
  pressureStateBadge: document.getElementById("pressureStateBadge"),
  pressureRangeFill: document.getElementById("pressureRangeFill"),
  pressureMarker: document.getElementById("pressureMarker"),
  halfLifeCountdown: document.getElementById("halfLifeCountdown"),
  panelParticlesReadout: document.getElementById("panelParticlesReadout"),
  panelInitialReadout: document.getElementById("panelInitialReadout"),
  decayProgressFill: document.getElementById("decayProgressFill"),
  decayProgressText: document.getElementById("decayProgressText"),
  halfLivesElapsedText: document.getElementById("halfLivesElapsedText"),

  // Overlays
  startOverlay: document.getElementById("startOverlay"),
  instructionsOverlay: document.getElementById("instructionsOverlay"),
  pauseOverlay: document.getElementById("pauseOverlay"),
  levelCompleteOverlay: document.getElementById("levelCompleteOverlay"),
  gameOverOverlay: document.getElementById("gameOverOverlay"),

  // Overlay buttons & readouts
  selectLevel1Btn: document.getElementById("selectLevel1Btn"),
  selectLevel2Btn: document.getElementById("selectLevel2Btn"),
  startGameBtn: document.getElementById("startGameBtn"),
  instructionsBtn: document.getElementById("instructionsBtn"),
  closeInstructionsBtn: document.getElementById("closeInstructionsBtn"),
  bestScoreStart: document.getElementById("bestScoreStart"),

  resumeBtn: document.getElementById("resumeBtn"),
  menuBtnPause: document.getElementById("menuBtnPause"),

  completeKicker: document.getElementById("completeKicker"),
  completeTitle: document.getElementById("completeTitle"),
  completeDesc: document.getElementById("completeDesc"),
  completeScore: document.getElementById("completeScore"),
  completeTimeBonus: document.getElementById("completeTimeBonus"),
  completeBest: document.getElementById("completeBest"),
  winSafetyStatus: document.getElementById("winSafetyStatus"),
  nextLevelBtn: document.getElementById("nextLevelBtn"),
  replaySameLevelBtn: document.getElementById("replaySameLevelBtn"),
  replayLevelBtn: document.getElementById("replayLevelBtn"),

  failReasonBadge: document.getElementById("failReasonBadge"),
  failTitle: document.getElementById("failTitle"),
  failDesc: document.getElementById("failDesc"),
  failTrays: document.getElementById("failTrays"),
  failScore: document.getElementById("failScore"),
  failBest: document.getElementById("failBest"),
  retryLevelBtn: document.getElementById("retryLevelBtn"),
  menuBtnFail: document.getElementById("menuBtnFail"),

  // Control deck buttons
  btnHeater: document.getElementById("btnHeater"),
  btnCoolant: document.getElementById("btnCoolant"),
  btnSteam: document.getElementById("btnSteam"),
  btnVent: document.getElementById("btnVent"),
  btnRefuel: document.getElementById("btnRefuel"),
  btnTrayAction: document.getElementById("btnTrayAction"),
  btnStartCycle: document.getElementById("btnStartCycle")
};

// Original procedural Web Audio API synthesizer (zero copyrighted audio files)
const sound = {
  enabled: true,
  ctx: null,
  lastWarnTime: 0,
  lastControlCueTime: 0,
  humOsc: null,
  humHarmonic: null,
  humGain: null,

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => { });
    }
    return this.ctx;
  },

  tone(f1, f2, dur, type = "sine", vol = 0.1, delay = 0) {
    try {
      const ac = this.ensure();
      if (!ac) return;
      const startAt = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, startAt);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), startAt + dur);
      gain.gain.setValueAtTime(vol, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(startAt);
      osc.stop(startAt + dur);
    } catch (_) {
      // Ignore audio errors if browser blocks autoplay
    }
  },

  // Continuous low-frequency autoclave machine operating hum
  setMachineHum(active, optimal = false) {
    try {
      if (!this.enabled || !active) {
        if (this.humGain && this.ctx) {
          this.humGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        }
        return;
      }
      const ac = this.ensure();
      if (!ac) return;

      if (!this.humGain) {
        const filter = ac.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 210;

        this.humGain = ac.createGain();
        this.humGain.gain.value = 0;

        this.humOsc = ac.createOscillator();
        this.humOsc.type = "sine";
        this.humOsc.frequency.value = 62;

        this.humHarmonic = ac.createOscillator();
        this.humHarmonic.type = "triangle";
        this.humHarmonic.frequency.value = 124;

        const harmGain = ac.createGain();
        harmGain.gain.value = 0.28;

        this.humOsc.connect(filter);
        this.humHarmonic.connect(harmGain);
        harmGain.connect(filter);
        filter.connect(this.humGain);
        this.humGain.connect(ac.destination);

        this.humOsc.start();
        this.humHarmonic.start();
      }

      const targetVol = optimal ? 0.036 : 0.02;
      const baseFreq = optimal ? 66 : 58;
      this.humOsc.frequency.setTargetAtTime(baseFreq, ac.currentTime, 0.15);
      this.humHarmonic.frequency.setTargetAtTime(baseFreq * 2, ac.currentTime, 0.15);
      this.humGain.gain.setTargetAtTime(targetVol, ac.currentTime, 0.12);
    } catch (_) {
      // Ignore audio errors
    }
  },

  click() { this.tone(760, 480, 0.045, "triangle", 0.07); },
  loadTray() { this.tone(260, 420, 0.12, "triangle", 0.11); },
  unloadSterile() {
    this.tone(523, 659, 0.12, "sine", 0.11, 0);
    this.tone(659, 988, 0.18, "sine", 0.12, 0.08);
  },
  trayReady() {
    this.tone(587, 880, 0.14, "triangle", 0.11, 0);
    this.tone(880, 1175, 0.18, "sine", 0.1, 0.1);
  },
  refuel() { this.tone(320, 740, 0.24, "sine", 0.12); },
  levelWin() {
    // Original procedural victory arpeggio
    this.tone(523, 523, 0.14, "triangle", 0.12, 0);
    this.tone(659, 659, 0.14, "triangle", 0.12, 0.1);
    this.tone(784, 784, 0.16, "triangle", 0.13, 0.2);
    this.tone(1046, 1046, 0.34, "sine", 0.14, 0.3);
  },
  shutdown() {
    // Descending safety alarm & power-down sweep
    this.tone(240, 62, 0.42, "sawtooth", 0.14, 0);
    this.tone(160, 48, 0.45, "triangle", 0.12, 0.14);
  },
  timerTick() { this.tone(880, 660, 0.06, "sine", 0.06); },
  warnBeep() {
    const now = performance.now();
    if (now - this.lastWarnTime > 850) {
      this.lastWarnTime = now;
      this.tone(740, 560, 0.09, "square", 0.055, 0);
      this.tone(620, 480, 0.09, "square", 0.05, 0.11);
    }
  },
  controlPulse(kind) {
    const now = performance.now();
    if (now - this.lastControlCueTime < 180) return;
    this.lastControlCueTime = now;
    if (kind === "heat") {
      this.tone(190, 235, 0.06, "triangle", 0.028);
    } else if (kind === "cool") {
      this.tone(420, 310, 0.06, "sine", 0.025);
    } else if (kind === "steam") {
      this.tone(320, 440, 0.055, "sine", 0.024);
    } else if (kind === "vent") {
      this.tone(540, 240, 0.07, "triangle", 0.028);
    }
  },
  optimalLock() {
    this.tone(660, 880, 0.09, "sine", 0.07, 0);
    this.tone(880, 1046, 0.12, "sine", 0.07, 0.07);
  }
};

function applyMuteUI() {
  ui.soundBtn.textContent = sound.enabled ? "SFX: ON" : "SFX: OFF";
  ui.soundBtn.classList.toggle("muted", !sound.enabled);
  ui.soundBtn.setAttribute("aria-pressed", String(!sound.enabled));
}

function toggleMuteSound() {
  sound.enabled = !sound.enabled;
  saveMutePreference(!sound.enabled);
  applyMuteUI();
  if (!sound.enabled) {
    sound.setMachineHum(false);
  } else {
    sound.ensure();
    sound.click();
  }
}

// --------------------------------------------------------------------------
// 3. SIMULATION STATE & LEVEL INITIALIZATION
// --------------------------------------------------------------------------
function loadBestScore() {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || 0;
  } catch (_) {
    return 0;
  }
}

function saveBestScore(value) {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch (_) { }
}

function loadMutePreference() {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === "true";
  } catch (_) {
    return false;
  }
}

function saveMutePreference(muted) {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, String(Boolean(muted)));
  } catch (_) { }
}

// Track which controls are actively held (from either keyboard OR mouse)
const activeInput = {
  heat: false,
  cool: false,
  steam: false,
  vent: false
};

// Interactive clickable hitboxes & mouse pointer state inside the 2D canvas
const hitboxes = {
  bays: [],      // [{ x, y, w, h, index }]
  doorHandle: null // { x, y, w, h }
};

const mouse = {
  x: 0,
  y: 0,
  hoveredBay: -1,
  hoveredDoor: false
};

const state = {
  mode: "menu", // "menu" | "playing" | "paused" | "levelComplete" | "gameover"
  selectedLevel: 1,
  levelId: 1,
  score: 0,
  bestScore: loadBestScore(),
  combo: 1,
  comboTimer: 0,
  safePressureTimer: 0,
  safeTempTimer: 0,
  steadyBonusTimer: 0,
  unsafePressureTimer: 0,
  unsafeTempTimer: 0,
  safetyBreachCount: 0,
  mistakes: 0,
  maxMistakes: 3,
  levelCompletionRewarded: false,
  timeLeft: 60,
  lastWarnSecond: -1,
  traysCompleted: 0,

  // Thermodynamic variables
  temp: 108,
  pressure: 145,
  displayTemp: 108,
  displayPressure: 145,
  steamLevel: 26,

  // Educational Half-Life Radioactive Decay Simulation State
  // NOTE: This is a game-simulation educational model; actual tray sterilization
  // is performed strictly by pressurized steam temperature (121–135°C) and pressure (160–230 kPa).
  isotopeElapsed: 0,
  isotopeActivity: 100, // 0..100 %
  pelletsLeft: 3,
  isotopeParticles: [],
  decayBursts: [],

  // Circular door opening/closing animation state (0 = sealed, 1 = open)
  doorOpen: 0,
  doorManualOpen: false,
  doorAutoTimer: 0,

  // Sterilization cycle engagement flag (player starts cycle after aligning safe settings)
  cycleStarted: false,

  // Level 2 dynamic chamber disturbances
  challengeTimer: 12,
  challengeCounter: 0,
  lastChallengeLabel: "",

  // Sealed tray bays inside the autoclave
  bays: [],

  // Visual effects
  animTime: 0,
  steamParticles: [],
  chamberTrails: [],
  ventParticles: [],
  floatingTexts: [],
  refuelFlash: 0,
  optimalStreakTime: 0,
  cycleTimeTotal: 0,
  cycleOptimalTime: 0,
  wasOptimal: false
};

function createTrayBays(count) {
  const presets = [
    ["scalpel", "vial", "clamp"],
    ["syringe", "vial", "forceps"]
  ];
  const bays = [];
  for (let i = 0; i < count; i++) {
    bays.push({
      index: i,
      hasTray: false,
      aligned: true,       // Level 2 trays start misaligned and must be aligned into brackets
      alignOffset: 0,
      sealed: false,       // Must be sealed before sterilization begins
      loadAnim: 0,         // 0..1 tray sliding-in animation
      sealAnim: 0,         // 0..1 lid & locking clip sealing animation
      items: presets[i % presets.length],
      progress: 0,         // 0..100 % sterilization
      sterile: false,
      notifiedReady: false,
      alignmentRewarded: false, // Anti-duplicate reward guards
      sealRewarded: false,
      sterileRewarded: false,
      unloadRewarded: false,
      optimalTime: 0,
      totalTime: 0
    });
  }
  return bays;
}

function startLevel(levelId, keepScore = false) {
  const cfg = LEVELS[levelId];
  state.mode = "playing";
  state.levelId = levelId;
  state.selectedLevel = levelId;
  ui.selectLevel1Btn.classList.toggle("selected", levelId === 1);
  ui.selectLevel2Btn.classList.toggle("selected", levelId === 2);
  if (!keepScore) {
    state.score = 0;
  }
  state.combo = 1;
  state.comboTimer = 0;
  state.safePressureTimer = 0;
  state.safeTempTimer = 0;
  state.steadyBonusTimer = 0;
  state.unsafePressureTimer = 0;
  state.unsafeTempTimer = 0;
  state.safetyBreachCount = 0;
  state.mistakes = 0;
  state.levelCompletionRewarded = false;
  state.timeLeft = cfg.timeLimit;
  state.lastWarnSecond = -1;
  state.traysCompleted = 0;

  // Start close to working conditions so beginners see results quickly
  state.temp = 108;
  state.steamLevel = 26;
  state.pressure = 148;
  state.displayTemp = 108;
  state.displayPressure = 148;

  state.isotopeElapsed = 0;
  state.isotopeActivity = 100;
  state.pelletsLeft = cfg.pellets;
  state.isotopeParticles = createIsotopeParticles(cfg.initialParticles, cfg.halfLife);
  state.decayBursts = [];

  state.doorOpen = 0;
  state.doorManualOpen = false;
  state.doorAutoTimer = 0;
  state.cycleStarted = false;
  state.challengeTimer = 11;
  state.challengeCounter = 0;
  state.lastChallengeLabel = "";

  state.bays = createTrayBays(cfg.bayCount);
  state.steamParticles = [];
  state.chamberTrails = [];
  state.ventParticles = [];
  state.floatingTexts = [];
  state.refuelFlash = 0;
  state.optimalStreakTime = 0;
  state.cycleTimeTotal = 0;
  state.cycleOptimalTime = 0;
  state.wasOptimal = false;
  physicsAccumulator = 0;

  // Seed initial glowing chamber trail particles so motion looks fluid from frame 1
  for (let i = 0; i < 16; i++) {
    spawnChamberTrailParticle(true);
  }

  clearActiveInputs();
  hideAllOverlays();

  ui.pauseBtn.textContent = "PAUSE";
  ui.pauseBtn.setAttribute("aria-pressed", "false");
  ui.levelSubtitle.textContent = cfg.name;
  syncHUD();
}

function hideAllOverlays() {
  ui.startOverlay.classList.add("hidden");
  ui.instructionsOverlay.classList.add("hidden");
  ui.pauseOverlay.classList.add("hidden");
  ui.levelCompleteOverlay.classList.add("hidden");
  ui.gameOverOverlay.classList.add("hidden");
}

function selectMenuLevel(levelId) {
  state.selectedLevel = levelId;
  ui.selectLevel1Btn.classList.toggle("selected", levelId === 1);
  ui.selectLevel2Btn.classList.toggle("selected", levelId === 2);
  if (state.mode === "menu") {
    state.levelId = levelId;
    state.timeLeft = LEVELS[levelId].timeLimit;
    state.lastWarnSecond = -1;
    syncHUD();
  }
}

function showMainMenu() {
  state.mode = "menu";
  state.levelId = state.selectedLevel;
  state.timeLeft = LEVELS[state.selectedLevel].timeLimit;
  state.lastWarnSecond = -1;
  state.cycleStarted = false;
  state.bays = createTrayBays(LEVELS[state.selectedLevel].bayCount);
  physicsAccumulator = 0;
  clearActiveInputs();
  hideAllOverlays();
  syncHUD();
  ui.pauseBtn.textContent = "PAUSE";
  ui.pauseBtn.setAttribute("aria-pressed", "false");
  ui.bestScoreStart.textContent = state.bestScore;
  ui.startOverlay.classList.remove("hidden");
}

function clearActiveInputs() {
  activeInput.heat = false;
  activeInput.cool = false;
  activeInput.steam = false;
  activeInput.vent = false;
  syncControlButtonStyles();
}

function createIsotopeParticles(initialCount, halfLife) {
  // Distribute decay timestamps so exactly half of remaining particles decay per half-life interval
  const decayTimes = [];
  let remaining = initialCount;
  let interval = 0;

  while (remaining > 0) {
    const batchCount = remaining === 1 ? 1 : Math.ceil(remaining / 2);
    for (let i = 0; i < batchCount; i++) {
      // Spread decays smoothly across the current half-life interval (t_start .. t_end)
      const frac = (i + 0.5) / batchCount;
      decayTimes.push((interval + frac) * halfLife);
    }
    remaining -= batchCount;
    interval += 1;
  }

  // Fisher-Yates shuffle so decaying atoms appear naturally scattered across the isotope lattice
  for (let i = decayTimes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = decayTimes[i];
    decayTimes[i] = decayTimes[j];
    decayTimes[j] = tmp;
  }

  const cols = 16;
  const rows = Math.ceil(initialCount / cols);
  const particles = [];
  for (let idx = 0; idx < initialCount; idx++) {
    particles.push({
      col: idx % cols,
      row: Math.floor(idx / cols),
      cols,
      rows,
      decayAt: decayTimes[idx],
      decayed: false,
      decayFlash: 0,
      phase: Math.random() * Math.PI * 2
    });
  }
  return particles;
}

function getRemainingParticleCount() {
  let count = 0;
  for (const p of state.isotopeParticles) {
    if (!p.decayed) count += 1;
  }
  return count;
}
function syncControlButtonStyles() {
  ui.btnHeater.classList.toggle("active", activeInput.heat);
  ui.btnCoolant.classList.toggle("active", activeInput.cool);
  ui.btnSteam.classList.toggle("active", activeInput.steam);
  ui.btnVent.classList.toggle("active", activeInput.vent);
}

// Helper to bind mouse/touch tap + hold behavior to control deck buttons
function bindHoldButton(buttonEl, actionKey) {
  const press = (e) => {
    if (state.mode !== "playing") return;
    e.preventDefault();
    sound.ensure();
    if (!activeInput[actionKey]) {
      // Responsive single-click step for pressure & temperature controls
      if (actionKey === "steam") {
        adjustPressureSteam(5);
      } else if (actionKey === "vent") {
        adjustPressureSteam(-7);
      } else if (actionKey === "heat") {
        adjustTemperature(2.8);
      } else if (actionKey === "cool") {
        adjustTemperature(-3.5);
      }
    }
    activeInput[actionKey] = true;
    syncControlButtonStyles();
  };
  const release = () => {
    activeInput[actionKey] = false;
    syncControlButtonStyles();
  };

  buttonEl.addEventListener("pointerdown", press);
  buttonEl.addEventListener("pointerup", release);
  buttonEl.addEventListener("pointerleave", release);
  buttonEl.addEventListener("pointercancel", release);
}

bindHoldButton(ui.btnHeater, "heat");
bindHoldButton(ui.btnCoolant, "cool");
bindHoldButton(ui.btnSteam, "steam");
bindHoldButton(ui.btnVent, "vent");

ui.btnRefuel.addEventListener("click", () => {
  if (state.mode === "playing") refuelIsotope();
});

ui.btnTrayAction.addEventListener("click", () => {
  if (state.mode === "playing") handleSmartTrayAction();
});

ui.btnStartCycle.addEventListener("click", () => {
  if (state.mode === "playing") {
    sound.ensure();
    startSterilizationCycle();
  }
});

// Keyboard mapping
window.addEventListener("keydown", (event) => {
  if (event.code === "KeyM") {
    toggleMuteSound();
    return;
  }
  if (event.code === "KeyP" || event.code === "Escape") {
    if (!ui.instructionsOverlay.classList.contains("hidden") && event.code === "Escape") {
      showMainMenu();
      return;
    }
    togglePause();
    return;
  }
  if (state.mode !== "playing") {
    const isButtonFocused = event.target && event.target.tagName === "BUTTON";
    if (state.mode === "menu" && ui.instructionsOverlay.classList.contains("hidden")) {
      if (event.code === "Digit1") selectMenuLevel(1);
      else if (event.code === "Digit2") selectMenuLevel(2);
      else if ((event.code === "Enter" || event.code === "Space") && !event.repeat && !isButtonFocused) {
        event.preventDefault();
        sound.ensure();
        startLevel(state.selectedLevel, false);
      }
    } else if (state.mode === "paused" && event.code === "Enter" && !event.repeat && !isButtonFocused) {
      event.preventDefault();
      togglePause();
    } else if (state.mode === "levelComplete" && event.code === "Enter" && !event.repeat && !isButtonFocused) {
      event.preventDefault();
      startLevel(state.levelId === 1 ? 2 : 1, state.levelId === 1);
    } else if (state.mode === "gameover" && (event.code === "Enter" || event.code === "KeyR") && !event.repeat && !isButtonFocused) {
      event.preventDefault();
      startLevel(state.levelId, false);
    }
    return;
  }

  switch (event.code) {
    case "KeyW":
    case "ArrowUp":
      event.preventDefault();
      activeInput.heat = true;
      break;
    case "KeyS":
    case "ArrowDown":
      event.preventDefault();
      activeInput.cool = true;
      break;
    case "KeyE":
    case "ArrowRight":
      event.preventDefault();
      activeInput.steam = true;
      break;
    case "KeyQ":
    case "ArrowLeft":
      event.preventDefault();
      activeInput.vent = true;
      break;
    case "KeyR":
      if (!event.repeat) refuelIsotope();
      break;
    case "KeyO":
      if (!event.repeat) toggleDoorHatch();
      break;
    case "KeyC":
      if (!event.repeat) startSterilizationCycle();
      break;
    case "Digit1":
      if (!event.repeat) interactWithBay(0);
      break;
    case "Digit2":
      if (!event.repeat && state.bays.length > 1) interactWithBay(1);
      break;
    case "Space":
    case "Enter":
      event.preventDefault();
      if (!event.repeat) handleSmartTrayAction();
      break;
  }
  syncControlButtonStyles();
});

window.addEventListener("keyup", (event) => {
  switch (event.code) {
    case "KeyW":
    case "ArrowUp":
      activeInput.heat = false;
      break;
    case "KeyS":
    case "ArrowDown":
      activeInput.cool = false;
      break;
    case "KeyE":
    case "ArrowRight":
      activeInput.steam = false;
      break;
    case "KeyQ":
    case "ArrowLeft":
      activeInput.vent = false;
      break;
  }
  syncControlButtonStyles();
});

// Clear held inputs if browser window loses focus so keys/buttons never stick
window.addEventListener("blur", clearActiveInputs);

// Auto-pause active sterilization if user switches browser tabs
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.mode === "playing") {
    togglePause();
  }
});

// Convert browser client coordinates to logical 840x480 canvas coordinates
function getCanvasCoordinates(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) * CANVAS_WIDTH) / rect.width,
    y: ((event.clientY - rect.top) * CANVAS_HEIGHT) / rect.height
  };
}

// Mouse hover tracking on the 2D Canvas
canvas.addEventListener("pointermove", (event) => {
  const pos = getCanvasCoordinates(event);
  mouse.x = pos.x;
  mouse.y = pos.y;
  mouse.hoveredBay = -1;
  mouse.hoveredDoor = false;

  if (state.mode !== "playing") {
    canvas.style.cursor = "default";
    return;
  }

  const dh = hitboxes.doorHandle;
  if (dh && pos.x >= dh.x && pos.x <= dh.x + dh.w && pos.y >= dh.y && pos.y <= dh.y + dh.h) {
    mouse.hoveredDoor = true;
    canvas.style.cursor = "pointer";
    return;
  }

  for (const box of hitboxes.bays) {
    if (pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y && pos.y <= box.y + box.h) {
      mouse.hoveredBay = box.index;
      break;
    }
  }
  canvas.style.cursor = mouse.hoveredBay !== -1 ? "pointer" : "default";
});

canvas.addEventListener("pointerleave", () => {
  mouse.hoveredBay = -1;
  mouse.hoveredDoor = false;
  canvas.style.cursor = "default";
});

// Direct mouse clicks on the 2D Canvas (Door Latch or Tray Bays)
canvas.addEventListener("pointerdown", (event) => {
  if (state.mode !== "playing") return;
  sound.ensure();

  const pos = getCanvasCoordinates(event);
  const dh = hitboxes.doorHandle;
  if (dh && pos.x >= dh.x && pos.x <= dh.x + dh.w && pos.y >= dh.y && pos.y <= dh.y + dh.h) {
    toggleDoorHatch();
    return;
  }

  for (const box of hitboxes.bays) {
    if (pos.x >= box.x && pos.x <= box.x + box.w && pos.y >= box.y && pos.y <= box.y + box.h) {
      interactWithBay(box.index);
      return;
    }
  }
});

// Menu & Overlay Button Listeners
ui.selectLevel1Btn.addEventListener("click", () => selectMenuLevel(1));
ui.selectLevel2Btn.addEventListener("click", () => selectMenuLevel(2));

ui.startGameBtn.addEventListener("click", () => {
  sound.ensure();
  startLevel(state.selectedLevel, false);
});

ui.instructionsBtn.addEventListener("click", () => {
  hideAllOverlays();
  ui.instructionsOverlay.classList.remove("hidden");
});

ui.closeInstructionsBtn.addEventListener("click", () => {
  showMainMenu();
});

ui.soundBtn.addEventListener("click", toggleMuteSound);

// Play subtle tactile click sound on all UI buttons & blur focus during gameplay
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn) return;
  if (btn !== ui.soundBtn) {
    sound.click();
  }
  if (state.mode === "playing") {
    btn.blur();
  }
});

ui.pauseBtn.addEventListener("click", togglePause);
ui.restartBtn.addEventListener("click", () => {
  sound.ensure();
  const targetLevel = state.mode === "menu" ? state.selectedLevel : state.levelId;
  startLevel(targetLevel, false);
});
ui.menuTopBtn.addEventListener("click", showMainMenu);
ui.resumeBtn.addEventListener("click", togglePause);
ui.menuBtnPause.addEventListener("click", showMainMenu);

ui.nextLevelBtn.addEventListener("click", () => {
  if (state.levelId === 1) {
    startLevel(2, true); // Carry over score from Level 1 -> Level 2
  } else {
    startLevel(1, false);
  }
});

ui.replaySameLevelBtn.addEventListener("click", () => startLevel(state.levelId, false));
ui.replayLevelBtn.addEventListener("click", showMainMenu);
ui.retryLevelBtn.addEventListener("click", () => startLevel(state.levelId, false));
ui.menuBtnFail.addEventListener("click", showMainMenu);

function togglePause() {
  if (state.mode === "playing") {
    state.mode = "paused";
    clearActiveInputs();
    ui.pauseOverlay.classList.remove("hidden");
    ui.pauseBtn.textContent = "RESUME";
    ui.pauseBtn.setAttribute("aria-pressed", "true");
  } else if (state.mode === "paused") {
    state.mode = "playing";
    physicsAccumulator = 0;
    ui.pauseOverlay.classList.add("hidden");
    ui.pauseBtn.textContent = "PAUSE";
    ui.pauseBtn.setAttribute("aria-pressed", "false");
  }
}

// --------------------------------------------------------------------------
// 5. SIMULATION ACTIONS & UPDATE LOOP
// --------------------------------------------------------------------------
const MAX_CHAMBER_TRAILS_L1 = 34;
const MAX_CHAMBER_TRAILS_L2 = 46;

function spawnChamberTrailParticle(randomProgress = false) {
  const maxTrails = state.levelId === 2 ? MAX_CHAMBER_TRAILS_L2 : MAX_CHAMBER_TRAILS_L1;
  if (state.chamberTrails.length >= maxTrails) return;

  const optimal = isInOptimalZone();
  const isHot = state.temp >= OPTIMAL.tempOverheat || state.pressure >= OPTIMAL.pressureWarn;
  const speedScale = state.levelId === 2 ? 1.28 : 1.0;

  // Different speeds & hues for layered depth inside the chamber
  const speed = (34 + Math.random() * 82) * speedScale;
  const angle = -Math.PI * 0.85 + Math.random() * (Math.PI * 0.7); // Primarily upward/diagonal circulation
  const palette = isHot
    ? ["255, 190, 61", "255, 110, 90"]
    : optimal
      ? ["0, 229, 255", "31, 242, 164"]
      : state.levelId === 2
        ? ["182, 120, 255", "0, 229, 255"]
        : ["56, 228, 255", "125, 200, 255"];
  const rgb = palette[Math.floor(Math.random() * palette.length)];
  const maxLife = 1.4 + Math.random() * 1.4;

  state.chamberTrails.push({
    x: 92 + Math.random() * 372,
    y: randomProgress ? 146 + Math.random() * 158 : 265 + Math.random() * 48,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    speed,
    r: 1.5 + Math.random() * 1.8,
    rgb,
    swirlFreq: 2.2 + Math.random() * 2.8,
    swirlAmp: 12 + Math.random() * 22,
    phase: Math.random() * Math.PI * 2,
    life: randomProgress ? Math.random() * maxLife : maxLife,
    maxLife,
    trail: []
  });
}

function addFloatingText(x, y, text, color = "#38e4ff") {
  state.floatingTexts.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
}

function incrementCombo() {
  state.combo = Math.min(5, state.combo + 1);
  state.comboTimer = 8.0;
}

function resetCombo() {
  state.combo = 1;
  state.comboTimer = 0;
}

function awardPoints(basePoints, label, x, y, color = "#1ff2a4") {
  if (!Number.isFinite(basePoints) || basePoints <= 0) return 0;
  const total = Math.round(basePoints * state.combo);
  state.score += total;
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }
  const comboTag = state.combo > 1 ? ` (x${state.combo})` : "";
  addFloatingText(x, y, `${label} +${total}${comboTag}`, color);
  return total;
}

function registerIncorrectOperation(shortMsg, guideMsg) {
  state.mistakes += 1;
  resetCombo();
  sound.warnBeep();
  addFloatingText(275, 165, `${shortMsg} (${state.mistakes}/${state.maxMistakes})`, "#ff4b63");
  ui.coachMessage.textContent = `${guideMsg} (Operation Mistake ${state.mistakes}/${state.maxMistakes})`;

  if (state.mistakes >= state.maxMistakes) {
    failCurrentLevel(
      "INCORRECT OPERATION",
      "TOO MANY OPERATION ERRORS",
      "Multiple unsafe or out-of-order operations halted the autoclave. Follow the Operator Guide step by step!"
    );
  }
}

function startSterilizationCycle() {
  const hasLoadedTray = state.bays.some((b) => b.hasTray);
  const hasUnaligned = state.bays.some((b) => b.hasTray && !b.aligned);
  const hasSealedTray = state.bays.some((b) => b.hasTray && b.aligned && b.sealed && b.loadAnim >= 1);

  if (!hasLoadedTray) {
    registerIncorrectOperation("LOAD TRAY FIRST!", "Step 1: Load a sterilization tray before starting the cycle.");
    return;
  }
  if (hasUnaligned) {
    registerIncorrectOperation("ALIGN TRAY FIRST!", "Align the tray into the center brackets before starting the cycle.");
    return;
  }
  if (!hasSealedTray) {
    registerIncorrectOperation("SEAL TRAY FIRST!", "Seal the tray before starting the sterilization cycle.");
    return;
  }
  if (state.doorManualOpen) {
    registerIncorrectOperation("DOOR IS OPEN!", "Close & seal the circular door (O) before starting the cycle.");
    return;
  }
  if (!isTemperatureInSafeRange()) {
    registerIncorrectOperation("UNSAFE TEMP!", "Adjust Temperature into 121–135 °C before starting.");
    return;
  }
  if (!isPressureInTargetRange()) {
    registerIncorrectOperation("UNSAFE PRESSURE!", "Adjust Pressure into 160–230 kPa before starting.");
    return;
  }
  if (state.cycleStarted) {
    addFloatingText(275, 165, "CYCLE ALREADY RUNNING", "#00e5ff");
    return;
  }

  state.cycleStarted = true;
  sound.trayReady();
  addFloatingText(275, 165, "STERILIZATION CYCLE STARTED!", "#1ff2a4");
  syncHUD();
}

function toggleDoorHatch() {
  // Opening the autoclave door during an active pressurized cycle is an unsafe operation
  if (!state.doorManualOpen && state.cycleStarted && state.pressure >= OPTIMAL.pressureMin) {
    failCurrentLevel(
      "INCORRECT OPERATION",
      "PRESSURIZED DOOR BREACH",
      "You unlocked the circular door while the chamber was pressurized during sterilization! Wait for the cycle to finish or vent pressure first."
    );
    return;
  }

  state.doorManualOpen = !state.doorManualOpen;
  state.doorAutoTimer = 0;
  sound.loadTray();
  addFloatingText(
    275,
    145,
    state.doorManualOpen ? "DOOR UNLOCKED" : "CHAMBER SEALED",
    state.doorManualOpen ? "#ffbe3d" : "#24e59c"
  );
}

function refuelIsotope() {
  if (state.pelletsLeft <= 0) {
    addFloatingText(265, 385, "NO PELLETS LEFT!", "#ffba38");
    return;
  }
  const cfg = LEVELS[state.levelId];
  state.pelletsLeft -= 1;
  state.isotopeElapsed = 0;
  state.isotopeActivity = 100;
  state.isotopeParticles = createIsotopeParticles(cfg.initialParticles, cfg.halfLife);
  state.decayBursts = [];
  state.refuelFlash = 1.0;
  sound.refuel();
  addFloatingText(265, 365, `SAMPLE RESET (${cfg.initialParticles}/${cfg.initialParticles})`, "#c278ff");
  syncHUD();
}

function interactWithBay(index) {
  const bay = state.bays[index];
  if (!bay) return;
  const cfg = LEVELS[state.levelId];
  const box = hitboxes.bays[index] || { x: 240, y: 170 };

  if (!bay.hasTray) {
    // Step 1: Load an unsealed tray onto the chamber rack (triggers loading animation)
    const activeTrays = state.bays.filter((b) => b.hasTray).length;
    if (state.traysCompleted + activeTrays >= cfg.targetTrays) {
      addFloatingText(box.x + 120, box.y + 20, "QUOTA LOADED!", "#ffba38");
      return;
    }
    bay.hasTray = true;
    // Level 2 requires explicit alignment into precision brackets before sealing
    bay.aligned = state.levelId === 1;
    bay.alignOffset = state.levelId === 2 ? (index % 2 === 0 ? -16 : 16) : 0;
    bay.sealed = false;
    bay.loadAnim = 0;
    bay.sealAnim = 0;
    bay.progress = 0;
    bay.sterile = false;
    bay.notifiedReady = false;
    bay.optimalTime = 0;
    bay.totalTime = 0;
    // Reset per-tray reward flags so new trays earn each milestone exactly once
    bay.alignmentRewarded = false;
    bay.sealRewarded = false;
    bay.sterileRewarded = false;
    bay.unloadRewarded = false;

    // Keep circular door open while tray slides in and awaits alignment/sealing
    state.doorManualOpen = false;
    state.doorAutoTimer = 1.45;
    sound.loadTray();
    addFloatingText(
      box.x + 125,
      box.y + 18,
      bay.aligned ? "TRAY LOADED — SEAL TO START" : "LOADED — ALIGN TO BRACKETS",
      "#ffbe3d"
    );
  } else if (!bay.aligned) {
    if (bay.loadAnim < 0.85) {
      addFloatingText(box.x + 125, box.y + 18, "LOADING TRAY...", "#00e5ff");
      return;
    }
    bay.aligned = true;
    sound.loadTray();
    if (!bay.alignmentRewarded) {
      bay.alignmentRewarded = true;
      awardPoints(100, "TRAY ALIGNED!", box.x + 125, box.y + 18, "#38e4ff");
      incrementCombo();
    }
  } else if (!bay.sealed) {
    // Step 2: Seal the loaded tray so sterilization can begin
    if (bay.loadAnim < 0.85) {
      addFloatingText(box.x + 125, box.y + 18, "LOADING TRAY...", "#00e5ff");
      return;
    }
    bay.sealed = true;
    bay.sealAnim = 0;
    state.doorManualOpen = false;
    state.doorAutoTimer = 0.25; // Close & lock circular door after sealing
    sound.refuel();
    if (!bay.sealRewarded) {
      bay.sealRewarded = true;
      awardPoints(75, "TRAY SEALED!", box.x + 125, box.y + 18, "#00e5ff");
      incrementCombo();
    }
  } else if (bay.sterile) {
    // Step 3: Unload completed sterile tray and award score (guarded against duplicates)
    if (!bay.unloadRewarded) {
      bay.unloadRewarded = true;
      const stabilityRatio = bay.totalTime > 0 ? bay.optimalTime / bay.totalTime : 1;
      const basePoints = 250 + (stabilityRatio >= 0.7 ? 100 : 40);
      awardPoints(basePoints, "EXTRACTED!", box.x + 125, box.y + 18, "#24e59c");
      incrementCombo();
      state.traysCompleted += 1;
    }

    bay.hasTray = false;
    bay.sealed = false;
    bay.loadAnim = 0;
    bay.sealAnim = 0;
    bay.progress = 0;
    bay.sterile = false;
    state.doorManualOpen = false;
    state.doorAutoTimer = 1.05;

    // Reset cycle flag if no other sealed trays remain inside the chamber
    if (!state.bays.some((b) => b.hasTray && b.sealed && !b.sterile)) {
      state.cycleStarted = false;
    }

    sound.unloadSterile();

    if (state.traysCompleted >= cfg.targetTrays) {
      completeCurrentLevel();
    }
  } else {
    addFloatingText(box.x + 125, box.y + 20, `STERILIZING ${Math.round(bay.progress)}%`, "#00e5ff");
  }
  syncHUD();
}

function handleSmartTrayAction() {
  // Priority 1: Unload any tray that is already 100% sterile
  const sterileIdx = state.bays.findIndex((b) => b.hasTray && b.sterile);
  if (sterileIdx !== -1) {
    interactWithBay(sterileIdx);
    return;
  }
  // Priority 2: Align any loaded tray that finished sliding in and is misaligned (Level 2)
  const unalignedIdx = state.bays.findIndex((b) => b.hasTray && b.loadAnim >= 0.85 && !b.aligned);
  if (unalignedIdx !== -1) {
    interactWithBay(unalignedIdx);
    return;
  }
  // Priority 3: Seal any aligned tray that finished sliding in and is unsealed
  const unsealedIdx = state.bays.findIndex((b) => b.hasTray && b.loadAnim >= 0.85 && b.aligned && !b.sealed);
  if (unsealedIdx !== -1) {
    interactWithBay(unsealedIdx);
    return;
  }
  // Priority 4: Load a new tray into an empty bay
  const emptyIdx = state.bays.findIndex((b) => !b.hasTray);
  if (emptyIdx !== -1) {
    const activeTrays = state.bays.filter((b) => b.hasTray).length;
    if (state.traysCompleted + activeTrays < LEVELS[state.levelId].targetTrays) {
      interactWithBay(emptyIdx);
      return;
    }
  }
  // Otherwise give status feedback on Bay 1
  interactWithBay(0);
}

function completeCurrentLevel() {
  if (state.levelCompletionRewarded) return; // Prevent duplicate completion rewards
  state.levelCompletionRewarded = true;

  const cfg = LEVELS[state.levelId];
  state.mode = "levelComplete";
  clearActiveInputs();

  const timeBonus = Math.round(state.timeLeft * 10);
  const fuelBonus = state.pelletsLeft * 50;
  const speedClearBonus =
    state.levelId === 2 && state.timeLeft >= cfg.speedBonusThreshold ? 300 : 0;
  state.score += timeBonus + fuelBonus + speedClearBonus;

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }

  sound.levelWin();
  syncHUD();

  const stabilityPct = state.cycleTimeTotal > 0
    ? Math.round((state.cycleOptimalTime / state.cycleTimeTotal) * 100)
    : 100;
  const timeLeftSec = Math.ceil(state.timeLeft);

  if (state.levelId === 1) {
    ui.completeKicker.textContent = "LEVEL 1 COMPLETE";
    ui.completeTitle.textContent = "BASIC AUTOCLAVE ALIGNMENT PASSED";
    ui.completeDesc.textContent =
      `You loaded & sealed the tray, aligned temperature & pressure (${stabilityPct}% stability, ${timeLeftSec}s left). Bonus: +${timeBonus + fuelBonus}.`;
    ui.nextLevelBtn.textContent = "START LEVEL 2";
  } else {
    ui.completeKicker.textContent = "LEVEL 2 COMPLETE";
    ui.completeTitle.textContent = "ADVANCED AUTOCLAVE MASTERED";
    const speedNote = speedClearBonus > 0 ? ` Speed Clear Bonus: +${speedClearBonus}!` : "";
    ui.completeDesc.textContent =
      `All ${cfg.targetTrays} trays sterilized (${stabilityPct}% stability, ${timeLeftSec}s left)!${speedNote}`;
    ui.nextLevelBtn.textContent = "PLAY AGAIN (LEVEL 1)";
  }

  ui.completeScore.textContent = state.score;
  ui.completeTimeBonus.textContent = `+${timeBonus + fuelBonus + speedClearBonus}`;
  ui.completeBest.textContent = state.bestScore;
  ui.winSafetyStatus.textContent = state.safetyBreachCount === 0
    ? `Safe Throughout (${stabilityPct}%)`
    : `Recovered (${state.safetyBreachCount} alert, ${stabilityPct}%)`;
  ui.levelCompleteOverlay.classList.remove("hidden");
}

function failCurrentLevel(category, reasonTitle, reasonDesc) {
  const cfg = LEVELS[state.levelId];
  state.mode = "gameover";
  clearActiveInputs();

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    saveBestScore(state.bestScore);
  }

  sound.shutdown();
  syncHUD();
  ui.failReasonBadge.textContent = category;
  ui.failTitle.textContent = reasonTitle;
  ui.failDesc.textContent = reasonDesc;
  ui.failTrays.textContent = `${state.traysCompleted} / ${cfg.targetTrays}`;
  ui.failScore.textContent = state.score;
  ui.failBest.textContent = state.bestScore;
  ui.gameOverOverlay.classList.remove("hidden");
}

// Prevent invalid, NaN, or out-of-bounds temperature & pressure values
function clampTemperature(value) {
  if (!Number.isFinite(value)) return OPTIMAL.tempMinLimit;
  return Math.max(OPTIMAL.tempMinLimit, Math.min(OPTIMAL.tempMaxLimit, value));
}

function adjustTemperature(deltaTemp) {
  if (!Number.isFinite(deltaTemp)) return;
  state.temp = clampTemperature(state.temp + deltaTemp);
  syncHUD();
}

function getTemperatureState(temp) {
  const t = clampTemperature(temp);
  if (t >= OPTIMAL.tempOverheat) {
    return { key: "overheat", label: "OVERHEATING!", isSafe: false, cssClass: "state-critical", color: "#ff4b63" };
  }
  if (t > OPTIMAL.tempMax) {
    return { key: "high", label: "HIGH (WARM)", isSafe: false, cssClass: "state-high", color: "#ff8c3a" };
  }
  if (t < OPTIMAL.tempMin) {
    return { key: "low", label: "LOW (COLD)", isSafe: false, cssClass: "state-low", color: "#ffbe3d" };
  }
  return { key: "safe", label: "TARGET SAFE", isSafe: true, cssClass: "state-safe", color: "#1ff2a4" };
}

function isTemperatureInSafeRange() {
  return state.temp >= OPTIMAL.tempMin && state.temp <= OPTIMAL.tempMax;
}

function clampPressure(value) {
  if (!Number.isFinite(value)) return OPTIMAL.pressureMinLimit;
  return Math.max(OPTIMAL.pressureMinLimit, Math.min(OPTIMAL.pressureMaxLimit, value));
}

function clampSteamLevel(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(160, value));
}

function adjustPressureSteam(deltaSteam) {
  if (!Number.isFinite(deltaSteam)) return;
  state.steamLevel = clampSteamLevel(state.steamLevel + deltaSteam);
  state.pressure = clampPressure(state.pressure + deltaSteam * 0.45);
  syncHUD();
}

function getPressureState(pressure) {
  const p = clampPressure(pressure);
  if (p >= OPTIMAL.pressureWarn) {
    return { key: "critical", label: "CRITICAL (UNSAFE)", isSafe: false, cssClass: "state-critical", color: "#ff4b63" };
  }
  if (p > OPTIMAL.pressureMax) {
    return { key: "high", label: "HIGH (UNSAFE)", isSafe: false, cssClass: "state-high", color: "#ff8c3a" };
  }
  if (p < OPTIMAL.pressureMin) {
    return { key: "low", label: "LOW (UNSAFE)", isSafe: false, cssClass: "state-low", color: "#ffbe3d" };
  }
  return { key: "safe", label: "TARGET SAFE", isSafe: true, cssClass: "state-safe", color: "#1ff2a4" };
}

function isPressureInTargetRange() {
  return state.pressure >= OPTIMAL.pressureMin && state.pressure <= OPTIMAL.pressureMax;
}

function isInOptimalZone() {
  // Both safe temperature (121–135 °C) and safe target pressure (160–230 kPa) are required
  return isTemperatureInSafeRange() && isPressureInTargetRange();
}

function update(dt) {
  if (state.mode !== "playing") return;

  const cfg = LEVELS[state.levelId];

  // 1. Countdown Timer (stops when game ends; 10s warning; fail at 0)
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  const secondsRemaining = Math.ceil(state.timeLeft);

  if (secondsRemaining <= 10 && secondsRemaining > 0 && secondsRemaining !== state.lastWarnSecond) {
    state.lastWarnSecond = secondsRemaining;
    sound.timerTick();
  }

  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    syncHUD();
    failCurrentLevel(
      "TIME EXPIRED",
      "OUT OF TIME",
      "The countdown timer reached zero before all sealed trays were sterilized. Click Try Again to retry!"
    );
    return;
  }

  // 2. Educational Half-Life Decay Model: N(t) = N0 * (0.5)^(t / t_half)
  state.isotopeElapsed += dt;
  state.isotopeActivity = 100 * Math.pow(0.5, state.isotopeElapsed / cfg.halfLife);
  state.refuelFlash = Math.max(0, state.refuelFlash - dt * 1.8);

  // Trigger discrete particle decay animations as elapsed time crosses each particle's decayAt
  for (const p of state.isotopeParticles) {
    if (!p.decayed && state.isotopeElapsed >= p.decayAt) {
      p.decayed = true;
      p.decayFlash = 1.0;

      // Spawn small particle-decay spark inside the Isotope Core Chamber lattice
      const px = 76 + ((p.col + 0.5) / p.cols) * 236;
      const py = 374 + ((p.row + 0.5) / p.rows) * 44;
      state.decayBursts.push({
        x: px,
        y: py,
        vx: (Math.random() - 0.5) * 32,
        vy: -18 - Math.random() * 28,
        r: 2.8,
        life: 0.48
      });
    } else if (p.decayFlash > 0) {
      p.decayFlash = Math.max(0, p.decayFlash - dt * 2.5);
    }
  }

  for (let i = state.decayBursts.length - 1; i >= 0; i--) {
    const db = state.decayBursts[i];
    db.x += db.vx * dt;
    db.y += db.vy * dt;
    db.life -= dt;
    if (db.life <= 0) state.decayBursts.splice(i, 1);
  }

  // 2b. Circular Door Opening/Closing Animation
  if (state.doorAutoTimer > 0) {
    state.doorAutoTimer = Math.max(0, state.doorAutoTimer - dt);
  }
  const desiredDoorOpen = state.doorManualOpen || state.doorAutoTimer > 0 ? 1 : 0;
  if (state.doorOpen < desiredDoorOpen) {
    state.doorOpen = Math.min(1, state.doorOpen + 3.4 * dt);
  } else if (state.doorOpen > desiredDoorOpen) {
    state.doorOpen = Math.max(0, state.doorOpen - 3.0 * dt);
  }

  // 3. Coupled Temperature Dynamics (Level 2 adds periodic thermal drift & spikes)
  const isotopeHeat = (state.isotopeActivity / 100) * cfg.isotopePower;
  const heaterHeat = activeInput.heat ? 15.0 : 0;
  const coolantLoss = activeInput.cool ? 19.0 : 0;
  const ventCool = activeInput.vent ? 3.5 : 0;
  const ambientLoss = (state.temp - 22) * 0.045;
  const level2ThermalWave = state.levelId === 2 ? Math.sin(state.animTime * 0.42) * 2.8 : 0;

  state.temp = clampTemperature(
    state.temp + (isotopeHeat + heaterHeat + level2ThermalWave - coolantLoss - ventCool - ambientLoss) * dt
  );

  // Overheating warning & sustained unsafe temperature lose condition
  if (state.temp >= OPTIMAL.tempOverheat) {
    sound.warnBeep();
    state.unsafeTempTimer += dt;
    if (state.unsafeTempTimer >= 3.5 || state.temp >= OPTIMAL.tempShutdownLimit) {
      state.temp = Math.min(state.temp, OPTIMAL.tempShutdownLimit);
      syncHUD();
      failCurrentLevel(
        "UNSAFE TEMPERATURE",
        "THERMAL OVERHEAT SHUTDOWN",
        "Chamber temperature stayed in the overheating zone (145°C+). Hold S (Decrease Temp) to keep temperature within 121–135°C!"
      );
      return;
    }
  } else {
    if (state.unsafeTempTimer > 0.5) state.safetyBreachCount += 1;
    state.unsafeTempTimer = 0;
  }

  // 4. Coupled Pressure Dynamics (Level 2 adds dynamic pressure surges & bleed events)
  if (state.levelId === 2) {
    state.challengeTimer -= dt;
    if (state.challengeTimer <= 0) {
      state.challengeTimer = 13 + Math.random() * 4;
      state.challengeCounter += 1;
      const modeIdx = state.challengeCounter % 3;
      if (modeIdx === 1) {
        adjustPressureSteam(18);
        state.lastChallengeLabel = "STEAM SURGE! Vent excess pressure (Q).";
        addFloatingText(275, 125, "STEAM SURGE! +PRESSURE", "#ff8c3a");
      } else if (modeIdx === 2) {
        adjustPressureSteam(-16);
        state.lastChallengeLabel = "LINE BLEED! Increase pressure (E).";
        addFloatingText(275, 125, "VALVE BLEED! -PRESSURE", "#38e4ff");
      } else {
        adjustTemperature(7.5);
        state.lastChallengeLabel = "THERMAL SPIKE! Watch Temp (S).";
        addFloatingText(275, 125, "THERMAL SPIKE! +TEMP", "#ff4b63");
      }
    }
  }

  if (activeInput.heat) {
    sound.controlPulse("heat");
  } else if (activeInput.cool) {
    sound.controlPulse("cool");
  }
  if (activeInput.steam) {
    sound.controlPulse("steam");
    state.steamLevel = clampSteamLevel(state.steamLevel + 30 * dt);
  }
  if (activeInput.vent) {
    sound.controlPulse("vent");
    state.steamLevel = clampSteamLevel(state.steamLevel - 46 * dt);
    // Spawn visible steam plume escaping top relief pipe
    if (Math.random() < 0.7) {
      state.ventParticles.push({
        x: 280 + (Math.random() - 0.5) * 14,
        y: 36,
        vx: (Math.random() - 0.5) * 35,
        vy: -55 - Math.random() * 55,
        r: 4 + Math.random() * 5,
        life: 0.65
      });
    }
  }
  if (state.doorManualOpen) {
    state.steamLevel = clampSteamLevel(state.steamLevel - 28 * dt);
  }
  const condensationFactor = state.temp < 100
    ? 1.35
    : isTemperatureInSafeRange()
      ? 0.85
      : 1.0;
  state.steamLevel = clampSteamLevel(state.steamLevel - cfg.steamBleed * condensationFactor * dt);

  const thermalPressure = 100 + Math.max(0, state.temp - 20) * 0.68;
  const level2PressureWave = state.levelId === 2
    ? Math.sin(state.animTime * 0.52) * 8.5 + Math.cos(state.animTime * 0.27) * 4.5
    : 0;
  const targetPressure = clampPressure(thermalPressure + state.steamLevel * 0.75 + level2PressureWave);
  state.pressure = clampPressure(state.pressure + (targetPressure - state.pressure) * 2.2 * dt);

  // Critical pressure warning & sustained unsafe pressure lose condition
  if (state.pressure >= OPTIMAL.pressureWarn) {
    sound.warnBeep();
    state.unsafePressureTimer += dt;
    if (state.unsafePressureTimer >= 3.5 || state.pressure >= OPTIMAL.pressureMaxLimit) {
      state.pressure = Math.min(state.pressure, OPTIMAL.pressureMaxLimit);
      syncHUD();
      failCurrentLevel(
        "UNSAFE PRESSURE",
        "PRESSURE OVERLOAD SHUTDOWN",
        "Chamber pressure remained dangerously high (265+ kPa). Hold Q (Decrease Pressure) to stay within 160–230 kPa!"
      );
      return;
    }
  } else {
    if (state.unsafePressureTimer > 0.5) state.safetyBreachCount += 1;
    state.unsafePressureTimer = 0;
  }

  // 5. Update Tray Sterilization, Safe-Condition Scoring & Combo Timer
  const optimal = isInOptimalZone();
  if (optimal && !state.wasOptimal && !state.doorManualOpen) {
    sound.optimalLock();
    addFloatingText(275, 134, "SAFE ZONE LOCKED", "#1ff2a4");
  }
  state.wasOptimal = optimal;
  const hasActiveCycle = state.cycleStarted && state.bays.some((b) => b.hasTray && b.sealed && !b.sterile);

  if (state.combo > 1) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      resetCombo();
    }
  }

  // Penalize combo on dangerous over-temp or critical pressure
  if (state.temp >= OPTIMAL.tempOverheat || state.pressure >= OPTIMAL.pressureWarn) {
    resetCombo();
  }

  // Award periodic points for maintaining safe pressure & safe temperature during active cycle
  if (hasActiveCycle && !state.doorManualOpen) {
    if (isPressureInTargetRange()) {
      state.safePressureTimer += dt;
      if (state.safePressureTimer >= 3.0) {
        state.safePressureTimer -= 3.0;
        awardPoints(30, "SAFE PRESS", 142, 92, "#38e4ff");
        incrementCombo();
      }
    } else {
      state.safePressureTimer = 0;
    }

    if (isTemperatureInSafeRange()) {
      state.safeTempTimer += dt;
      if (state.safeTempTimer >= 3.0) {
        state.safeTempTimer -= 3.0;
        awardPoints(30, "SAFE TEMP", 422, 92, "#1ff2a4");
        incrementCombo();
      }
    } else {
      state.safeTempTimer = 0;
    }
  } else {
    state.safePressureTimer = 0;
    state.safeTempTimer = 0;
  }

  if (hasActiveCycle && !state.doorManualOpen) {
    state.cycleTimeTotal += dt;
    if (optimal) state.cycleOptimalTime += dt;
  }

  if (hasActiveCycle && !state.doorManualOpen && optimal) {
    state.optimalStreakTime += dt;
    state.steadyBonusTimer += dt;
    if (state.steadyBonusTimer >= 6.0) {
      state.steadyBonusTimer -= 6.0;
      awardPoints(60, "STEADY HOLD", 275, 118, "#1ff2a4");
      incrementCombo();
    }
  } else {
    state.optimalStreakTime = 0;
    state.steadyBonusTimer = 0;
  }

  for (const bay of state.bays) {
    if (!bay.hasTray) continue;

    // Advance tray loading slide, alignment glide, and sealing latch animations
    if (bay.loadAnim < 1) {
      bay.loadAnim = Math.min(1, bay.loadAnim + 2.1 * dt);
    }
    if (bay.aligned && Math.abs(bay.alignOffset) > 0.1) {
      bay.alignOffset *= Math.max(0, 1 - 10 * dt);
      if (Math.abs(bay.alignOffset) < 0.4) bay.alignOffset = 0;
    }
    if (bay.sealed && bay.sealAnim < 1) {
      bay.sealAnim = Math.min(1, bay.sealAnim + 3.2 * dt);
    }

    // Player must load, align, seal, close door, start cycle, and maintain safe temp & pressure
    if (!bay.aligned || !bay.sealed || bay.loadAnim < 1 || bay.sterile || state.doorManualOpen || !state.cycleStarted) continue;
    bay.totalTime += dt;

    if (optimal) {
      bay.optimalTime += dt;
      bay.progress = Math.min(100, bay.progress + cfg.sterilizeRate * dt);
    }

    if (bay.progress >= 100) {
      bay.progress = 100;
      bay.sterile = true;
      if (!bay.sterileRewarded) {
        bay.sterileRewarded = true;
        awardPoints(150, "STERILIZED!", 265, 195 + bay.index * 55, "#1ff2a4");
        incrementCombo();
      }
      if (!bay.notifiedReady) {
        bay.notifiedReady = true;
        sound.trayReady();
      }
    }
  }

  // 6. Chamber Steam Particles
  const steamSpawnChance = state.pressure > 140 ? 0.35 + (state.pressure - 140) / 220 : 0.1;
  if (Math.random() < steamSpawnChance && state.steamParticles.length < 48) {
    state.steamParticles.push({
      x: 110 + Math.random() * 310,
      y: 280 + Math.random() * 20,
      vx: (Math.random() - 0.5) * 24,
      vy: -22 - Math.random() * 34,
      r: 3 + Math.random() * 5,
      alpha: optimal ? 0.45 : 0.24,
      life: 1.6 + Math.random() * 0.8
    });
  }

  for (let i = state.steamParticles.length - 1; i >= 0; i--) {
    const p = state.steamParticles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += 2.2 * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y < 95) {
      state.steamParticles.splice(i, 1);
    }
  }

  // 6b. Glowing Animated Particle Trails inside Autoclave Chamber
  const maxTrails = state.levelId === 2 ? MAX_CHAMBER_TRAILS_L2 : MAX_CHAMBER_TRAILS_L1;
  const targetTrails = optimal ? maxTrails : Math.min(maxTrails, 18 + Math.round((state.pressure - 100) / 8));
  if (state.chamberTrails.length < targetTrails && Math.random() < (state.levelId === 2 ? 0.65 : 0.45)) {
    spawnChamberTrailParticle(false);
  }

  for (let i = state.chamberTrails.length - 1; i >= 0; i--) {
    const pt = state.chamberTrails[i];
    pt.trail.push({ x: pt.x, y: pt.y });
    if (pt.trail.length > 7) {
      pt.trail.shift();
    }

    // Smooth sinusoidal drift + velocity movement at each particle's individual speed
    const swirlX = Math.cos(state.animTime * pt.swirlFreq + pt.phase) * pt.swirlAmp;
    const swirlY = Math.sin(state.animTime * pt.swirlFreq + pt.phase) * (pt.swirlAmp * 0.45);
    pt.x += (pt.vx + swirlX) * dt;
    pt.y += (pt.vy + swirlY) * dt;

    // Softly bounce off inner chamber walls so trails circulate naturally
    if (pt.x < 86) {
      pt.x = 86;
      pt.vx = Math.abs(pt.vx);
    } else if (pt.x > 468) {
      pt.x = 468;
      pt.vx = -Math.abs(pt.vx);
    }
    if (pt.y < 138) {
      pt.y = 138;
      pt.vy = Math.abs(pt.vy) * 0.7;
    } else if (pt.y > 314) {
      pt.y = 314;
      pt.vy = -Math.abs(pt.vy);
    }

    pt.life -= dt;
    if (pt.life <= 0) {
      state.chamberTrails.splice(i, 1);
    }
  }

  for (let i = state.ventParticles.length - 1; i >= 0; i--) {
    const vp = state.ventParticles[i];
    vp.x += vp.vx * dt;
    vp.y += vp.vy * dt;
    vp.r += 6 * dt;
    vp.life -= dt;
    if (vp.life <= 0) state.ventParticles.splice(i, 1);
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  updateCoachMessage();
  syncHUD();
}

function updateCoachMessage() {
  const anySterile = state.bays.some((b) => b.hasTray && b.sterile);
  const anyMisaligned = state.bays.some((b) => b.hasTray && !b.aligned);
  const anyUnsealed = state.bays.some((b) => b.hasTray && b.aligned && !b.sealed);
  const anySealed = state.bays.some((b) => b.hasTray && b.aligned && b.sealed && !b.sterile);
  const anyLoaded = state.bays.some((b) => b.hasTray);
  const optimal = isInOptimalZone();

  const totalSec = Math.ceil(state.timeLeft);
  if (totalSec <= 10 && totalSec > 0 && state.mode === "playing") {
    ui.coachMessage.textContent = `HURRY! Only ${totalSec}s remaining — finish sterilizing & unloading your tray!`;
  } else if (state.doorManualOpen) {
    ui.coachMessage.textContent = "Circular door is unlocked! Click the door latch (or press O) to seal the chamber.";
  } else if (anySterile) {
    ui.coachMessage.textContent = "Tray is 100% STERILE! Click the glowing tray (or press Space) to unload & score!";
  } else if (anyMisaligned) {
    ui.coachMessage.textContent = "Tray MISALIGNED! Click the orange tray (or press Space) to center it into the brackets.";
  } else if (anyUnsealed) {
    ui.coachMessage.textContent = "Tray aligned! Click the amber tray (or press Space) to SEAL it.";
  } else if (!anyLoaded) {
    ui.coachMessage.textContent = state.levelId === 2
      ? "Click Tray Bays (or press 1 / 2 / Space) to load up to 2 trays in parallel!"
      : "Step 1/5: Click the Tray Bay (or press Space) to load a sterilization tray.";
  } else if (state.temp >= OPTIMAL.tempOverheat) {
    ui.coachMessage.textContent = "OVERHEATING WARNING! Hold S (Decrease Temp) immediately to cool below 135°C!";
  } else if (state.pressure >= OPTIMAL.pressureWarn) {
    ui.coachMessage.textContent = "HIGH PRESSURE WARNING! Hold Q (Decrease Pressure) below 230 kPa.";
  } else if (!state.cycleStarted && anySealed) {
    if (!isTemperatureInSafeRange()) {
      const tempDelta = state.temp < OPTIMAL.tempMin
        ? OPTIMAL.tempMin - state.temp
        : state.temp - OPTIMAL.tempMax;
      ui.coachMessage.textContent = state.temp < OPTIMAL.tempMin
        ? `Step 2/5: Temp is low (+${tempDelta.toFixed(1)}°C needed) — hold W into 121–135 °C.`
        : `Step 2/5: Temp is high (−${tempDelta.toFixed(1)}°C needed) — hold S into 121–135 °C.`;
    } else if (!isPressureInTargetRange()) {
      const pressDelta = state.pressure < OPTIMAL.pressureMin
        ? Math.ceil(OPTIMAL.pressureMin - state.pressure)
        : Math.ceil(state.pressure - OPTIMAL.pressureMax);
      ui.coachMessage.textContent = state.pressure < OPTIMAL.pressureMin
        ? `Step 2/5: Pressure is low (+${pressDelta} kPa needed) — hold E into 160–230 kPa.`
        : `Step 2/5: Pressure is high (−${pressDelta} kPa needed) — hold Q into 160–230 kPa.`;
    } else {
      ui.coachMessage.textContent = "Step 3/5: Both gauges SAFE! Click START CYCLE (or press C) to begin sterilization!";
    }
  } else if (state.cycleStarted) {
    if (!optimal) {
      const cues = [];
      if (!isTemperatureInSafeRange()) {
        cues.push(state.temp < OPTIMAL.tempMin ? "Temp +W" : "Temp −S");
      }
      if (!isPressureInTargetRange()) {
        cues.push(state.pressure < OPTIMAL.pressureMin ? "Press +E" : "Press −Q");
      }
      ui.coachMessage.textContent = `Step 4/5 PAUSED (${cues.join(", ")}): Re-enter 121–135°C & 160–230 kPa!`;
    } else {
      const activeBay = state.bays.find((b) => b.hasTray && b.sealed && !b.sterile);
      const pct = activeBay ? Math.round(activeBay.progress) : 0;
      ui.coachMessage.textContent = `Step 4/5: Sterilizing (${pct}%) — maintain safe Temp & Pressure until 100%!`;
    }
  }
}

function syncHUD() {
  const cfg = LEVELS[state.levelId];
  ui.levelValue.textContent = `${state.levelId} / 2`;
  ui.traysValue.textContent = `${state.traysCompleted} / ${cfg.targetTrays}`;
  ui.scoreValue.textContent = state.score;
  ui.comboValue.textContent = state.combo > 1 && state.comboTimer > 0
    ? `x${state.combo} (${state.comboTimer.toFixed(1)}s)`
    : `x${state.combo}`;
  ui.comboValue.classList.toggle("combo-hot", state.combo >= 2);
  if (ui.comboValue.parentElement && ui.comboValue.parentElement.classList) {
    ui.comboValue.parentElement.classList.toggle("combo-active-card", state.combo >= 3);
  }
  ui.bestScorePanel.textContent = state.bestScore;
  ui.pelletCountText.textContent = state.pelletsLeft;
  ui.btnRefuel.disabled = state.pelletsLeft <= 0;

  if (state.levelId === 1) {
    ui.objectiveText.textContent = `Sterilize ${cfg.targetTrays} tray within ${cfg.timeLimit}s (${state.traysCompleted}/${cfg.targetTrays} done)`;
  } else {
    const speedActive = Math.ceil(state.timeLeft) >= cfg.speedBonusThreshold;
    ui.objectiveText.textContent = speedActive
      ? `Sterilize ${cfg.targetTrays} trays in ${cfg.timeLimit}s • +300 Speed Bonus if ≥${cfg.speedBonusThreshold}s left`
      : `Sterilize ${cfg.targetTrays} trays before timer reaches 00:00 (${state.traysCompleted}/${cfg.targetTrays} done)`;
  }

  // Highlight Start Cycle button when tray is sealed & Temp/Pressure are aligned
  const hasReadyTray = state.bays.some((b) => b.hasTray && b.sealed && !b.sterile);
  const canStartCycle = hasReadyTray && isInOptimalZone() && !state.doorManualOpen && !state.cycleStarted;
  ui.btnStartCycle.classList.toggle("ready-glow", canStartCycle);
  ui.btnStartCycle.classList.toggle("cycle-running", state.cycleStarted);

  // Sync Educational Half-Life Decay Simulation Counter, Countdown & Progress
  const initialCount = cfg.initialParticles;
  const remainingCount = getRemainingParticleCount();
  const decayedPct = initialCount > 0 ? ((initialCount - remainingCount) / initialCount) * 100 : 0;
  const halfLivesElapsed = state.isotopeElapsed / cfg.halfLife;
  const nextHalfLifeSec = cfg.halfLife - (state.isotopeElapsed % cfg.halfLife);

  ui.halfLifeCountdown.textContent = `Next ½: ${nextHalfLifeSec.toFixed(1)}s`;
  ui.panelParticlesReadout.textContent = `${remainingCount} / ${initialCount}`;
  ui.panelInitialReadout.textContent = `Initial N₀: ${initialCount}`;
  ui.decayProgressFill.style.width = `${Math.max(0, Math.min(100, decayedPct))}%`;
  ui.decayProgressText.textContent = `Decayed: ${Math.round(decayedPct)}%`;
  ui.halfLivesElapsedText.textContent = `${halfLivesElapsed.toFixed(2)} t½`;
  if (ui.decayProgressFill.parentElement) {
    ui.decayProgressFill.parentElement.setAttribute("aria-valuenow", String(Math.round(decayedPct)));
  }

  // Sync Temperature Meter, Safe Range Indicator & Overheating Warning
  const safeTemp = clampTemperature(state.temp);
  const tState = getTemperatureState(safeTemp);
  const tempPct = ((safeTemp - OPTIMAL.tempMinLimit) / (OPTIMAL.tempMaxLimit - OPTIMAL.tempMinLimit)) * 100;

  ui.panelTempReadout.textContent = `${safeTemp.toFixed(1)} °C`;
  ui.panelTempReadout.style.color = tState.color;
  ui.tempStateBadge.textContent = tState.label;
  ui.tempStateBadge.className = `state-badge ${tState.cssClass}`;
  ui.tempRangeFill.style.width = `${Math.max(2, Math.min(98, tempPct))}%`;
  ui.tempRangeFill.style.background = tState.color;
  ui.tempMarker.style.left = `${Math.max(2, Math.min(98, tempPct))}%`;
  ui.overheatBanner.classList.toggle("hidden", safeTemp < OPTIMAL.tempOverheat);
  if (ui.tempRangeFill.parentElement) {
    ui.tempRangeFill.parentElement.setAttribute("aria-valuenow", String(Math.round(safeTemp)));
  }

  // Sync Digital Pressure Meter, Range Indicator & Safe/Unsafe State Badge
  const safePressure = clampPressure(state.pressure);
  const pState = getPressureState(safePressure);
  const pct = ((safePressure - OPTIMAL.pressureMinLimit) / (OPTIMAL.pressureMaxLimit - OPTIMAL.pressureMinLimit)) * 100;

  ui.panelPressureReadout.textContent = `${Math.round(safePressure)} kPa`;
  ui.panelPressureReadout.style.color = pState.color;
  ui.pressureStateBadge.textContent = pState.label;
  ui.pressureStateBadge.className = `state-badge ${pState.cssClass}`;
  ui.pressureRangeFill.style.width = `${Math.max(2, Math.min(98, pct))}%`;
  ui.pressureRangeFill.style.background = pState.color;
  ui.pressureMarker.style.left = `${Math.max(2, Math.min(98, pct))}%`;
  if (ui.pressureRangeFill.parentElement) {
    ui.pressureRangeFill.parentElement.setAttribute("aria-valuenow", String(Math.round(safePressure)));
  }

  // Format MM:SS timer & apply 10-second warning highlight
  const totalSec = Math.max(0, Math.ceil(state.timeLeft));
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");
  const isTenSecWarning = totalSec <= 10 && totalSec > 0 && state.mode === "playing";

  ui.timerValue.textContent = `${mins}:${secs}`;
  ui.timerValue.classList.toggle("timer-warn", totalSec <= 20 && totalSec > 10);
  ui.timerValue.classList.toggle("timer-danger", totalSec <= 10);
  ui.timerCard.classList.toggle("timer-alert-card", isTenSecWarning);
}

// --------------------------------------------------------------------------
// 6. 2D HTML5 CANVAS RENDERING
// --------------------------------------------------------------------------
function render() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawBackground();
  drawAutoclaveVessel();
  drawTrayBays();
  drawCircularDoor();
  drawIsotopeCoreChamber();
  drawRightTelemetryPanel();
  drawFloatingTexts();
}

function drawBackground() {
  const w = CANVAS_WIDTH;
  const h = CANVAS_HEIGHT;
  const t = state.animTime;
  const isAlert = state.pressure >= OPTIMAL.pressureWarn || state.temp >= OPTIMAL.tempOverheat;

  ctx.save();

  // 1. Dark Navy Laboratory Walls
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, "#040d1d");
  wallGrad.addColorStop(0.55, "#07162d");
  wallGrad.addColorStop(1, "#040b18");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Recessed bulkhead wall panels
  ctx.strokeStyle = "rgba(43, 140, 255, 0.14)";
  ctx.lineWidth = 1.5;
  const panelWidths = [168, 168, 168, 168, 168];
  let px = 0;
  for (const pw of panelWidths) {
    ctx.strokeRect(px + 4, 26, pw - 8, h - 72);
    px += pw;
  }

  // Subtle laboratory blueprint grid
  ctx.strokeStyle = "rgba(0, 229, 255, 0.05)";
  ctx.lineWidth = 1;
  for (let x = 28; x < w; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x, h - 34);
    ctx.stroke();
  }
  for (let y = 28; y < h - 34; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // 2. Glowing Blue Ceiling Lighting & Light Cones
  const ceilingLights = [125, 385, 655];
  for (const lx of ceilingLights) {
    const pulse = 0.85 + Math.sin(t * 2 + lx * 0.01) * 0.15;
    const cone = ctx.createRadialGradient(lx, 12, 8, lx, 150, 220);
    cone.addColorStop(0, `rgba(0, 229, 255, ${0.22 * pulse})`);
    cone.addColorStop(0.5, `rgba(43, 140, 255, ${0.09 * pulse})`);
    cone.addColorStop(1, "rgba(4, 13, 29, 0)");
    ctx.fillStyle = cone;
    ctx.fillRect(lx - 220, 0, 440, 380);
  }

  // Overhead steel ceiling beam
  ctx.fillStyle = "#08172d";
  ctx.fillRect(0, 0, w, 12);
  for (const lx of ceilingLights) {
    ctx.fillStyle = "#00e5ff";
    ctx.fillRect(lx - 42, 7, 84, 3);
  }

  // 3. Industrial Pipes (Overhead & Vertical Conduits)
  drawLabPipe(0, 20, w, 10, true);
  drawLabPipe(0, 42, 518, 8, true);
  drawLabPipe(514, 20, 10, h - 54, false);
  drawLabPipe(824, 20, 10, h - 54, false);

  // Connecting feeder pipes from left Cryo Cylinder into Autoclave coils
  drawLabPipe(40, 180, 18, 8, true);
  drawLabPipe(40, 228, 18, 8, true);

  // 4. Upper Wall Digital Displays & Control Panels
  drawDigitalOscilloscope(60, 10, 134, 34, t);
  drawWallDiagnosticDisplay(328, 10, 162, 34, t);

  // Left-wall Auxiliary Control Panel
  roundRect(ctx, 8, 66, 36, 68, 5);
  ctx.fillStyle = "#0a1c36";
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 229, 255, 0.38)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Mini glowing panel buttons & LEDs
  const ledColors = ["#00e5ff", "#1ff2a4", "#ffbe3d", "#2b8cff"];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = ledColors[i];
    ctx.fillRect(14, 75 + i * 13, 10, 6);
    ctx.fillStyle = "#193659";
    ctx.fillRect(27, 75 + i * 13, 10, 6);
  }

  // 5. Left Scientific Equipment: Cryo-Coolant Glass Cylinder + Lab Cabinet
  drawCryoCylinder(10, 146, 32, 138, t);
  drawEquipmentCabinet(8, 298, 36, 142);

  // 6. Warning Beacon Lights
  drawWarningBeacon(216, 18, t, isAlert);
  drawWarningBeacon(487, 18, t + 1.2, isAlert);

  // 7. Laboratory Metallic Floor Deck & Glowing Blue Trim
  ctx.fillStyle = "#051020";
  ctx.fillRect(0, h - 32, w, 32);

  const floorGlow = ctx.createLinearGradient(0, h - 34, 0, h - 26);
  floorGlow.addColorStop(0, "rgba(0, 229, 255, 0.48)");
  floorGlow.addColorStop(1, "rgba(0, 229, 255, 0)");
  ctx.fillStyle = floorGlow;
  ctx.fillRect(0, h - 33, w, 8);

  ctx.fillStyle = "#00e5ff";
  ctx.fillRect(0, h - 32, w, 2);

  // Subtle floor tile seams
  ctx.strokeStyle = "rgba(43, 140, 255, 0.2)";
  ctx.lineWidth = 1;
  for (let fx = 60; fx < w; fx += 90) {
    ctx.beginPath();
    ctx.moveTo(fx, h - 30);
    ctx.lineTo(fx - 18, h);
    ctx.stroke();
  }

  ctx.restore();
}

function drawLabPipe(x, y, w, h, horizontal) {
  const grad = horizontal
    ? ctx.createLinearGradient(x, y, x, y + h)
    : ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, "#10243d");
  grad.addColorStop(0.45, "#2b527a");
  grad.addColorStop(1, "#0b192c");

  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Pipe flange collars & glowing coolant line
  ctx.fillStyle = "#366494";
  if (horizontal && w > 80) {
    for (let cx = x + 48; cx < x + w - 20; cx += 110) {
      ctx.fillRect(cx, y - 2, 6, h + 4);
    }
    ctx.fillStyle = "rgba(0, 229, 255, 0.35)";
    ctx.fillRect(x, y + Math.floor(h / 2), w, 1.5);
  } else if (!horizontal && h > 80) {
    for (let cy = y + 48; cy < y + h - 20; cy += 95) {
      ctx.fillRect(x - 2, cy, w + 4, 6);
    }
    ctx.fillStyle = "rgba(0, 229, 255, 0.35)";
    ctx.fillRect(x + Math.floor(w / 2), y, 1.5, h);
  }
}

function drawDigitalOscilloscope(x, y, w, h, t) {
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = "#041122";
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 229, 255, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Animated cyan sine wave
  ctx.beginPath();
  for (let i = 0; i <= 36; i++) {
    const px = x + 8 + (i / 36) * (w - 16);
    const py = y + h / 2 + Math.sin(i * 0.45 - t * 4) * 9;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = "rgba(152, 184, 216, 0.8)";
  ctx.font = "bold 8px Consolas, monospace";
  ctx.textAlign = "left";
  ctx.fillText("FLUX WAVE", x + 7, y + 10);
}

function drawWallDiagnosticDisplay(x, y, w, h, t) {
  roundRect(ctx, x, y, w, h, 6);
  ctx.fillStyle = "#041122";
  ctx.fill();
  ctx.strokeStyle = "rgba(43, 140, 255, 0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#00e5ff";
  ctx.font = "bold 9px Consolas, monospace";
  ctx.textAlign = "left";
  ctx.fillText("LAB-04 // CONTAINMENT", x + 8, y + 12);

  // Animated mini telemetry equalizer bars
  for (let i = 0; i < 10; i++) {
    const barH = 6 + ((Math.sin(t * 3 + i * 0.9) + 1) / 2) * 12;
    ctx.fillStyle = i > 7 ? "#1ff2a4" : "#2b8cff";
    ctx.fillRect(x + 10 + i * 14, y + h - 5 - barH, 9, barH);
  }
}

function drawCryoCylinder(x, y, w, h, t) {
  // Glowing blue ambient halo behind cylinder
  const halo = ctx.createRadialGradient(x + w / 2, y + h / 2, 6, x + w / 2, y + h / 2, 58);
  halo.addColorStop(0, "rgba(0, 229, 255, 0.24)");
  halo.addColorStop(1, "rgba(0, 229, 255, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - 30, y - 10, w + 60, h + 20);

  // Glass tank body
  roundRect(ctx, x, y + 8, w, h - 16, 6);
  ctx.fillStyle = "rgba(5, 22, 44, 0.9)";
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 229, 255, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glowing cryogenic liquid
  const fluidGrad = ctx.createLinearGradient(x, y + 26, x + w, y + 26);
  fluidGrad.addColorStop(0, "rgba(0, 175, 255, 0.55)");
  fluidGrad.addColorStop(0.5, "rgba(0, 229, 255, 0.8)");
  fluidGrad.addColorStop(1, "rgba(0, 145, 235, 0.55)");
  roundRect(ctx, x + 3, y + 28, w - 6, h - 42, 4);
  ctx.fillStyle = fluidGrad;
  ctx.fill();

  // Rising cryo bubbles inside liquid
  ctx.fillStyle = "rgba(220, 250, 255, 0.85)";
  for (let i = 0; i < 5; i++) {
    const progress = ((t * 0.45 + i * 0.21) % 1);
    const bx = x + 9 + ((i * 7) % (w - 18));
    const by = y + h - 18 - progress * (h - 52);
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steel top & bottom end-caps
  ctx.fillStyle = "#1d3857";
  ctx.fillRect(x - 2, y, w + 4, 10);
  ctx.fillRect(x - 2, y + h - 10, w + 4, 10);
}

function drawEquipmentCabinet(x, y, w, h) {
  roundRect(ctx, x, y, w, h, 5);
  ctx.fillStyle = "#09182c";
  ctx.fill();
  ctx.strokeStyle = "rgba(43, 140, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Cooling vent louvers
  ctx.fillStyle = "#040d1b";
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(x + 6, y + 16 + i * 11, w - 12, 5);
  }

  // Status LEDs at bottom
  ctx.fillStyle = "#1ff2a4";
  ctx.fillRect(x + 8, y + h - 18, 6, 6);
  ctx.fillStyle = "#00e5ff";
  ctx.fillRect(x + 18, y + h - 18, 6, 6);
}

function drawWarningBeacon(x, y, t, isAlert) {
  const pulse = (Math.sin(t * (isAlert ? 9 : 2.5)) + 1) / 2;
  const color = isAlert
    ? `rgba(255, 75, 99, ${0.45 + pulse * 0.55})`
    : `rgba(0, 229, 255, ${0.25 + pulse * 0.45})`;

  // Glow aura
  const aura = ctx.createRadialGradient(x, y, 2, x, y, isAlert ? 36 : 22);
  aura.addColorStop(0, color);
  aura.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, isAlert ? 36 : 22, 0, Math.PI * 2);
  ctx.fill();

  // Metallic base & dome
  ctx.fillStyle = "#223954";
  ctx.fillRect(x - 8, y + 3, 16, 5);
  ctx.beginPath();
  ctx.arc(x, y + 3, 6, Math.PI, 0);
  ctx.fillStyle = isAlert ? "#ff4b63" : "#00e5ff";
  ctx.fill();
}

function drawAutoclaveVessel() {
  const vx = 54;
  const vy = 48;
  const vw = 456;
  const vh = 286;
  const optimal = isInOptimalZone();
  const isWarn = state.pressure >= OPTIMAL.pressureWarn || state.temp >= OPTIMAL.tempOverheat;
  const t = state.animTime;

  ctx.save();

  // Top Pressure Relief Vent Pipe
  ctx.fillStyle = activeInput.vent ? "#ffba38" : "#22364d";
  ctx.fillRect(264, 20, 32, 30);
  ctx.strokeStyle = "#486b8f";
  ctx.lineWidth = 2;
  ctx.strokeRect(264, 20, 32, 30);

  // Escaping Vent Steam Plumes
  for (const vp of state.ventParticles) {
    ctx.beginPath();
    ctx.arc(vp.x, vp.y, vp.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220, 240, 255, ${Math.max(0, vp.life * 0.7)})`;
    ctx.fill();
  }

  // Right Steam Inlet Pipe connecting into machine
  ctx.fillStyle = activeInput.steam ? "#00e5ff" : "#1f3247";
  ctx.fillRect(vx + vw - 2, 198, 22, 24);
  ctx.strokeStyle = "#486b8f";
  ctx.strokeRect(vx + vw - 2, 198, 22, 24);

  // Outer Heavy Autoclave Machine Housing
  const shellGrad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
  shellGrad.addColorStop(0, "#15253a");
  shellGrad.addColorStop(0.5, "#0f1c2e");
  shellGrad.addColorStop(1, "#0a1422");

  roundRect(ctx, vx, vy, vw, vh, 24);
  ctx.fillStyle = shellGrad;
  ctx.fill();
  ctx.strokeStyle = isWarn ? "#ff4d5a" : optimal ? "#1ff2a4" : "#3a628d";
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Upper Machine Instrumentation Crown (Pressure Gauge, Control Display, Temp Gauge, Safety Lights)
  roundRect(ctx, vx + 14, vy + 8, vw - 28, 66, 12);
  ctx.fillStyle = "#081424";
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Left & Right Machine Safety Warning Lights
  drawMachineSafetyLight(vx + 36, vy + 41, t, state.doorOpen < 0.15 && optimal, isWarn, "SEAL");
  drawMachineSafetyLight(vx + vw - 36, vy + 41, t + 0.8, false, isWarn, "SAFE");

  // Analog Pressure Gauge on Machine Crown (uses smooth displayPressure needle)
  drawAnalogGauge({
    cx: vx + 88,
    cy: vy + 41,
    r: 26,
    value: state.displayPressure,
    min: OPTIMAL.pressureMinLimit,
    max: OPTIMAL.pressureMaxLimit,
    optMin: OPTIMAL.pressureMin,
    optMax: OPTIMAL.pressureMax,
    dangerStart: OPTIMAL.pressureWarn,
    title: "PRESS",
    unitText: `${Math.round(state.pressure)}kPa`
  });

  // Central Machine Digital Control Display
  drawMachineControlDisplay(vx + 132, vy + 15, 192, 52, optimal, isWarn);

  // Analog Temperature Gauge on Machine Crown (uses smooth displayTemp needle)
  drawAnalogGauge({
    cx: vx + vw - 88,
    cy: vy + 41,
    r: 26,
    value: state.displayTemp,
    min: OPTIMAL.tempMinLimit,
    max: OPTIMAL.tempMaxLimit,
    optMin: OPTIMAL.tempMin,
    optMax: OPTIMAL.tempMax,
    dangerStart: OPTIMAL.tempOverheat,
    title: "TEMP",
    unitText: `${Math.round(state.temp)}°C`
  });

  // Coolant Jacket Coils on Left & Right Walls of Chamber
  ctx.fillStyle = activeInput.cool ? "#00e5ff" : "#1c334a";
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, vx - 9, vy + 94 + i * 44, 11, 24, 4);
    ctx.fill();
    roundRect(ctx, vx + vw - 2, vy + 94 + i * 44, 11, 24, 4);
    ctx.fill();
  }

  // Large Sealed Chamber Cavity
  const ix = vx + 22;
  const iy = vy + 82;
  const iw = vw - 44;
  const ih = vh - 96;

  const heatRatio = Math.max(0, Math.min(1, (state.temp - 40) / 110));
  const bgGrad = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  if (optimal && !state.doorManualOpen) {
    bgGrad.addColorStop(0, "rgba(14, 58, 52, 0.94)");
    bgGrad.addColorStop(1, "rgba(10, 28, 42, 0.96)");
  } else {
    bgGrad.addColorStop(0, `rgba(${Math.round(12 + heatRatio * 46)}, 26, 44, 0.95)`);
    bgGrad.addColorStop(1, `rgba(${Math.round(18 + heatRatio * 64)}, 22, 34, 0.97)`);
  }

  roundRect(ctx, ix, iy, iw, ih, 16);
  ctx.fillStyle = bgGrad;
  ctx.fill();
  if (isWarn) {
    const alertPulse = 0.14 + 0.14 * ((Math.sin(t * 9) + 1) / 2);
    ctx.fillStyle = `rgba(255, 75, 99, ${alertPulse.toFixed(3)})`;
    ctx.fill();
  }
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isWarn ? "#ff4b63" : optimal && !state.doorManualOpen ? "#1ff2a4" : "#2f537a";
  ctx.stroke();

  const hazardTimer = Math.max(state.unsafeTempTimer, state.unsafePressureTimer);
  if (hazardTimer > 0) {
    const hazardRatio = Math.min(1, hazardTimer / 3.5);
    const barW = iw - 40;
    ctx.fillStyle = "rgba(255, 75, 99, 0.28)";
    ctx.fillRect(ix + 20, iy + ih - 8, barW, 4);
    ctx.fillStyle = "#ff4b63";
    ctx.fillRect(ix + 20, iy + ih - 8, barW * hazardRatio, 4);
  }

  // Peripheral Pressure Bolts around Chamber Frame
  ctx.fillStyle = "#3c628a";
  for (let b = 0; b < 8; b++) {
    const bx = ix + 18 + (b / 7) * (iw - 36);
    ctx.beginPath();
    ctx.arc(bx, iy + 8, 2.5, 0, Math.PI * 2);
    ctx.arc(bx, iy + ih - 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Steam Particles & Animated Glowing Particle Trails clipped inside chamber
  ctx.save();
  roundRect(ctx, ix + 1, iy + 1, iw - 2, ih - 2, 15);
  ctx.clip();

  for (const p of state.steamParticles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(200, 242, 255, ${p.alpha * Math.min(1, p.life)})`;
    ctx.fill();
  }

  drawChamberParticleTrails();
  ctx.restore();

  ctx.restore();
}

function drawChamberParticleTrails() {
  for (const pt of state.chamberTrails) {
    const age = pt.maxLife - pt.life;
    const fadeIn = Math.min(1, age / 0.28);
    const fadeOut = Math.max(0, Math.min(1, pt.life / 0.45));
    const masterAlpha = fadeIn * fadeOut;
    if (masterAlpha <= 0.02) continue;

    // Fading trail segments from tail -> head
    const tLen = pt.trail.length;
    if (tLen >= 2) {
      ctx.lineCap = "round";
      for (let s = 1; s < tLen; s++) {
        const segRatio = s / tLen;
        ctx.beginPath();
        ctx.moveTo(pt.trail[s - 1].x, pt.trail[s - 1].y);
        ctx.lineTo(pt.trail[s].x, pt.trail[s].y);
        ctx.strokeStyle = `rgba(${pt.rgb}, ${masterAlpha * segRatio * 0.48})`;
        ctx.lineWidth = Math.max(0.6, pt.r * 1.35 * segRatio);
        ctx.stroke();
      }
      // Connect final trail point to current head
      ctx.beginPath();
      ctx.moveTo(pt.trail[tLen - 1].x, pt.trail[tLen - 1].y);
      ctx.lineTo(pt.x, pt.y);
      ctx.strokeStyle = `rgba(${pt.rgb}, ${masterAlpha * 0.62})`;
      ctx.lineWidth = pt.r * 1.4;
      ctx.stroke();
    }

    // Soft outer glow halo (lightweight concentric circle, zero shadowBlur overhead)
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * 2.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${pt.rgb}, ${masterAlpha * 0.22})`;
    ctx.fill();

    // Bright glowing particle core
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${pt.rgb}, ${masterAlpha * 0.92})`;
    ctx.fill();
  }
}

function drawAnalogGauge(opts) {
  const { cx, cy, r, value, min, max, optMin, optMax, dangerStart, title, unitText } = opts;
  const startAngle = Math.PI * 0.75;
  const sweepAngle = Math.PI * 1.5;

  ctx.save();

  // Metallic gauge housing
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#040c18";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#4b749f";
  ctx.stroke();

  // Green Optimal Arc
  const optA1 = startAngle + ((optMin - min) / (max - min)) * sweepAngle;
  const optA2 = startAngle + ((optMax - min) / (max - min)) * sweepAngle;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, optA1, optA2);
  ctx.strokeStyle = "#1ff2a4";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Red Danger Arc
  const danA1 = startAngle + ((dangerStart - min) / (max - min)) * sweepAngle;
  const danA2 = startAngle + sweepAngle;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, danA1, danA2);
  ctx.strokeStyle = "#ff4b63";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Tick Marks
  ctx.strokeStyle = "#6c8fb3";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const a = startAngle + (i / 8) * sweepAngle;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }

  // Needle
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const needleAngle = startAngle + ratio * sweepAngle;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAngle) * (r - 7), cy + Math.sin(needleAngle) * (r - 7));
  ctx.strokeStyle = value >= dangerStart ? "#ff4b63" : "#00e5ff";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Center pivot cap
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#e8f1fa";
  ctx.fill();

  // Label & Value Readout at bottom of dial
  ctx.textAlign = "center";
  ctx.fillStyle = "#8ea7c2";
  ctx.font = "bold 7px Consolas, monospace";
  ctx.fillText(title, cx, cy - 7);
  ctx.fillStyle = "#e8f1fa";
  ctx.font = "bold 8px Consolas, monospace";
  ctx.fillText(unitText, cx, cy + r - 6);

  ctx.restore();
}

function drawMachineControlDisplay(x, y, w, h, optimal, isWarn) {
  roundRect(ctx, x, y, w, h, 7);
  ctx.fillStyle = "#030c18";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = isWarn ? "#ff4b63" : optimal ? "#1ff2a4" : "#00e5ff";
  ctx.stroke();

  const statusText = state.doorManualOpen
    ? "DOOR UNLOCKED"
    : state.temp >= OPTIMAL.tempOverheat
      ? "OVERHEATING WARNING!"
      : isWarn
        ? "WARNING: HIGH LOAD"
        : state.cycleStarted && optimal
          ? "STERILIZATION ACTIVE"
          : state.cycleStarted
            ? "CYCLE PAUSED (ALIGN)"
            : "READY FOR ALIGNMENT";

  ctx.textAlign = "center";
  ctx.fillStyle = isWarn ? "#ff4b63" : optimal ? "#1ff2a4" : "#00e5ff";
  ctx.font = "bold 10px Consolas, monospace";
  ctx.fillText(statusText, x + w / 2, y + 15);

  ctx.fillStyle = "#cde3f7";
  ctx.font = "bold 11px Consolas, monospace";
  ctx.fillText(
    `${state.temp.toFixed(0)}°C  |  ${Math.round(state.pressure)} kPa`,
    x + w / 2,
    y + 32
  );

  // Door seal indicator strip inside control screen
  ctx.fillStyle = state.doorOpen > 0.2 ? "#ffbe3d" : "#1ff2a4";
  ctx.font = "bold 8px Consolas, monospace";
  ctx.fillText(
    state.doorOpen > 0.2 ? "HATCH: OPEN / CYCLING" : "HATCH: HERMETIC SEAL",
    x + w / 2,
    y + 45
  );
}

function drawMachineSafetyLight(x, y, t, isGreenOk, isWarn, label) {
  const pulse = (Math.sin(t * (isWarn ? 10 : 3)) + 1) / 2;
  const activeColor = isWarn
    ? "#ff4b63"
    : isGreenOk
      ? "#1ff2a4"
      : "#2b8cff";
  const alpha = isWarn ? 0.55 + pulse * 0.45 : 0.35 + pulse * 0.35;

  // Radial glow
  const glow = ctx.createRadialGradient(x, y - 3, 2, x, y - 3, isWarn ? 24 : 16);
  glow.addColorStop(0, isWarn ? `rgba(255, 75, 99, ${alpha})` : isGreenOk ? `rgba(31, 242, 164, ${alpha})` : `rgba(43, 140, 255, ${alpha})`);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y - 3, isWarn ? 24 : 16, 0, Math.PI * 2);
  ctx.fill();

  // Lamp housing & bulb
  ctx.fillStyle = "#1c334d";
  ctx.fillRect(x - 8, y + 3, 16, 6);
  ctx.beginPath();
  ctx.arc(x, y + 3, 7, Math.PI, 0);
  ctx.fillStyle = activeColor;
  ctx.fill();

  ctx.fillStyle = "#8ea7c2";
  ctx.font = "bold 7px Consolas, monospace";
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + 18);
}

function drawTrayBays() {
  hitboxes.bays = [];
  const count = state.bays.length;
  const bayW = 266;
  const bayH = count === 1 ? 98 : 72;
  const startX = 116;
  const startY = count === 1 ? 174 : 144;
  const gapY = 12;

  // Clip tray slide-in animations cleanly inside the inner chamber bounds
  ctx.save();
  roundRect(ctx, 78, 132, 396, 188, 12);
  ctx.clip();

  for (let i = 0; i < count; i++) {
    const bay = state.bays[i];
    const x = startX;
    const y = startY + i * (bayH + gapY);
    const isHovered = mouse.hoveredBay === i;
    const hitX = bay.hasTray ? x + Math.min(0, bay.alignOffset) : x;
    const hitW = bay.hasTray ? bayW + Math.abs(bay.alignOffset) : bayW;
    hitboxes.bays.push({ x: hitX, y, w: hitW, h: bayH, index: i });

    ctx.save();

    // Subtle steel tray rail track along bottom of bay
    ctx.fillStyle = "rgba(43, 140, 255, 0.22)";
    ctx.fillRect(x + 6, y + bayH - 3, bayW - 12, 2);

    if (!bay.hasTray) {
      // Empty rack slot
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = isHovered ? "#00e5ff" : "#3a5a7c";
      ctx.lineWidth = isHovered ? 2.5 : 2;
      roundRect(ctx, x, y, bayW, bayH, 10);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = isHovered ? "rgba(24, 52, 82, 0.72)" : "rgba(14, 28, 46, 0.55)";
      ctx.fill();

      ctx.fillStyle = "#9dc0e3";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        `BAY ${i + 1}: CLICK OR [SPACE] TO LOAD TRAY`,
        x + bayW / 2,
        y + bayH / 2 + 4
      );
    } else {
      // Smooth cubic ease-out for Tray Loading Slide Animation + Alignment Offset
      const ease = 1 - Math.pow(1 - bay.loadAnim, 3);
      const slideX = x + (1 - ease) * 145 + bay.alignOffset;
      const isLoading = bay.loadAnim < 1;
      const isAligned = bay.aligned;
      const isSealed = bay.sealed;
      const isSterile = bay.sterile;

      // Draw precision alignment target brackets when tray is misaligned (Level 2)
      if (!isAligned) {
        ctx.strokeStyle = "rgba(0, 229, 255, 0.72)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        roundRect(ctx, x, y, bayW, bayH, 10);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Determine Tray Status Indicator label & colors
      let statusLabel = "UNSEALED";
      let statusColor = "#ffbe3d";
      if (isLoading) {
        statusLabel = "LOADING...";
        statusColor = "#00e5ff";
      } else if (!isAligned) {
        statusLabel = "MISALIGNED";
        statusColor = "#ff8c3a";
      } else if (isSterile) {
        statusLabel = "STERILE 100%";
        statusColor = "#1ff2a4";
      } else if (isSealed) {
        if (!state.cycleStarted) {
          statusLabel = isInOptimalZone() ? "READY • START [C]" : "SEALED • ALIGN";
          statusColor = isInOptimalZone() ? "#1ff2a4" : "#38e4ff";
        } else {
          statusLabel = `STERILIZING ${Math.round(bay.progress)}%`;
          statusColor = "#00e5ff";
        }
      }

      // Outer Perforated Stainless-Steel Sterilization Tray Frame
      roundRect(ctx, slideX, y, bayW, bayH, 10);
      ctx.fillStyle = isSterile ? "#0e322b" : isSealed ? "#142436" : "#1f242c";
      ctx.fill();
      ctx.lineWidth = isHovered ? 3 : 2.2;
      ctx.strokeStyle = isHovered ? "#00e5ff" : statusColor;
      ctx.stroke();

      // Left Chemical Seal Indicator Strip
      roundRect(ctx, slideX + 8, y + 8, 11, bayH - 16, 4);
      ctx.fillStyle = statusColor;
      ctx.fill();

      // Tray Header & Status Indicator Pill
      ctx.textAlign = "left";
      ctx.fillStyle = "#edf6ff";
      ctx.font = "bold 11px Consolas, monospace";
      ctx.fillText(`TRAY #${i + 1}`, slideX + 26, y + 18);

      // Status Indicator Pill (Top Right of Tray)
      const pillW = 104;
      const pillH = 16;
      const pillX = slideX + bayW - pillW - 10;
      const pillY = y + 6;
      roundRect(ctx, pillX, pillY, pillW, pillH, 5);
      ctx.fillStyle = "rgba(4, 12, 24, 0.88)";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = statusColor;
      ctx.stroke();

      // Status LED dot
      ctx.beginPath();
      ctx.arc(pillX + 9, pillY + 8, 3, 0, Math.PI * 2);
      ctx.fillStyle = statusColor;
      ctx.fill();

      ctx.fillStyle = statusColor;
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "left";
      ctx.fillText(statusLabel, pillX + 16, pillY + 11);

      // Recessed Instrument Bed Holding Objects Inside the Tray
      const bedX = slideX + 26;
      const bedY = y + 25;
      const bedW = bayW - 36;
      const bedH = bayH - 42;
      roundRect(ctx, bedX, bedY, bedW, bedH, 6);
      ctx.fillStyle = "#08121f";
      ctx.fill();
      ctx.strokeStyle = "rgba(72, 116, 162, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();

        // Draw Objects Inside the Tray (scalpel, glass vial, clamp/syringe)
        drawTrayInstruments(bedX, bedY, bedW, bedH, bay.items, isSterile);

        // Sealed vs Unsealed Barrier Cover & Locking Clips
        if (!isSealed) {
          // Unsealed State: Raised open latch tabs & clear prompt
          ctx.fillStyle = "#ffbe3d";
          ctx.fillRect(bedX - 3, bedY - 2, 5, 8);
          ctx.fillRect(bedX + bedW - 2, bedY - 2, 5, 8);

          if (!isLoading) {
            ctx.fillStyle = !isAligned ? "rgba(255, 140, 58, 0.96)" : "rgba(255, 190, 61, 0.95)";
            ctx.font = "bold 9px Consolas, monospace";
            ctx.textAlign = "center";
            ctx.fillText(
              !isAligned ? "MISALIGNED — CLICK OR [SPACE] TO ALIGN" : "UNSEALED — CLICK OR [SPACE] TO SEAL",
              slideX + bayW / 2 + 6,
              y + bayH - 7
            );
          }
        } else {
          // Sealed State: Translucent sterile barrier film + clamped latches
          const sAnim = bay.sealAnim;
          roundRect(ctx, bedX, bedY, bedW, bedH, 6);
          ctx.fillStyle = isSterile
            ? `rgba(31, 242, 164, ${0.15 * sAnim})`
            : `rgba(0, 229, 255, ${0.14 * sAnim})`;
          ctx.fill();

          // Diagonal sterile barrier sheen
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(bedX + 12, bedY);
          ctx.lineTo(bedX + 36, bedY);
          ctx.lineTo(bedX + 16, bedY + bedH);
          ctx.lineTo(bedX - 4, bedY + bedH);
          ctx.closePath();
          ctx.fillStyle = `rgba(210, 250, 255, ${0.12 * sAnim})`;
          ctx.fill();
          ctx.restore();

          // Clamped side locking clips
          const clipSlide = sAnim * 4;
          ctx.fillStyle = isSterile ? "#1ff2a4" : "#00e5ff";
          ctx.fillRect(bedX - 4 + clipSlide, bedY + 4, 5, bedH - 8);
          ctx.fillRect(bedX + bedW - 1 - clipSlide, bedY + 4, 5, bedH - 8);

          // Bottom Sterilization Progress Bar
          const barX = slideX + 26;
          const barY = y + bayH - 13;
          const barW = bayW - 38;
          const barH = 7;

          roundRect(ctx, barX, barY, barW, barH, 4);
          ctx.fillStyle = "#060e19";
          ctx.fill();

          const fillW = Math.max(0, (bay.progress / 100) * barW);
          if (fillW > 0) {
            roundRect(ctx, barX, barY, fillW, barH, 4);
            ctx.fillStyle = isSterile ? "#1ff2a4" : "#00e5ff";
            ctx.fill();
          }
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function drawTrayInstruments(bx, by, bw, bh, items, isSterile) {
    const cy = by + bh / 2;
    const colW = bw / 3;
    const glowTint = isSterile ? "#8cffd9" : "#cde3f7";

    ctx.save();
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const cx = bx + colW * (idx + 0.5);

      if (item === "scalpel") {
        // Metallic handle + angled surgical blade
        ctx.fillStyle = "#3f7eb8";
        roundRect(ctx, cx - 22, cy - 3, 24, 6, 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 2, cy - 3);
        ctx.lineTo(cx + 20, cy - 1);
        ctx.lineTo(cx + 14, cy + 3);
        ctx.lineTo(cx + 2, cy + 3);
        ctx.closePath();
        ctx.fillStyle = glowTint;
        ctx.fill();
      } else if (item === "vial") {
        // Glass specimen vial with glowing liquid inside
        roundRect(ctx, cx - 18, cy - 6, 32, 12, 4);
        ctx.fillStyle = "rgba(18, 48, 78, 0.85)";
        ctx.fill();
        ctx.strokeStyle = "#82cfff";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        roundRect(ctx, cx - 14, cy - 3, 18, 6, 2);
        ctx.fillStyle = isSterile ? "#1ff2a4" : "#00e5ff";
        ctx.fill();

        // Metallic crimp cap
        ctx.fillStyle = "#98b8d8";
        ctx.fillRect(cx + 12, cy - 5, 6, 10);
      } else if (item === "clamp" || item === "forceps") {
        // Surgical clamp / forceps with twin finger rings
        ctx.strokeStyle = glowTint;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx - 16, cy - 4, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - 16, cy + 4, 4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - 12, cy - 3);
        ctx.lineTo(cx + 18, cy - 1);
        ctx.moveTo(cx - 12, cy + 3);
        ctx.lineTo(cx + 18, cy + 1);
        ctx.stroke();
      } else if (item === "syringe") {
        // Medical syringe barrel, plunger & needle
        ctx.fillStyle = "#6292bf";
        ctx.fillRect(cx - 22, cy - 1.5, 10, 3);
        ctx.fillRect(cx - 24, cy - 5, 3, 10);
        roundRect(ctx, cx - 12, cy - 4.5, 22, 9, 2);
        ctx.fillStyle = "rgba(18, 52, 82, 0.9)";
        ctx.fill();
        ctx.strokeStyle = glowTint;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = isSterile ? "#1ff2a4" : "#00e5ff";
        ctx.fillRect(cx - 8, cy - 2.5, 11, 5);
        // Needle tip
        ctx.strokeStyle = "#d9eeff";
        ctx.beginPath();
        ctx.moveTo(cx + 10, cy);
        ctx.lineTo(cx + 22, cy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCircularDoor() {
    const doorCenterX = 249;
    const doorCenterY = 226;
    const doorRadius = 92;
    const hingeX = 96;
    const open = state.doorOpen;

    // Phase 1 (0..0.2): Locking handwheel rotates & bolts retract
    const wheelSpin = open * Math.PI * 2.5;
    const boltOffset = Math.min(1, open / 0.25) * 9;

    // Phase 2 (0.15..1.0): Circular door swings open on its left hinge arm
    const swingProgress = Math.max(0, (open - 0.15) / 0.85);
    const swingAngle = swingProgress * (Math.PI * 0.62);
    const scaleX = Math.max(0.14, Math.cos(swingAngle));

    ctx.save();

    // Left heavy steel hinge arm
    ctx.fillStyle = "#2b4a6c";
    roundRect(ctx, hingeX - 8, doorCenterY - 26, 20, 52, 5);
    ctx.fill();
    ctx.strokeStyle = "#4d7aa8";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Clickable Door Latch Handle on right side of chamber (outside Tray Bays)
    const lhX = 402;
    const lhY = 203;
    const lhW = 74;
    const lhH = 46;
    hitboxes.doorHandle = { x: lhX, y: lhY, w: lhW, h: lhH };

    roundRect(ctx, lhX, lhY, lhW, lhH, 8);
    ctx.fillStyle = mouse.hoveredDoor ? "#163554" : "#0b1b30";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = mouse.hoveredDoor
      ? "#00e5ff"
      : open > 0.2
        ? "#ffbe3d"
        : "#1ff2a4";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = open > 0.2 ? "#ffbe3d" : "#1ff2a4";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText(open > 0.2 ? "DOOR OPEN" : "SEALED", lhX + lhW / 2, lhY + 19);
    ctx.fillStyle = "#98b8d8";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.fillText("Click / [O]", lhX + lhW / 2, lhY + 34);

    if (mouse.hoveredDoor && state.mode === "playing") {
      const breachRisk = !state.doorManualOpen && state.cycleStarted && state.pressure >= OPTIMAL.pressureMin;
      const tipText = breachRisk ? "PRESSURIZED — DO NOT OPEN!" : state.doorManualOpen ? "CLICK TO SEAL [O]" : "TOGGLE HATCH [O]";
      const tipW = breachRisk ? 170 : 126;
      const tipX = Math.min(lhX + lhW / 2 - tipW / 2, 488 - tipW);
      const tipY = lhY - 26;
      roundRect(ctx, tipX, tipY, tipW, 20, 5);
      ctx.fillStyle = breachRisk ? "rgba(48, 12, 22, 0.94)" : "rgba(6, 20, 38, 0.94)";
      ctx.fill();
      ctx.strokeStyle = breachRisk ? "#ff4b63" : "#00e5ff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = breachRisk ? "#ff7a8c" : "#00e5ff";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.fillText(tipText, tipX + tipW / 2, tipY + 13);
    }

    // Transform around the left hinge to swing the circular door in 2.5D perspective
    ctx.translate(hingeX, doorCenterY);
    ctx.scale(scaleX, 1);
    ctx.translate(doorCenterX - hingeX, 0);

    // Outer Circular Door Rim & Rubber Pressure Gasket
    ctx.beginPath();
    ctx.arc(0, 0, doorRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "#365c82";
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, doorRadius - 5, 0, Math.PI * 2);
    ctx.strokeStyle = "#08121f";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Translucent Armored Glass Porthole (lets player see trays & steam inside)
    const glassGrad = ctx.createRadialGradient(-20, -24, 10, 0, 0, doorRadius - 10);
    glassGrad.addColorStop(0, "rgba(130, 225, 255, 0.20)");
    glassGrad.addColorStop(0.7, "rgba(24, 72, 114, 0.14)");
    glassGrad.addColorStop(1, "rgba(8, 28, 52, 0.34)");
    ctx.beginPath();
    ctx.arc(0, 0, doorRadius - 8, 0, Math.PI * 2);
    ctx.fillStyle = glassGrad;
    ctx.fill();

    // Glass specular highlight arc
    ctx.beginPath();
    ctx.arc(0, 0, doorRadius - 16, Math.PI * 1.12, Math.PI * 1.45);
    ctx.strokeStyle = "rgba(210, 245, 255, 0.32)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // 8 Radial Locking Bolts (retract smoothly as door unlocks)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const br = doorRadius - 2 - boltOffset;
      const bx = Math.cos(a) * br;
      const by = Math.sin(a) * br;
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fillStyle = open > 0.2 ? "#ffbe3d" : "#00e5ff";
      ctx.fill();
    }

    // Rotating 4-Spoke Locking Handwheel on left-center hub of circular door
    ctx.save();
    ctx.translate(-doorRadius + 16, 0);
    ctx.rotate(wheelSpin);
    ctx.strokeStyle = "#6292bf";
    ctx.lineWidth = 3;
    for (let s = 0; s < 4; s++) {
      const sa = (s / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sa) * 16, Math.sin(sa) * 16);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.strokeStyle = "#88b6e0";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#00e5ff";
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  function drawIsotopeCoreChamber() {
    const cfg = LEVELS[state.levelId];
    const cx = 54;
    const cy = 342;
    const cw = 456;
    const ch = 108;
    const remainingCount = getRemainingParticleCount();
    const initialCount = cfg.initialParticles;
    const halfLivesElapsed = state.isotopeElapsed / cfg.halfLife;
    const nextHalfLifeSec = cfg.halfLife - (state.isotopeElapsed % cfg.halfLife);

    ctx.save();
    roundRect(ctx, cx, cy, cw, ch, 14);
    ctx.fillStyle = "#0b1523";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = state.refuelFlash > 0 ? "#c278ff" : "#28405a";
    ctx.stroke();

    // Header
    ctx.fillStyle = "#9db8d4";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(
      `HALF-LIFE DECAY CHAMBER (${cfg.isotopeName} | t½ = ${cfg.halfLife}s | N₀ = ${initialCount})`,
      cx + 14,
      cy + 18
    );

    // Particle Lattice Window (renders all N0 particles & their decay animation)
    const boxX = cx + 14;
    const boxY = cy + 26;
    const boxW = 252;
    const boxH = 54;

    roundRect(ctx, boxX, boxY, boxW, boxH, 8);
    ctx.fillStyle = "#050d18";
    ctx.fill();
    ctx.strokeStyle = "#2b4664";
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const p of state.isotopeParticles) {
      const px = boxX + 8 + ((p.col + 0.5) / p.cols) * (boxW - 16);
      const py = boxY + 5 + ((p.row + 0.5) / p.rows) * (boxH - 10);

      if (!p.decayed) {
        // Active radioactive nucleus gently pulsing
        const shimmer = 0.78 + Math.sin(state.animTime * 4 + p.phase) * 0.22;
        ctx.beginPath();
        ctx.arc(px, py, p.rows > 4 ? 2.1 : 3.0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(182, 120, 255, ${shimmer})`;
        ctx.fill();
      } else if (p.decayFlash > 0) {
        // Particle decay animation flash!
        ctx.beginPath();
        ctx.arc(px, py, (p.rows > 4 ? 3.5 : 5.0) * p.decayFlash + 1.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 229, 255, ${p.decayFlash})`;
        ctx.fill();
      } else {
        // Stable decayed daughter atom
        ctx.beginPath();
        ctx.arc(px, py, p.rows > 4 ? 1.3 : 1.7, 0, Math.PI * 2);
        ctx.fillStyle = "#23344a";
        ctx.fill();
      }
    }

    // Animated decay sparks emitted during particle decay events
    for (const db of state.decayBursts) {
      ctx.beginPath();
      ctx.arc(db.x, db.y, db.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 229, 255, ${Math.max(0, db.life * 2)})`;
      ctx.fill();
    }

    // Heater Coil Indicator beneath particle chamber
    ctx.fillStyle = activeInput.heat ? "#ff8e3c" : "#1c2d40";
    for (let i = 0; i < 8; i++) {
      roundRect(ctx, boxX + 8 + i * 30, boxY + boxH + 5, 20, 6, 3);
      ctx.fill();
    }
    ctx.fillStyle = activeInput.heat ? "#ffba38" : "#6c859e";
    ctx.font = "bold 9px Consolas, monospace";
    ctx.fillText(activeInput.heat ? "AUX HEATER: ACTIVE" : "AUX HEATER: STANDBY", boxX, cy + ch - 6);

    // Right Column: Remaining Particle Counter, Half-Life Countdown & Decay Progress
    const rightX = cx + cw - 16;
    ctx.textAlign = "right";
    ctx.fillStyle = remainingCount <= initialCount * 0.25 ? "#ffbe3d" : "#d8a8ff";
    ctx.font = "bold 17px Consolas, monospace";
    ctx.fillText(`${remainingCount} / ${initialCount}`, rightX, cy + 44);

    ctx.fillStyle = "#8ea7c2";
    ctx.font = "10px Consolas, monospace";
    ctx.fillText("Remaining Particles", rightX, cy + 58);

    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.fillText(`Next ½ in: ${nextHalfLifeSec.toFixed(1)}s`, rightX, cy + 75);

    ctx.fillStyle = "#98b8d8";
    ctx.font = "10px Consolas, monospace";
    ctx.fillText(
      `Decayed: ${Math.round(((initialCount - remainingCount) / initialCount) * 100)}% (${halfLivesElapsed.toFixed(2)} t½)`,
      rightX,
      cy + 92
    );

    ctx.restore();
  }

  function drawRightTelemetryPanel() {
    const px = 532;
    const py = 28;
    const pw = 286;
    const ph = 422;

    ctx.save();
    roundRect(ctx, px, py, pw, ph, 14);
    ctx.fillStyle = "#0c1520";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#243952";
    ctx.stroke();

    // Status Banner at top of telemetry panel
    const optimal = isInOptimalZone();
    roundRect(ctx, px + 14, py + 14, pw - 28, 34, 8);
    ctx.fillStyle = optimal ? "rgba(36, 229, 156, 0.16)" : "rgba(255, 186, 56, 0.14)";
    ctx.fill();
    ctx.strokeStyle = optimal ? "#24e59c" : "#ffba38";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = optimal ? "#24e59c" : "#ffba38";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(
      optimal ? "STERILIZATION ZONE: OPTIMAL" : "ADJUST TO GREEN TARGET BAND",
      px + pw / 2,
      py + 35
    );

    // 1. Temperature Meter
    drawTargetBar({
      x: px + 16,
      y: py + 66,
      w: pw - 32,
      label: "TEMPERATURE",
      valueText: `${state.temp.toFixed(1)} °C`,
      value: state.temp,
      min: OPTIMAL.tempMinLimit,
      max: OPTIMAL.tempMaxLimit,
      optMin: OPTIMAL.tempMin,
      optMax: OPTIMAL.tempMax,
      dangerAt: OPTIMAL.tempOverheat,
      targetLabel: "Target: 121–135 °C",
      fillColor: state.temp > OPTIMAL.tempMax ? "#ff4d5a" : state.temp >= OPTIMAL.tempMin ? "#24e59c" : "#ff8e3c"
    });

    // 2. Pressure Meter
    drawTargetBar({
      x: px + 16,
      y: py + 150,
      w: pw - 32,
      label: "CHAMBER PRESSURE",
      valueText: `${Math.round(state.pressure)} kPa`,
      value: state.pressure,
      min: OPTIMAL.pressureMinLimit,
      max: OPTIMAL.pressureMaxLimit,
      optMin: OPTIMAL.pressureMin,
      optMax: OPTIMAL.pressureMax,
      dangerAt: OPTIMAL.pressureWarn,
      targetLabel: "Target: 160–230 kPa (Limit 300)",
      fillColor:
        state.pressure >= OPTIMAL.pressureWarn
          ? "#ff4d5a"
          : state.pressure >= OPTIMAL.pressureMin && state.pressure <= OPTIMAL.pressureMax
            ? "#24e59c"
            : "#38e4ff"
    });

    // 3. Live Half-Life Exponential Decay Curve Graph
    drawHalfLifeGraph(px + 16, py + 242, pw - 32, 162);

    ctx.restore();
  }

  function drawTargetBar(opts) {
    const { x, y, w, label, valueText, value, min, max, optMin, optMax, dangerAt, targetLabel, fillColor } = opts;

    ctx.save();
    ctx.textAlign = "left";
    ctx.fillStyle = "#8ea7c2";
    ctx.font = "bold 11px Consolas, monospace";
    ctx.fillText(label, x, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#e8f1fa";
    ctx.font = "bold 14px Consolas, monospace";
    ctx.fillText(valueText, x + w, y);

    // Track background
    const trackY = y + 10;
    const trackH = 22;
    roundRect(ctx, x, trackY, w, trackH, 6);
    ctx.fillStyle = "#070d14";
    ctx.fill();
    ctx.strokeStyle = "#273e57";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Green Optimal Target Window Highlight
    const optStartRatio = (optMin - min) / (max - min);
    const optEndRatio = (optMax - min) / (max - min);
    const optX = x + optStartRatio * w;
    const optW = (optEndRatio - optStartRatio) * w;

    ctx.fillStyle = "rgba(36, 229, 156, 0.25)";
    ctx.fillRect(optX, trackY + 2, optW, trackH - 4);
    ctx.strokeStyle = "#24e59c";
    ctx.strokeRect(optX, trackY + 1, optW, trackH - 2);

    // Red Danger Zone Highlight
    if (typeof dangerAt === "number") {
      const dangerRatio = (dangerAt - min) / (max - min);
      const dangerX = x + dangerRatio * w;
      ctx.fillStyle = "rgba(255, 75, 99, 0.24)";
      ctx.fillRect(dangerX, trackY + 2, Math.max(0, x + w - dangerX), trackH - 4);
      ctx.strokeStyle = "#ff4b63";
      ctx.beginPath();
      ctx.moveTo(dangerX, trackY + 1);
      ctx.lineTo(dangerX, trackY + trackH - 1);
      ctx.stroke();
    }

    // Value Indicator Marker Line
    const valRatio = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const markerX = x + valRatio * w;

    ctx.fillStyle = fillColor;
    roundRect(ctx, markerX - 4, trackY - 3, 8, trackH + 6, 3);
    ctx.fill();

    // Target label underneath
    ctx.textAlign = "left";
    ctx.fillStyle = "#7a95b0";
    ctx.font = "11px Consolas, monospace";
    ctx.fillText(targetLabel, x, trackY + 38);

    ctx.restore();
  }

  function drawHalfLifeGraph(x, y, w, h) {
    const cfg = LEVELS[state.levelId];

    ctx.save();
    roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = "#070d14";
    ctx.fill();
    ctx.strokeStyle = "#243952";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#9db8d4";
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("HALF-LIFE DECAY  N(t)=N₀·(½)^(t/t½)", x + 10, y + 18);

    const gx = x + 28;
    const gy = y + 30;
    const gw = w - 42;
    const gh = h - 54;

    // Axes
    ctx.strokeStyle = "#2f4a68";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx, gy + gh);
    ctx.lineTo(gx + gw, gy + gh);
    ctx.stroke();

    // Dashed half-life markers (1 t½, 2 t½, 3 t½)
    ctx.fillStyle = "#6c859e";
    ctx.font = "10px Consolas, monospace";
    ctx.textAlign = "center";
    for (let hl = 1; hl <= 3; hl++) {
      const mx = gx + (hl / 3) * gw;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, gy);
      ctx.lineTo(mx, gy + gh);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillText(`${hl}t½`, mx, gy + gh + 14);
    }

    // Theoretical Exponential Curve over 3 half-lives
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const tNorm = (i / 60) * 3; // 0 to 3 half-lives
      const act = Math.pow(0.5, tNorm);
      const px = gx + (tNorm / 3) * gw;
      const py = gy + (1 - act) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "#9c6eff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Live dot showing current isotope state on the decay curve
    const curHalfLives = Math.min(3, state.isotopeElapsed / cfg.halfLife);
    const curAct = Math.pow(0.5, curHalfLives);
    const dotX = gx + (curHalfLives / 3) * gw;
    const dotY = gy + (1 - curAct) * gh;

    ctx.beginPath();
    ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56, 228, 255, 0.32)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(dotX, dotY, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#38e4ff";
    ctx.fill();

    ctx.restore();
  }

  function drawFloatingTexts() {
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.font = "bold 13px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // --------------------------------------------------------------------------
  // 7. MAIN ANIMATION LOOP (Fixed-Timestep Physics + requestAnimationFrame)
  // --------------------------------------------------------------------------
  const FIXED_DT = 1 / 60;
  const MAX_PHYSICS_STEPS = 5;
  let physicsAccumulator = 0;
  let lastTime = performance.now();

  function gameLoop(now) {
    // Clamp frame delta to avoid simulation spikes after tab switches
    const frameDt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
    lastTime = now;
    state.animTime += frameDt;

    if (state.mode === "playing") {
      physicsAccumulator += frameDt;
      let steps = 0;
      while (physicsAccumulator >= FIXED_DT && steps < MAX_PHYSICS_STEPS) {
        update(FIXED_DT);
        physicsAccumulator -= FIXED_DT;
        steps += 1;
      }
      if (steps >= MAX_PHYSICS_STEPS) {
        physicsAccumulator = 0;
      }
    } else {
      physicsAccumulator = 0;
    }

    // Smoothly interpolate analog gauge display needles & update continuous machine operating hum
    const lerpRate = Math.min(1, 10 * frameDt);
    state.displayTemp += (state.temp - state.displayTemp) * lerpRate;
    state.displayPressure += (state.pressure - state.displayPressure) * lerpRate;

    const machineOperating = state.mode === "playing" && (state.cycleStarted || activeInput.heat || activeInput.steam);
    sound.setMachineHum(machineOperating, isInOptimalZone());

    render();

    requestAnimationFrame(gameLoop);
  }

  initCanvas();
  window.addEventListener("resize", initCanvas);
  sound.enabled = !loadMutePreference();
  applyMuteUI();
  ui.bestScoreStart.textContent = state.bestScore;
  state.bays = createTrayBays(1);
  state.isotopeParticles = createIsotopeParticles(LEVELS[1].initialParticles, LEVELS[1].halfLife);
  for (let i = 0; i < 12; i++) {
    spawnChamberTrailParticle(true);
  }
  syncHUD();
  requestAnimationFrame(gameLoop);
