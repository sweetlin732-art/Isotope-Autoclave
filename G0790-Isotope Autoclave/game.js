(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levelEl = document.getElementById("levelValue");
  const timerEl = document.getElementById("timerValue");
  const scoreEl = document.getElementById("scoreValue");
  const tempTextEl = document.getElementById("tempText");
  const tempBarEl = document.getElementById("tempBar");
  const pressureTextEl = document.getElementById("pressureText");
  const pressureBarEl = document.getElementById("pressureBar");
  const eduNoteEl = document.getElementById("eduNote");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const instructionsPanel = document.getElementById("instructionsPanel");
  const levelSelect = document.getElementById("levelSelect");
  const restartBtn = document.getElementById("restartBtn");
  const heatBtn = document.getElementById("heatBtn");
  const ventBtn = document.getElementById("ventBtn");

  const LEVELS = [
    {
      id: 1,
      name: "Level 1: Standard Tray Cycle",
      timeLimit: 90,
      trays: [
        { id: 1, isotope: "Tc-99m", halfLifeSim: 18, realHalfLife: "6.0 hours", color: "#38bdf8", activity: 100, sterilization: 0 },
        { id: 2, isotope: "Co-60", halfLifeSim: 30, realHalfLife: "5.27 years", color: "#a78bfa", activity: 100, sterilization: 0 }
      ]
    },
    {
      id: 2,
      name: "Level 2: Dual-Isotope Cycle",
      timeLimit: 105,
      trays: [
        { id: 1, isotope: "I-131", halfLifeSim: 14, realHalfLife: "8.0 days", color: "#fbbf24", activity: 100, sterilization: 0 },
        { id: 2, isotope: "Cs-137", halfLifeSim: 26, realHalfLife: "30.1 years", color: "#34d399", activity: 100, sterilization: 0 },
        { id: 3, isotope: "Tc-99m", halfLifeSim: 18, realHalfLife: "6.0 hours", color: "#38bdf8", activity: 100, sterilization: 0 }
      ]
    }
  ];

  const state = {
    running: false,
    paused: false,
    levelIndex: 0,
    timeLeft: 90,
    score: 0,
    temperature: 25, // 25°C to 160°C
    pressure: 0,     // 0 to 45 PSI
    heating: false,
    venting: false,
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
    state.selectedTrayIndex = 0;
    state.steamParticles = [];
    state.trays = lvl.trays.map((t, i) => ({
      ...t,
      x: 150 + i * (600 / lvl.trays.length),
      y: 230,
      w: 165,
      h: 120
    }));
    state.running = true;
    state.paused = false;
    overlay.classList.add("hidden");
    updateEduNote();
    updateHUD();
  }

  function updateEduNote() {
    const tray = state.trays[state.selectedTrayIndex];
    if (!tray) return;
    eduNoteEl.textContent = `Selected: ${tray.isotope} | Real Half-Life: ${tray.realHalfLife} | Activity: ${tray.activity.toFixed(1)}%`;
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
    for (let i = 0; i < count; i++) {
      state.steamParticles.push({
        x: 100 + Math.random() * 700,
        y: 380 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 20,
        vy: -30 - Math.random() * 40,
        life: 1.0,
        size: 4 + Math.random() * 8
      });
    }
  }

  function updateHUD() {
    levelEl.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
    timerEl.textContent = `${Math.ceil(state.timeLeft)}s`;
    scoreEl.textContent = state.score;

    tempTextEl.textContent = `${Math.round(state.temperature)}°C`;
    const tempPct = Math.min(100, Math.max(0, ((state.temperature - 25) / 135) * 100));
    tempBarEl.style.width = `${tempPct}%`;

    pressureTextEl.textContent = `${Math.round(state.pressure)} PSI`;
    const presPct = Math.min(100, Math.max(0, (state.pressure / 45) * 100));
    pressureBarEl.style.width = `${presPct}%`;
  }

  function completeLevel() {
    state.running = false;
    const timeBonus = Math.round(state.timeLeft * 10);
    state.score += timeBonus;
    updateHUD();

    if (state.levelIndex + 1 < LEVELS.length) {
      overlayTitle.textContent = `Level ${state.levelIndex + 1} Complete!`;
      overlayDesc.textContent = `All sealed trays sterilized! Time bonus: +${timeBonus} pts. Ready for Level 2?`;
      startBtn.textContent = "Start Level 2";
    } else {
      overlayTitle.textContent = "All Cycles Complete!";
      overlayDesc.textContent = `Excellent chamber management! Final Score: ${state.score}.`;
      startBtn.textContent = "Play Again";
    }
    overlay.classList.remove("hidden");
  }

  function failLevel() {
    state.running = false;
    overlayTitle.textContent = "Time Expired";
    overlayDesc.textContent = `The cycle timer ran out before all trays were sterilized. Final Score: ${state.score}.`;
    startBtn.textContent = "Retry Level";
    overlay.classList.remove("hidden");
  }

  function update(dt) {
    if (!state.running || state.paused) return;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHUD();
      failLevel();
      return;
    }

    // Temperature & Pressure physics (Easy, forgiving)
    if (state.heating) {
      state.temperature = Math.min(160, state.temperature + 26 * dt);
      state.pressure = Math.min(45, state.pressure + 7.5 * dt);
      spawnSteam(1);
    } else {
      state.temperature = Math.max(25, state.temperature - 5 * dt);
      state.pressure = Math.max(0, state.pressure - 1.5 * dt);
    }

    if (state.venting) {
      state.temperature = Math.max(25, state.temperature - 18 * dt);
      state.pressure = Math.max(0, state.pressure - 10 * dt);
      spawnSteam(2);
    }

    const inZone = isInSterilizationZone();
    let allSterilized = true;

    for (const tray of state.trays) {
      // Half-life exponential decay: A(t) = A0 * 0.5^(dt / halfLife)
      tray.activity *= Math.pow(0.5, dt / tray.halfLifeSim);

      if (tray.sterilization < 100) {
        allSterilized = false;
        if (inZone) {
          tray.sterilization = Math.min(100, tray.sterilization + 14 * dt);
          if (tray.sterilization >= 100) {
            state.score += 250;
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

  // ==========================================
  // 5. RENDER FUNCTION
  // ==========================================
  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Autoclave chamber frame
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);

    // Status banner inside chamber
    const inZone = isInSterilizationZone();
    ctx.fillStyle = inZone ? "#34d399" : state.temperature > 134 || state.pressure > 30 ? "#f87171" : "#9ca3af";
    ctx.font = "bold 15px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    const statusMsg = inZone
      ? "STERILIZATION ZONE ACTIVE — STERILIZING SEALED TRAYS"
      : state.temperature > 134 || state.pressure > 30
        ? "OVERHEAT / OVERPRESSURE — VENT STEAM!"
        : "HEATING REQUIRED — REACH 121–134°C & 15–30 PSI";
    ctx.fillText(statusMsg, canvas.width / 2, 82);

    // Steam particles
    for (const p of state.steamParticles) {
      ctx.globalAlpha = Math.max(0, p.life * 0.35);
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw sealed trays
    state.trays.forEach((tray, idx) => {
      const selected = idx === state.selectedTrayIndex;
      ctx.save();
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = tray.sterilization >= 100 ? "#34d399" : selected ? "#22d3ee" : "#334155";
      ctx.lineWidth = selected ? 3 : 2;
      ctx.fillRect(tray.x, tray.y, tray.w, tray.h);
      ctx.strokeRect(tray.x, tray.y, tray.w, tray.h);

      // Isotope label
      ctx.fillStyle = tray.color;
      ctx.font = "bold 16px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(tray.isotope, tray.x + tray.w / 2, tray.y + 30);

      // Half-life activity bar
      ctx.fillStyle = "#9ca3af";
      ctx.font = "11px Segoe UI, sans-serif";
      ctx.fillText(`Activity: ${tray.activity.toFixed(0)}%`, tray.x + tray.w / 2, tray.y + 52);

      // Sterilization progress bar
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(tray.x + 15, tray.y + 70, tray.w - 30, 12);
      ctx.fillStyle = tray.sterilization >= 100 ? "#34d399" : "#22d3ee";
      ctx.fillRect(tray.x + 15, tray.y + 70, ((tray.w - 30) * tray.sterilization) / 100, 12);

      ctx.fillStyle = "#f3f4f6";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.fillText(
        tray.sterilization >= 100 ? "STERILIZED" : `Sterilizing: ${Math.floor(tray.sterilization)}%`,
        tray.x + tray.w / 2,
        tray.y + 102
      );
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

  // Mouse tray selection
  canvas.addEventListener("click", (e) => {
    if (!state.running || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.trays.forEach((tray, idx) => {
      if (mx >= tray.x && mx <= tray.x + tray.w && my >= tray.y && my <= tray.y + tray.h) {
        state.selectedTrayIndex = idx;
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
    if (state.running && state.paused) {
      state.paused = false;
      overlay.classList.add("hidden");
    } else if (startBtn.textContent === "Start Level 2") {
      loadLevel(1);
    } else if (startBtn.textContent === "Retry Level") {
      loadLevel(state.levelIndex);
    } else {
      state.score = 0;
      const chosenLevel = Number(levelSelect ? levelSelect.value : 0);
      loadLevel(chosenLevel);
    }
  });

  if (instructionsBtn && instructionsPanel) {
    instructionsBtn.addEventListener("click", () => {
      instructionsPanel.classList.toggle("hidden");
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener("click", () => {
      loadLevel(state.levelIndex);
    });
  }

  requestAnimationFrame(gameLoop);
})();
