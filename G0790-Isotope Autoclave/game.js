(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levelEl = document.getElementById("levelValue");
  const timerEl = document.getElementById("timerValue");
  const scoreEl = document.getElementById("scoreValue");
  const bestEl = document.getElementById("bestValue");
  const comboEl = document.getElementById("comboValue");
  const tempTextEl = document.getElementById("tempText");
  const tempBarEl = document.getElementById("tempBar");
  const tempStateEl = document.getElementById("tempState");
  const pressureTextEl = document.getElementById("pressureText");
  const pressureBarEl = document.getElementById("pressureBar");
  const pressureStateEl = document.getElementById("pressureState");
  const eduNoteEl = document.getElementById("eduNote");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const mainMenuBtn = document.getElementById("mainMenuBtn");
  const instructionsPanel = document.getElementById("instructionsPanel");
  const levelSelect = document.getElementById("levelSelect");
  const muteBtn = document.getElementById("muteBtn");
  const restartBtn = document.getElementById("restartBtn");
  const heatBtn = document.getElementById("heatBtn");
  const ventBtn = document.getElementById("ventBtn");

  const LEVELS = [
    {
      id: 1,
      name: "Level 1: Basic Autoclave Alignment",
      timeLimit: 60,
      trays: [
        { id: 1, isotope: "Tc-99m", halfLifeSim: 18, realHalfLife: "6.0 hours", color: "#38bdf8", activity: 100, sterilization: 0 },
        { id: 2, isotope: "Co-60", halfLifeSim: 30, realHalfLife: "5.27 years", color: "#a78bfa", activity: 100, sterilization: 0 }
      ]
    },
    {
      id: 2,
      name: "Level 2: Advanced Autoclave Challenge",
      timeLimit: 85,
      trays: [
        { id: 1, isotope: "I-131", halfLifeSim: 14, realHalfLife: "8.0 days", color: "#fbbf24", activity: 100, sterilization: 0 },
        { id: 2, isotope: "Cs-137", halfLifeSim: 26, realHalfLife: "30.1 years", color: "#34d399", activity: 100, sterilization: 0 },
        { id: 3, isotope: "Tc-99m", halfLifeSim: 18, realHalfLife: "6.0 hours", color: "#38bdf8", activity: 100, sterilization: 0 }
      ]
    },
    {
      id: 3,
      name: "Level 3: Critical Isotope Containment",
      timeLimit: 75,
      trays: [
        { id: 1, isotope: "Pu-239", halfLifeSim: 12, realHalfLife: "24,110 years", color: "#f87171", activity: 100, sterilization: 0 },
        { id: 2, isotope: "I-131", halfLifeSim: 14, realHalfLife: "8.0 days", color: "#fbbf24", activity: 100, sterilization: 0 },
        { id: 3, isotope: "Cs-137", halfLifeSim: 20, realHalfLife: "30.1 years", color: "#34d399", activity: 100, sterilization: 0 },
        { id: 4, isotope: "Co-60", halfLifeSim: 24, realHalfLife: "5.27 years", color: "#a78bfa", activity: 100, sterilization: 0 }
      ]
    }
  ];

  // ==========================================
  // PROCEDURAL WEB AUDIO (No External Assets)
  // ==========================================
  let audioCtx = null;
  let muted = false;
  let lastWarnSound = 0;

  function playTone(freq, duration = 0.08, type = "sine", vol = 0.08) {
    if (muted) return;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  function playClick() { playTone(680, 0.05, "triangle", 0.07); }
  function playMachinePulse() { playTone(140, 0.08, "sawtooth", 0.025); }
  function playWarning() {
    const now = performance.now();
    if (now - lastWarnSound > 900) {
      lastWarnSound = now;
      playTone(880, 0.12, "square", 0.05);
    }
  }
  function playSuccess() {
    playTone(523.25, 0.12, "sine", 0.08);
    setTimeout(() => playTone(659.25, 0.12, "sine", 0.08), 110);
    setTimeout(() => playTone(783.99, 0.22, "sine", 0.09), 220);
  }
  function playFailure() {
    playTone(330, 0.16, "sawtooth", 0.07);
    setTimeout(() => playTone(220, 0.28, "sawtooth", 0.07), 160);
  }

  const STORAGE_KEY = "g0790_isotope_autoclave_best";

  const state = {
    running: false,
    paused: false,
    levelIndex: 0,
    timeLeft: 60,
    score: 0,
    best: Number(localStorage.getItem(STORAGE_KEY) || 0),
    combo: 1,
    safeTickTimer: 0,
    temperature: 25, // 25°C to 160°C
    pressure: 0,     // 0 to 45 PSI
    heating: false,
    venting: false,
    doorOpen: false,
    doorProgress: 1, // 1 = open, 0 = closed/sealed
    selectedTrayIndex: 0,
    trays: [],
    steamParticles: [],
    lastTime: 0
  };

  function loadLevel(index) {
    const lvl = LEVELS[index];
    state.levelIndex = index;
    state.timeLeft = lvl.timeLimit;
    state.temperature = 25;
    state.pressure = 0;
    state.heating = false;
    state.venting = false;
    state.doorOpen = false;
    state.doorProgress = 1; // Animates closed on start
    state.selectedTrayIndex = 0;
    state.steamParticles = [];
    state.trays = lvl.trays.map((t, i) => ({
      ...t,
      x: 158 + i * (460 / lvl.trays.length),
      y: index >= 1 && i % 2 === 1 ? 195 : 225, // Staggered alignment in Levels 2 & 3
      w: lvl.trays.length === 4 ? 105 : 130,
      h: 115,
      loaded: false,
      sealed: false,
      loadProgress: 0, // 0 = outside/unloaded, 1 = loaded inside chamber
      initialParticles: 64,
      remainingParticles: 64,
      halfLifeCountdown: t.halfLifeSim,
      alignmentRewarded: false,
      sterilizedRewarded: false
    }));
    state.running = true;
    state.paused = false;
    overlay.classList.add("hidden");
    if (mainMenuBtn) mainMenuBtn.classList.add("hidden");
    updateEduNote();
    updateHUD();
  }

  function updateEduNote() {
    const tray = state.trays[state.selectedTrayIndex];
    if (!tray) return;
    const rem = Math.round(tray.remainingParticles);
    const decayedPct = Math.round(((tray.initialParticles - rem) / tray.initialParticles) * 100);
    eduNoteEl.textContent =
      `[Game Sim] ${tray.isotope} (t½=${tray.realHalfLife}) | Particles: ${rem}/${tray.initialParticles} | Next t½: ${Math.ceil(tray.halfLifeCountdown)}s | Decayed: ${decayedPct}%`;
  }

  function isInSterilizationZone() {
    return (
      state.temperature >= 121 &&
      state.temperature <= 134 &&
      state.pressure >= 15 &&
      state.pressure <= 30
    );
  }

  function spawnSteam(count = 2) {
    if (state.steamParticles.length > 45) return;
    const colors = ["#22d3ee", "#38bdf8", "#a5f3fc"];
    for (let i = 0; i < count; i++) {
      const speed = 28 + Math.random() * 65; // Varied particle speeds
      state.steamParticles.push({
        x: 160 + Math.random() * 460,
        y: 375 + Math.random() * 25,
        vx: (Math.random() - 0.5) * 36,
        vy: -speed,
        life: 1.0,
        size: 2 + Math.random() * 3.5,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  function updateHUD() {
    levelEl.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
    timerEl.textContent = `${Math.ceil(state.timeLeft)}s`;
    timerEl.style.color = state.timeLeft <= 10 && state.running ? "#f87171" : "#22d3ee";
    scoreEl.textContent = state.score;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem(STORAGE_KEY, String(state.best));
    }
    if (bestEl) bestEl.textContent = state.best;
    if (comboEl) comboEl.textContent = `${state.combo}x`;

    tempTextEl.textContent = `${Math.round(state.temperature)}°C`;
    const tempPct = Math.min(100, Math.max(0, ((state.temperature - 25) / 135) * 100));
    tempBarEl.style.width = `${tempPct}%`;

    if (tempStateEl) {
      if (state.temperature > 134) {
        tempStateEl.textContent = "OVERHEATING!";
        tempStateEl.style.color = "#f87171";
      } else if (state.temperature >= 121) {
        tempStateEl.textContent = "SAFE";
        tempStateEl.style.color = "#34d399";
      } else {
        tempStateEl.textContent = "LOW";
        tempStateEl.style.color = "#94a3b8";
      }
    }

    pressureTextEl.textContent = `${Math.round(state.pressure)} PSI`;
    const presPct = Math.min(100, Math.max(0, (state.pressure / 45) * 100));
    pressureBarEl.style.width = `${presPct}%`;

    if (pressureStateEl) {
      if (state.pressure > 30) {
        pressureStateEl.textContent = "UNSAFE HIGH";
        pressureStateEl.style.color = "#f87171";
      } else if (state.pressure >= 15) {
        pressureStateEl.textContent = "SAFE";
        pressureStateEl.style.color = "#34d399";
      } else {
        pressureStateEl.textContent = "LOW";
        pressureStateEl.style.color = "#94a3b8";
      }
    }
  }

  function completeLevel() {
    state.running = false;
    state.doorOpen = true;
    playSuccess();
    const timeBonus = Math.round(state.timeLeft * 10);
    state.score += timeBonus;
    updateHUD();

    if (state.levelIndex + 1 < LEVELS.length) {
      const nextNum = state.levelIndex + 2;
      overlayTitle.textContent = `Victory — Level ${state.levelIndex + 1} Complete!`;
      overlayDesc.textContent = `All sealed trays sterilized safely! Time bonus: +${timeBonus} pts. Score: ${state.score}.`;
      startBtn.textContent = `Start Level ${nextNum}`;
    } else {
      overlayTitle.textContent = "Victory — All Cycles Complete!";
      overlayDesc.textContent = `Outstanding laboratory control! Final Score: ${state.score} | Best: ${state.best}.`;
      startBtn.textContent = "Play Again";
    }
    if (mainMenuBtn) mainMenuBtn.classList.remove("hidden");
    overlay.classList.remove("hidden");
  }

  function failLevel(reason = "The cycle timer ran out before all trays were sterilized.") {
    state.running = false;
    playFailure();
    overlayTitle.textContent = "Cycle Failed";
    overlayDesc.textContent = `${reason} Final Score: ${state.score}.`;
    startBtn.textContent = "Try Again";
    if (mainMenuBtn) mainMenuBtn.classList.remove("hidden");
    overlay.classList.remove("hidden");
  }

  function update(dt) {
    // Smoothly animate autoclave circular door
    const targetDoor = state.doorOpen ? 1 : 0;
    state.doorProgress += (targetDoor - state.doorProgress) * Math.min(1, dt * 4);

    if (!state.running || state.paused) return;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHUD();
      failLevel("Time expired before all trays were sterilized.");
      return;
    }

    // Critical unsafe pressure or temperature failure
    if (state.pressure >= 42) {
      updateHUD();
      failLevel("Critical overpressure (> 42 PSI) triggered emergency shutdown.");
      return;
    }
    if (state.temperature >= 150) {
      updateHUD();
      failLevel("Critical overheat (> 150°C) triggered emergency shutdown.");
      return;
    }

    // Temperature & Pressure physics (Easy, forgiving)
    if (state.heating) {
      state.temperature = Math.min(160, state.temperature + 26 * dt);
      state.pressure = Math.min(45, state.pressure + 7.5 * dt);
      spawnSteam(1);
      if (Math.random() < 0.15) playMachinePulse();
    } else {
      state.temperature = Math.max(25, state.temperature - 5 * dt);
      state.pressure = Math.max(0, state.pressure - 1.5 * dt);
    }

    if (state.venting) {
      state.temperature = Math.max(25, state.temperature - 18 * dt);
      state.pressure = Math.max(0, state.pressure - 10 * dt);
      spawnSteam(2);
    }

    // Level 2 & 3: Changing pressure conditions, temperature drift & moving particle trails
    if (state.levelIndex >= 1) {
      const intensity = state.levelIndex === 2 ? 1.6 : 1.0;
      state.pressure = Math.min(45, Math.max(0, state.pressure + Math.sin(state.timeLeft * 0.9 * intensity) * 2.2 * intensity * dt));
      state.temperature = Math.min(160, Math.max(25, state.temperature + 1.8 * intensity * dt));
      if (Math.random() < 0.25 * intensity) spawnSteam(1);
    }

    const inZone = isInSterilizationZone();
    if (state.temperature > 134 || state.pressure > 30) {
      state.combo = 1; // Reset combo on unsafe conditions
      playWarning();
    } else if (state.timeLeft <= 10) {
      playWarning();
    } else if (inZone) {
      state.safeTickTimer += dt;
      if (state.safeTickTimer >= 1) {
        state.safeTickTimer -= 1;
        state.score += 10 * state.combo;
      }
    }
    let allSterilized = true;

    for (const tray of state.trays) {
      // Tray loading animation
      const targetLoad = tray.loaded ? 1 : 0;
      tray.loadProgress += (targetLoad - tray.loadProgress) * Math.min(1, dt * 6);

      // Half-life exponential decay: N(t) = N0 * 0.5^(dt / halfLife)
      const prevRounded = Math.round(tray.remainingParticles);
      tray.activity *= Math.pow(0.5, dt / tray.halfLifeSim);
      tray.remainingParticles = tray.initialParticles * (tray.activity / 100);
      tray.halfLifeCountdown -= dt;
      if (tray.halfLifeCountdown <= 0) {
        tray.halfLifeCountdown += tray.halfLifeSim;
      }

      // Particle decay animation when particle count drops
      if (Math.round(tray.remainingParticles) < prevRounded) {
        state.steamParticles.push({
          x: tray.x + tray.w / 2 + (Math.random() - 0.5) * 60,
          y: tray.y + 30,
          vx: (Math.random() - 0.5) * 30,
          vy: -25 - Math.random() * 20,
          life: 0.7,
          size: 3
        });
      }

      if (tray.sterilization < 100) {
        allSterilized = false;
        // Must be loaded & sealed before sterilization can progress
        if (inZone && tray.loaded && tray.sealed && tray.loadProgress > 0.9) {
          tray.sterilization = Math.min(100, tray.sterilization + 14 * dt);
          if (tray.sterilization >= 100 && !tray.sterilizedRewarded) {
            tray.sterilizedRewarded = true;
            state.score += 250 * state.combo;
            state.combo = Math.min(5, state.combo + 1);
          }
        }
      }
    }

    // Update steam particles
    for (let i = state.steamParticles.length - 1; i >= 0; i--) {
      const p = state.steamParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.9;
      if (p.life <= 0) state.steamParticles.splice(i, 1);
    }

    updateEduNote();
    updateHUD();

    if (allSterilized) {
      completeLevel();
    }
  }

  function drawLabBackground(inZone, isOver) {
    // 1. Laboratory Walls & Subtle Panel Seams
    const wallGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    wallGrad.addColorStop(0, "#071021");
    wallGrad.addColorStop(1, "#040812");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 120; x < canvas.width; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    // 2. Glowing Blue Ceiling Light Strips
    ctx.save();
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "rgba(34, 211, 238, 0.55)";
    ctx.fillRect(180, 12, 200, 4);
    ctx.fillRect(520, 12, 200, 4);
    ctx.restore();

    // 3. Overhead & Side Pipes
    ctx.fillStyle = "#162238";
    ctx.fillRect(0, 26, canvas.width, 10);
    ctx.fillRect(18, 36, 12, canvas.height - 76);
    ctx.fillRect(canvas.width - 30, 36, 12, canvas.height - 76);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.strokeRect(0, 26, canvas.width, 10);

    // 4. Warning Lights (Top Corners)
    const warnColor = isOver ? "#f87171" : inZone ? "#34d399" : "#38bdf8";
    [68, canvas.width - 68].forEach((lx) => {
      ctx.save();
      ctx.shadowColor = warnColor;
      ctx.shadowBlur = 14;
      ctx.fillStyle = warnColor;
      ctx.beginPath();
      ctx.arc(lx, 58, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 5. Left Scientific Equipment & Digital Display
    ctx.fillStyle = "#0b1528";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.fillRect(52, 120, 66, 260);
    ctx.strokeRect(52, 120, 66, 260);

    // Digital Display Screen on Left Rack
    ctx.fillStyle = "#041222";
    ctx.fillRect(60, 134, 50, 36);
    ctx.strokeStyle = "#22d3ee";
    ctx.strokeRect(60, 134, 50, 36);
    ctx.fillStyle = "#22d3ee";
    ctx.font = "9px monospace";
    ctx.textAlign = "left";
    ctx.fillText("SYS:OK", 65, 149);
    ctx.fillText("RAD:0.2", 65, 162);

    // 6. Right Control Panel & Status LEDs
    ctx.fillStyle = "#0b1528";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.fillRect(canvas.width - 118, 120, 66, 260);
    ctx.strokeRect(canvas.width - 118, 120, 66, 260);

    for (let r = 0; r < 4; r++) {
      ctx.fillStyle = r === 0 && isOver ? "#f87171" : "#38bdf8";
      ctx.fillRect(canvas.width - 106, 140 + r * 18, 10, 8);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(canvas.width - 90, 140 + r * 18, 28, 8);
    }

    // 7. Lab Floor Platform
    ctx.fillStyle = "#0a1324";
    ctx.fillRect(40, canvas.height - 42, canvas.width - 80, 42);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.beginPath();
    ctx.moveTo(40, canvas.height - 42);
    ctx.lineTo(canvas.width - 40, canvas.height - 42);
    ctx.stroke();
  }

  function drawDial(cx, cy, radius, ratio, label, color) {
    ctx.save();
    ctx.fillStyle = "#040914";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const angle = Math.PI * 0.75 + Math.min(1, Math.max(0, ratio)) * Math.PI * 1.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * (radius - 6), cy + Math.sin(angle) * (radius - 6));
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 9px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, cx, cy + radius + 12);
    ctx.restore();
  }

  function drawAutoclaveMachine(inZone, isOver) {
    const mx = 128, my = 62, mw = 644, mh = 382;

    // Main autoclave outer body
    const bodyGrad = ctx.createLinearGradient(mx, my, mx, my + mh);
    bodyGrad.addColorStop(0, "#16243d");
    bodyGrad.addColorStop(1, "#0b1426");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Safety warning lights on top of machine
    const lightColor = isOver ? "#f87171" : inZone ? "#34d399" : "#fbbf24";
    [mx + 40, mx + mw - 40].forEach((lx) => {
      ctx.save();
      ctx.shadowColor = lightColor;
      ctx.shadowBlur = 16;
      ctx.fillStyle = lightColor;
      ctx.fillRect(lx - 12, my - 10, 24, 10);
      ctx.restore();
    });

    // Large sealed chamber interior
    ctx.fillStyle = "#050b16";
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 3;
    ctx.fillRect(mx + 22, my + 42, mw - 170, mh - 66);
    ctx.strokeRect(mx + 22, my + 42, mw - 170, mh - 66);

    // Right-side integrated control display & analog gauges
    const px = mx + mw - 132;
    ctx.fillStyle = "#081224";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(px, my + 42, 112, mh - 66);
    ctx.strokeRect(px, my + 42, 112, mh - 66);

    // Control display screen
    ctx.fillStyle = "#030a14";
    ctx.fillRect(px + 10, my + 54, 92, 54);
    ctx.strokeStyle = "#22d3ee";
    ctx.strokeRect(px + 10, my + 54, 92, 54);
    ctx.fillStyle = "#22d3ee";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`T: ${Math.round(state.temperature)}C`, px + 16, my + 72);
    ctx.fillText(`P: ${Math.round(state.pressure)} PSI`, px + 16, my + 87);
    ctx.fillStyle = state.doorProgress < 0.15 ? "#34d399" : "#fbbf24";
    ctx.fillText(state.doorProgress < 0.15 ? "SEALED" : "DOOR OPEN", px + 16, my + 102);

    // Temperature & Pressure analog gauges
    drawDial(px + 56, my + 162, 26, (state.temperature - 25) / 135, "TEMP", isOver ? "#f87171" : "#fbbf24");
    drawDial(px + 56, my + 248, 26, state.pressure / 45, "PSI", "#22d3ee");

    // Circular door (animates open/closed via state.doorProgress)
    const doorCx = mx + 22 + (mw - 170) / 2 - state.doorProgress * 190;
    const doorCy = my + 42 + (mh - 66) / 2;
    const doorR = 128;

    ctx.save();
    ctx.globalAlpha = 0.28 + (1 - state.doorProgress) * 0.22;
    ctx.fillStyle = "#0f233f";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(doorCx, doorCy, doorR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Locking wheel on circular door
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(doorCx, doorCy, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ==========================================
  // 5. RENDER FUNCTION
  // ==========================================
  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const inZone = isInSterilizationZone();
    const isOver = state.temperature > 134 || state.pressure > 30;
    drawLabBackground(inZone, isOver);
    drawAutoclaveMachine(inZone, isOver);

    // Step-by-step beginner-friendly feedback banner
    const allSealed = state.trays.every((t) => t.loaded && t.sealed);
    ctx.fillStyle = !allSealed
      ? "#fbbf24"
      : inZone
        ? "#34d399"
        : isOver
          ? "#f87171"
          : "#38bdf8";
    ctx.font = "bold 14px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    const statusMsg = !allSealed
      ? "STEP 1: CLICK EACH TRAY TO LOAD & SEAL IT"
      : isOver
        ? "WARNING: OVERHEAT / OVERPRESSURE — VENT STEAM!"
        : inZone
          ? "STEP 3: MAINTAIN SAFE RANGE — STERILIZING TRAYS..."
          : "STEP 2: HOLD + PRESSURE / HEAT TO REACH 121–134°C & 15–30 PSI";
    ctx.fillText(statusMsg, canvas.width / 2, 82);

    // Glowing particles with smooth velocity trails
    for (const p of state.steamParticles) {
      const alpha = Math.max(0, p.life * 0.65);
      const col = p.color || "#38bdf8";
      ctx.save();
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = col;
      ctx.lineWidth = p.size * 0.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.08, p.y - p.vy * 0.08);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw sealed/unsealed sterilization trays
    state.trays.forEach((tray, idx) => {
      const selected = idx === state.selectedTrayIndex;
      const drawY = tray.y + (1 - tray.loadProgress) * 32;
      ctx.save();
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = tray.sterilization >= 100
        ? "#34d399"
        : tray.sealed
          ? "#22d3ee"
          : selected
            ? "#fbbf24"
            : "#475569";
      ctx.lineWidth = selected ? 3 : 2;
      ctx.fillRect(tray.x, drawY, tray.w, tray.h);
      ctx.strokeRect(tray.x, drawY, tray.w, tray.h);

      // Objects inside the tray (3 isotope vials)
      for (let v = 0; v < 3; v++) {
        ctx.fillStyle = tray.color;
        ctx.fillRect(tray.x + 22 + v * 34, drawY + 14, 18, 22);
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 1;
        ctx.strokeRect(tray.x + 22 + v * 34, drawY + 14, 18, 22);
      }

      // Isotope label & activity
      ctx.fillStyle = tray.color;
      ctx.font = "bold 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(tray.isotope, tray.x + tray.w / 2, drawY + 52);

      // Sterilization progress bar
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(tray.x + 12, drawY + 64, tray.w - 24, 10);
      ctx.fillStyle = tray.sterilization >= 100 ? "#34d399" : "#22d3ee";
      ctx.fillRect(tray.x + 12, drawY + 64, ((tray.w - 24) * tray.sterilization) / 100, 10);

      // Tray status indicator
      const statusText = tray.sterilization >= 100
        ? "STERILIZED"
        : tray.sealed
          ? `SEALED (${Math.floor(tray.sterilization)}%)`
          : "UNSEALED [CLICK]";
      ctx.fillStyle = tray.sterilization >= 100 ? "#34d399" : tray.sealed ? "#22d3ee" : "#fbbf24";
      ctx.font = "bold 10px Segoe UI, sans-serif";
      ctx.fillText(statusText, tray.x + tray.w / 2, drawY + 94);
      ctx.restore();
    });
  }

  // ==========================================
  // 6. GAME LOOP (requestAnimationFrame)
  // ==========================================
  function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000 || 0);
    state.lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  // Mouse tray selection, loading & sealing
  canvas.addEventListener("click", (e) => {
    if (!state.running || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.trays.forEach((tray, idx) => {
      if (mx >= tray.x && mx <= tray.x + tray.w && my >= tray.y && my <= tray.y + tray.h + 32) {
        state.selectedTrayIndex = idx;
        if (!tray.alignmentRewarded) {
          tray.alignmentRewarded = true;
          state.score += 50 * state.combo;
          state.combo = Math.min(5, state.combo + 1);
        }
        tray.loaded = true;
        tray.sealed = true;
        updateEduNote();
      }
    });
  });

  // Button controls
  heatBtn.addEventListener("mousedown", () => { state.heating = true; heatBtn.classList.add("active"); });
  window.addEventListener("mouseup", () => {
    state.heating = false;
    state.venting = false;
    heatBtn.classList.remove("active");
    ventBtn.classList.remove("active");
  });
  ventBtn.addEventListener("mousedown", () => { state.venting = true; ventBtn.classList.add("active"); });

  // Keyboard controls
  window.addEventListener("keydown", (e) => {
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
      state.heating = true;
      heatBtn.classList.add("active");
    } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
      state.venting = true;
      ventBtn.classList.add("active");
    } else if (e.key.toLowerCase() === "p" && state.running) {
      state.paused = !state.paused;
      if (state.paused) {
        overlayTitle.textContent = "Simulation Paused";
        overlayDesc.textContent = "Press P or click Resume to continue.";
        startBtn.textContent = "Resume";
        overlay.classList.remove("hidden");
      } else {
        overlay.classList.add("hidden");
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "w" || e.key === "W" || e.key === "ArrowUp") {
      state.heating = false;
      heatBtn.classList.remove("active");
    } else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") {
      state.venting = false;
      ventBtn.classList.remove("active");
    }
  });

  startBtn.addEventListener("click", () => {
    playClick();
    if (state.running && state.paused) {
      state.paused = false;
      overlay.classList.add("hidden");
    } else if (startBtn.textContent.startsWith("Start Level ")) {
      loadLevel(state.levelIndex + 1);
    } else if (startBtn.textContent === "Try Again") {
      loadLevel(state.levelIndex);
    } else {
      state.score = 0;
      state.combo = 1;
      const chosenLevel = Number(levelSelect ? levelSelect.value : 0);
      loadLevel(chosenLevel);
    }
  });

  if (mainMenuBtn) {
    mainMenuBtn.addEventListener("click", () => {
      state.running = false;
      state.paused = false;
      overlayTitle.textContent = "Isotope Autoclave";
      overlayDesc.textContent =
        "Sterilize sealed isotope trays by keeping the autoclave in the target Temperature (121–134°C) and Pressure (15–30 PSI) zone while monitoring half-life decay.";
      startBtn.textContent = "Start Game";
      mainMenuBtn.classList.add("hidden");
      overlay.classList.remove("hidden");
    });
  }

  if (instructionsBtn && instructionsPanel) {
    instructionsBtn.addEventListener("click", () => {
      instructionsPanel.classList.toggle("hidden");
    });
  }

  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      muted = !muted;
      muteBtn.textContent = muted ? "Sound: OFF" : "Sound: ON";
      if (!muted) playClick();
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener("click", () => {
      playClick();
      loadLevel(state.levelIndex);
    });
  }

  requestAnimationFrame(gameLoop);
})();
