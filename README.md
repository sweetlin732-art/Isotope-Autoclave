# G0790 – Isotope Autoclave

An interactive 2D HTML5 Canvas laboratory simulation game built for **G0790**, challenging players to prepare sealed instrument trays, regulate autoclave temperature and steam pressure, monitor an educational radioactive half-life decay core, and complete sterilization cycles before time runs out.

---

## Game Description

**Isotope Autoclave** puts you in control of an experimental 2D sterilization chamber. Across two progressive levels, you load surgical instrument trays, align and seal them inside chamber bays, balance **Temperature (121–135 °C)** and **Steam Pressure (160–230 kPa)**, counter dynamic pressure surges and thermal drift, and track a real-time **Half-Life Decay Simulation** ($N(t) = N_0 \cdot (0.5)^{t / t_{1/2}}$).

> **Educational Note:** Real-world medical autoclaves sterilize instruments strictly using **pressurized saturated steam and heat**, not radioactivity. The isotope core and half-life decay model in this game are included purely as an educational simulation mechanic alongside thermal and pressure regulation.

---

## Game Objectives

### Level 1 – Basic Autoclave Alignment
- **Goal:** Sterilize and unload **1 sealed tray** within **60 seconds**.
- **Focus:** Learn the 5-step guided autoclave workflow—load tray, stabilize temperature and pressure into the green safe zones, start the sterilization cycle, hold safe conditions to 100%, and unload the sterile tray.
- **Half-Life Core:** `Co-60 Sim` (`64` initial particles, $t_{1/2} = 24\text{s}$, `3` refuel pellets).

### Level 2 – Advanced Autoclave Challenge
- **Goal:** Sterilize and unload **4 trays** across **dual chamber bays** within **90 seconds**.
- **Focus:** Handle misaligned trays that must be centered into brackets before sealing, faster half-life decay, continuous thermal/pressure wave fluctuations, and periodic **Steam Surge**, **Valve Bleed**, and **Thermal Spike** events.
- **Time-Based Bonus:** Finish with **≥ 25 seconds** remaining to earn a **+300 Speed Clear Bonus**.
- **Half-Life Core:** `Ir-192 Sim` (`128` initial particles, $t_{1/2} = 18\text{s}$, `4` refuel pellets).

### Win & Lose Conditions
- **Win:** Align and seal all required trays, reach `100% STERILE`, maintain safe pressure/temperature, and unload the target tray count before the countdown hits `00:00`.
- **Lose:**
  - **Time Expired:** Countdown reaches `00:00` before completion.
  - **Thermal Overheat Shutdown:** Temperature stays in the overheating zone (`≥ 145 °C`) for `3.5s` or hits `158 °C`.
  - **Pressure Overload Shutdown:** Pressure stays dangerously high (`≥ 265 kPa`) for `3.5s` or hits `300 kPa`.
  - **Incorrect Operation:** Misoperating controls (e.g., unlocking the chamber door mid-cycle under pressure or attempting to seal a misaligned tray) breaks your combo and triggers safety alerts.

---

## Features

- **Two Complete Playable Levels:** Guided beginner-friendly Level 1 and fast-paced dual-bay Level 2.
- **Interactive 2D Canvas Chamber (`840×480` HiDPI):** Animated circular chamber door with pressurized hover warnings, tray loading/alignment/sealing mechanics, venting steam plumes, glowing hazard alerts, and color-coded chamber particle trails scaled sharply for `devicePixelRatio` displays.
- **Deterministic Physics & Telemetry HUD:** Fixed-timestep (`1/60s`) physics accumulator, temperature-dependent steam condensation, Live Temperature Meter (`121–135 °C` safe target) and Digital Pressure Meter (`160–230 kPa` safe target) with overheat/overpressure shutdown bars.
- **Half-Life Decay Lattice & Curve:** Visual particle lattice, discrete decay burst animations, real-time decay curve graph, half-life countdown, and refuel core control.
- **Scoring & Combo System:** Points awarded for tray alignment, sealing, maintaining safe pressure/temperature, steady-hold streaks, tray completion, stability percentage, time bonuses, and `x1–x5` combo countdown multipliers with `localStorage` Best Score tracking and duplicate-reward protection.
- **Procedural Web Audio SFX:** Copyright-free synthesized sound effects (button clicks, machine operating hum, control pulses, optimal-zone lock chime, warning beeps, success fanfare, failure alarm, timer countdown) with persisted `localStorage` **SFX ON/OFF** mute toggle.
- **Accessibility & Quality-of-Life:** ARIA live guidance and safety alerts, `focus-visible` keyboard rings, `prefers-reduced-motion` CSS support, modal keyboard navigation, and automatic pause on browser tab switch (`visibilitychange`).

---

## Technologies Used

- **HTML5** (`index.html`) — Semantic layout, accessible controls, HUD widgets, and modal overlays.
- **CSS3** (`style.css`) — Responsive grid layout, custom telemetry gauges, glowing status indicators, and CSS transitions.
- **JavaScript (ES6+)** (`game.js`) — Modular 2D simulation engine, `requestAnimationFrame` loop, HTML5 Canvas rendering, coupled thermal/pressure physics, half-life decay math, and `localStorage` persistence.
- **Web Audio API** — Zero-dependency procedural sound synthesizer (no external copyrighted audio assets).

---

## How to Play

1. **Select a Level:** Choose **Level 1** or **Level 2** on the Main Menu and click **START GAME**.
2. **Load, Align & Seal Tray:**
   - Click a Tray Bay on the canvas (or press `Space`) to load a tray.
   - In **Level 2**, click the orange misaligned tray (or press `Space`) to align it into the brackets before sealing.
   - Click the aligned tray (or press `Space`) to **seal** it.
3. **Stabilize Temperature & Pressure:**
   - Hold `W` / `↑` (or **INCREASE TEMP**) and `S` / `↓` (or **DECREASE TEMP**) to keep Temperature inside **121–135 °C**.
   - Hold `E` / `→` (or **INCREASE PRESSURE**) and `Q` / `←` (or **DECREASE PRESSURE**) to keep Pressure inside **160–230 kPa**.
4. **Start the Sterilization Cycle:**
   - Click **START CYCLE** (or press `C`) once a sealed tray is loaded and both gauges show **TARGET SAFE**.
5. **Maintain & Unload:**
   - Counter surges, bleed events, and cooling drift (refueling the isotope core with `R` if extra auxiliary heat is needed) until progress reaches `100% STERILE`.
   - Click the glowing green sterile tray (or press `Space`) to unload it and earn points!

---

## Keyboard & Mouse Controls

| Control | Action |
| :--- | :--- |
| `W` or `↑` (Hold) | Increase chamber temperature (+Heater) |
| `S` or `↓` (Hold) | Decrease chamber temperature (−Coolant) |
| `E` or `→` (Hold) | Increase chamber pressure (+Steam) |
| `Q` or `←` (Hold) | Decrease chamber pressure (−Vent) |
| `Space` or `Enter` | Smart tray action (Load / Align / Seal / Unload) |
| `1` / `2` | Interact directly with Tray Bay 1 or Tray Bay 2 |
| `C` | Start sterilization cycle |
| `R` | Refuel / insert fresh isotope core pellet |
| `O` | Toggle circular chamber door latch |
| `P` or `Esc` | Pause / Resume simulation |
| `M` | Mute / Unmute sound effects |
| **Mouse Clicks** | Click canvas tray bays, canvas door latch, deck buttons, and header/overlay controls |

---

## Installation Instructions

This project runs completely client-side with zero build steps or external dependencies.

### 1. Clone the Repository
```bash
git clone https://github.com/sweetlin732-art/Isotope-Autoclave.git
cd Isotope-Autoclave
```

### 2. Run Locally in Google Chrome
- **Option A (Direct Open):** Double-click `index.html` (or open `index.html` in Google Chrome).
- **Option B (Local Static Server):** Serve the project folder with any local HTTP server, for example:
  ```bash
  npx serve .
  ```
  or using Python:
  ```bash
  python -m http.server 8080
  ```
  Then open `http://localhost:8080` in Google Chrome.

### 3. Run Automated Tests
Run the zero-dependency Node E2E regression suite:
```bash
node tests/e2e.test.js
```

---

## Project Files

- `index.html` — Application structure, canvas container, telemetry HUD, control deck, and modals
- `style.css` — Responsive dark-laboratory styling, animations, reduced-motion support, and gauge UI
- `game.js` — 2D Canvas simulation engine, fixed-timestep physics, half-life model, scoring, input handling, and Web Audio synthesizer
- `tests/e2e.test.js` — Automated end-to-end verification suite
- `.gitignore` — Standard ignores for OS, editor, and temporary files
- `README.md` — Project documentation
