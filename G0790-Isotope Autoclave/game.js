(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const bestEl = document.getElementById("bestValue");
  const waveEl = document.getElementById("waveValue");
  const tempTextEl = document.getElementById("tempText");
  const tempBarEl = document.getElementById("tempBar");
  const ventTextEl = document.getElementById("ventText");
  const ventBarEl = document.getElementById("ventBar");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");

  const STORAGE_KEY = "g0790_isotope_autoclave_best";
  const ISOTOPE_TYPES = [
    { symbol: "Co-60", color: "#38bdf8", radius: 22, heatRate: 2.2, hp: 100, points: 100 },
    { symbol: "Cs-137", color: "#a78bfa", radius: 25, heatRate: 3.0, hp: 140, points: 150 },
    { symbol: "U-235", color: "#fbbf24", radius: 28, heatRate: 4.0, hp: 190, points: 220 },
    { symbol: "Pu-239", color: "#f87171", radius: 20, heatRate: 5.2, hp: 130, points: 280 }
  ];

  const state = {
    running: false,
    paused: false,
    score: 0,
    best: Number(localStorage.getItem(STORAGE_KEY) || 0),
    wave: 1,
    temperature: 25, // 25°C to 100°C (critical)
    ventCharge: 0,   // 0 to 100
    pointer: { x: canvas.width / 2, y: canvas.height / 2, active: false },
    isotopes: [],
    particles: [],
    spawnTimer: 0,
    waveTimer: 0,
    lastTime: 0
  };

  bestEl.textContent = state.best;

  function resetGame() {
    state.score = 0;
    state.wave = 1;
    state.temperature = 25;
    state.ventCharge = 0;
    state.isotopes = [];
    state.particles = [];
    state.spawnTimer = 0;
    state.waveTimer = 0;
    state.paused = false;
    state.running = true;
    overlay.classList.add("hidden");
    spawnIsotope();
    spawnIsotope();
    updateHUD();
  }

  function spawnIsotope() {
    const maxTier = Math.min(ISOTOPE_TYPES.length, 1 + Math.floor(state.wave / 2));
    const template = ISOTOPE_TYPES[Math.floor(Math.random() * maxTier)];
    const margin = template.radius + 20;
    const x = margin + Math.random() * (canvas.width - margin * 2);
    const y = margin + Math.random() * (canvas.height - margin * 2);
    const speed = 60 + state.wave * 10 + Math.random() * 45;
    const angle = Math.random() * Math.PI * 2;

    state.isotopes.push({
      ...template,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      maxHp: template.hp,
      hp: template.hp,
      pulse: Math.random() * Math.PI * 2
    });
  }

  function createBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
        color,
        size: 2 + Math.random() * 3
      });
    }
  }

  function triggerEmergencyVent() {
    if (!state.running || state.paused || state.ventCharge < 100) return;
    state.ventCharge = 0;
    state.temperature = Math.max(25, state.temperature - 28);

    for (let i = state.isotopes.length - 1; i >= 0; i--) {
      const iso = state.isotopes[i];
      iso.hp -= 120;
      createBurst(iso.x, iso.y, "#22d3ee", 10);
      if (iso.hp <= 0) {
        state.score += iso.points;
        state.isotopes.splice(i, 1);
      }
    }
  }

  function endGame() {
    state.running = false;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem(STORAGE_KEY, String(state.best));
      bestEl.textContent = state.best;
    }
    overlayTitle.textContent = "Thermal Runaway!";
    overlayDesc.textContent = `Chamber breached at Cycle ${state.wave} with a final score of ${state.score}.`;
    startBtn.textContent = "Re-Initialize Chamber";
    overlay.classList.remove("hidden");
  }

  function updateHUD() {
    scoreEl.textContent = state.score;
    waveEl.textContent = state.wave;

    const tempPct = Math.min(100, Math.max(0, ((state.temperature - 25) / 75) * 100));
    tempTextEl.textContent = `${Math.round(state.temperature)}°C`;
    tempBarEl.style.width = `${tempPct}%`;

    const ventPct = Math.min(100, Math.round(state.ventCharge));
    ventTextEl.textContent = ventPct >= 100 ? "READY [SPACE]" : `${ventPct}%`;
    ventBarEl.style.width = `${ventPct}%`;
  }

  function update(dt) {
    if (!state.running || state.paused) return;

    state.waveTimer += dt;
    if (state.waveTimer >= 16) {
      state.waveTimer = 0;
      state.wave += 1;
    }

    state.spawnTimer += dt;
    const spawnInterval = Math.max(0.75, 2.4 - state.wave * 0.16);
    if (state.spawnTimer >= spawnInterval && state.isotopes.length < 14) {
      state.spawnTimer = 0;
      spawnIsotope();
    }

    // Natural cooling vs isotope heating
    let heatDelta = -3.5 * dt;
    for (let i = state.isotopes.length - 1; i >= 0; i--) {
      const iso = state.isotopes[i];
      iso.x += iso.vx * dt;
      iso.y += iso.vy * dt;
      iso.pulse += dt * 4;

      if (iso.x - iso.radius < 0) {
        iso.x = iso.radius;
        iso.vx *= -1;
      } else if (iso.x + iso.radius > canvas.width) {
        iso.x = canvas.width - iso.radius;
        iso.vx *= -1;
      }

      if (iso.y - iso.radius < 0) {
        iso.y = iso.radius;
        iso.vy *= -1;
      } else if (iso.y + iso.radius > canvas.height) {
        iso.y = canvas.height - iso.radius;
        iso.vy *= -1;
      }

      heatDelta += iso.heatRate * dt;

      // Cryo-Beam interaction
      if (state.pointer.active) {
        const dx = iso.x - state.pointer.x;
        const dy = iso.y - state.pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= iso.radius + 42) {
          iso.hp -= 135 * dt;
          state.ventCharge = Math.min(100, state.ventCharge + 18 * dt);
          if (Math.random() < 0.35) {
            createBurst(iso.x, iso.y, "#22d3ee", 2);
          }
          if (iso.hp <= 0) {
            state.score += iso.points;
            state.temperature = Math.max(25, state.temperature - 3.5);
            createBurst(iso.x, iso.y, iso.color, 18);
            state.isotopes.splice(i, 1);
          }
        }
      }
    }

    state.temperature = Math.max(25, state.temperature + heatDelta);
    if (state.temperature >= 100) {
      state.temperature = 100;
      updateHUD();
      endGame();
      return;
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    updateHUD();
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(34, 211, 238, 0.06)";
    ctx.lineWidth = 1;
    const step = 45;
    for (let x = 0; x < canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();

    // Draw isotopes
    for (const iso of state.isotopes) {
      const glow = 8 + Math.sin(iso.pulse) * 4;
      ctx.save();
      ctx.shadowColor = iso.color;
      ctx.shadowBlur = glow;

      ctx.beginPath();
      ctx.arc(iso.x, iso.y, iso.radius, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = iso.color;
      ctx.stroke();

      // Stability ring
      const hpRatio = Math.max(0, iso.hp / iso.maxHp);
      ctx.beginPath();
      ctx.arc(iso.x, iso.y, iso.radius + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#f3f4f6";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(iso.symbol, iso.x, iso.y);
      ctx.restore();
    }

    // Draw particles
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Draw Cryo-Stabilizer reticle
    if (state.running && !state.paused) {
      const { x, y, active } = state.pointer;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, active ? 42 : 28, 0, Math.PI * 2);
      ctx.strokeStyle = active ? "rgba(34, 211, 238, 0.9)" : "rgba(34, 211, 238, 0.4)";
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.stroke();

      if (active) {
        ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000 || 0);
    state.lastTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  function updatePointerPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    state.pointer.x = ((clientX - rect.left) / rect.width) * canvas.width;
    state.pointer.y = ((clientY - rect.top) / rect.height) * canvas.height;
  }

  canvas.addEventListener("mousemove", (e) => updatePointerPos(e.clientX, e.clientY));
  canvas.addEventListener("mousedown", (e) => {
    updatePointerPos(e.clientX, e.clientY);
    state.pointer.active = true;
  });
  window.addEventListener("mouseup", () => {
    state.pointer.active = false;
  });

  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    const t = e.touches[0];
    updatePointerPos(t.clientX, t.clientY);
    state.pointer.active = true;
  }, { passive: false });

  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    const t = e.touches[0];
    updatePointerPos(t.clientX, t.clientY);
  }, { passive: false });

  window.addEventListener("touchend", () => {
    state.pointer.active = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      triggerEmergencyVent();
    } else if (e.key.toLowerCase() === "p" && state.running) {
      state.paused = !state.paused;
      if (state.paused) {
        overlayTitle.textContent = "Chamber Paused";
        overlayDesc.textContent = "Press P or click below to resume containment.";
        startBtn.textContent = "Resume Chamber";
        overlay.classList.remove("hidden");
      } else {
        overlay.classList.add("hidden");
      }
    }
  });

  startBtn.addEventListener("click", () => {
    if (state.running && state.paused) {
      state.paused = false;
      overlay.classList.add("hidden");
    } else {
      resetGame();
    }
  });

  requestAnimationFrame(loop);
})();
