"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const rootDir = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
const css = fs.readFileSync(path.join(rootDir, "style.css"), "utf8");
const jsCode = fs.readFileSync(path.join(rootDir, "game.js"), "utf8");

// Validate CSS brace balance
const openBraces = (css.match(/\{/g) || []).length;
const closeBraces = (css.match(/\}/g) || []).length;
assert.strictEqual(openBraces, closeBraces, "CSS braces must be balanced");

// Parse all element IDs from index.html
const idMatches = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
assert.ok(idMatches.length >= 40, "Expected UI elements in index.html");

function makeClassList(initialClasses = []) {
  const set = new Set(initialClasses);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) set.delete(c);
        else set.add(c);
      } else if (force) {
        set.add(c);
      } else {
        set.delete(c);
      }
    },
    contains: (c) => set.has(c)
  };
}

function createHarness(initialStorage = {}, dpr = 1) {
  const elements = {};
  const docListeners = {};
  const winListeners = {};
  const store = { ...initialStorage };
  const transformCalls = [];
  let rafCallback = null;
  let fakeNow = 1000;

  function makeElement(id) {
    const listeners = {};
    const attrs = {};
    const classMatch = html.match(new RegExp(`id="${id}"[^>]*class="([^"]*)"`));
    const initialClasses = classMatch ? classMatch[1].split(/\s+/).filter(Boolean) : [];

    const el = {
      id,
      tagName: id === "gameCanvas" ? "CANVAS" : "BUTTON",
      width: 840,
      height: 480,
      disabled: false,
      textContent: "",
      style: {},
      classList: makeClassList(initialClasses),
      parentElement: { setAttribute: () => {}, classList: makeClassList() },
      setAttribute: (k, v) => { attrs[k] = v; },
      getAttribute: (k) => attrs[k],
      blur: () => {},
      closest: () => el,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 840, height: 480 }),
      addEventListener: (type, fn) => {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      dispatch: (type, eventObj = {}) => {
        const ev = {
          preventDefault: () => {},
          stopPropagation: () => {},
          target: el,
          clientX: 250,
          clientY: 220,
          ...eventObj
        };
        for (const fn of listeners[type] || []) fn(ev);
        if (type === "click") {
          for (const fn of docListeners.click || []) fn(ev);
        }
      },
      getContext: () => ({
        save: () => {},
        restore: () => {},
        setTransform: (...args) => transformCalls.push(args),
        clearRect: () => {},
        fillRect: () => {},
        strokeRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        arc: () => {},
        arcTo: () => {},
        fill: () => {},
        stroke: () => {},
        clip: () => {},
        translate: () => {},
        scale: () => {},
        rotate: () => {},
        setLineDash: () => {},
        fillText: () => {},
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: () => ({ addColorStop: () => {} })
      })
    };
    return el;
  }

  for (const id of idMatches) {
    elements[id] = makeElement(id);
  }

  const documentObj = {
    hidden: false,
    getElementById: (id) => elements[id] || null,
    addEventListener: (type, fn) => {
      if (!docListeners[type]) docListeners[type] = [];
      docListeners[type].push(fn);
    }
  };

  const sandbox = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Set,
    Array,
    Object,
    performance: { now: () => fakeNow },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); }
    },
    AudioContext: class {
      constructor() {
        this.currentTime = 0;
        this.state = "running";
        this.destination = {};
      }
      resume() { return Promise.resolve(); }
      createOscillator() {
        return {
          type: "sine",
          frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, setTargetAtTime: () => {} },
          connect: () => {},
          start: () => {},
          stop: () => {}
        };
      }
      createGain() {
        return {
          gain: { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, setTargetAtTime: () => {} },
          connect: () => {}
        };
      }
      createBiquadFilter() {
        return { type: "lowpass", frequency: { value: 200 }, connect: () => {} };
      }
    },
    document: documentObj,
    window: {
      devicePixelRatio: dpr,
      addEventListener: (type, fn) => {
        if (!winListeners[type]) winListeners[type] = [];
        winListeners[type].push(fn);
      }
    },
    requestAnimationFrame: (fn) => {
      rafCallback = fn;
      return 1;
    }
  };
  sandbox.window.AudioContext = sandbox.AudioContext;

  vm.createContext(sandbox);
  vm.runInContext(jsCode + "\nthis.__testState = state;", sandbox);

  function stepSeconds(seconds, stepDt = 0.04) {
    let elapsed = 0;
    while (elapsed < seconds) {
      const dt = Math.min(stepDt, seconds - elapsed);
      fakeNow += dt * 1000;
      rafCallback(fakeNow);
      elapsed += dt;
    }
  }

  function sendKey(type, code) {
    const ev = { code, repeat: false, preventDefault: () => {}, target: {} };
    for (const fn of winListeners[type] || []) fn(ev);
  }

  function triggerVisibilityHidden(hidden) {
    documentObj.hidden = hidden;
    for (const fn of docListeners.visibilitychange || []) fn({});
  }

  return {
    elements,
    state: sandbox.__testState,
    store,
    transformCalls,
    stepSeconds,
    sendKey,
    triggerVisibilityHidden
  };
}

// 1. Primary E2E Gameplay Suite
const h = createHarness({}, 2);
const { elements, state, stepSeconds, sendKey, triggerVisibilityHidden, transformCalls } = h;

assert.ok(transformCalls.length > 0 && transformCalls[0][0] === 2, "HiDPI DPR=2 transform applied");
assert.strictEqual(elements.gameCanvas.width, 1680, "HiDPI canvas backing width scaled");
assert.strictEqual(state.mode, "menu", "Starts in main menu");

// Mute toggle + persistence verification
elements.soundToggleBtn.dispatch("click");
assert.strictEqual(elements.soundToggleBtn.textContent, "SFX: OFF");
assert.strictEqual(h.store.g0790_autoclave_sim_muted, "true");
const hMuted = createHarness(h.store, 1);
assert.strictEqual(hMuted.elements.soundToggleBtn.textContent, "SFX: OFF", "Mute preference persisted across load");

elements.soundToggleBtn.dispatch("click");
assert.strictEqual(elements.soundToggleBtn.textContent, "SFX: ON");

// Menu & Instructions
elements.instructionsBtn.dispatch("click");
assert.strictEqual(elements.instructionsOverlay.classList.contains("hidden"), false);
elements.closeInstructionsBtn.dispatch("click");
assert.strictEqual(elements.startOverlay.classList.contains("hidden"), false);

// Level 1 playthrough
elements.selectLevel1Btn.dispatch("click");
elements.startGameBtn.dispatch("click");
assert.strictEqual(state.mode, "playing");

// Tab visibility auto-pause
triggerVisibilityHidden(true);
assert.strictEqual(state.mode, "paused", "Tab switch auto-pauses active gameplay");
elements.resumeBtn.dispatch("click");
assert.strictEqual(state.mode, "playing");

// Load & seal tray, stabilize into optimal zone, run cycle
elements.btnTrayAction.dispatch("click");
stepSeconds(0.6);
elements.btnTrayAction.dispatch("click");
while (state.temp < 126) { sendKey("keydown", "KeyW"); stepSeconds(0.1); }
sendKey("keyup", "KeyW");
while (state.pressure < 190) { sendKey("keydown", "KeyE"); stepSeconds(0.1); }
sendKey("keyup", "KeyE");

elements.btnStartCycle.dispatch("click");
assert.strictEqual(state.cycleStarted, true);

let guard = 0;
while (!state.bays[0].sterile && guard < 400) {
  if (state.temp < 124) { sendKey("keydown", "KeyW"); stepSeconds(0.08); sendKey("keyup", "KeyW"); }
  else if (state.temp > 132) { sendKey("keydown", "KeyS"); stepSeconds(0.08); sendKey("keyup", "KeyS"); }
  if (state.pressure < 175) { sendKey("keydown", "KeyE"); stepSeconds(0.08); sendKey("keyup", "KeyE"); }
  else if (state.pressure > 215) { sendKey("keydown", "KeyQ"); stepSeconds(0.08); sendKey("keyup", "KeyQ"); }
  stepSeconds(0.12);
  guard++;
}
assert.strictEqual(state.bays[0].sterile, true);
elements.btnTrayAction.dispatch("click");
assert.strictEqual(state.mode, "levelComplete");

// Level 2 transition & full 4-tray clear
elements.nextLevelBtn.dispatch("click");
assert.strictEqual(state.levelId, 2);
for (let batch = 0; batch < 2; batch++) {
  elements.btnTrayAction.dispatch("click");
  elements.btnTrayAction.dispatch("click");
  stepSeconds(0.6);
  elements.btnTrayAction.dispatch("click");
  elements.btnTrayAction.dispatch("click");
  elements.btnTrayAction.dispatch("click");
  elements.btnTrayAction.dispatch("click");

  let alignGuard = 0;
  while ((state.temp < 123 || state.temp > 133 || state.pressure < 175 || state.pressure > 215) && alignGuard < 150) {
    if (state.temp < 124) { sendKey("keydown", "KeyW"); stepSeconds(0.08); sendKey("keyup", "KeyW"); }
    else if (state.temp > 132) { sendKey("keydown", "KeyS"); stepSeconds(0.08); sendKey("keyup", "KeyS"); }
    if (state.pressure < 180) { sendKey("keydown", "KeyE"); stepSeconds(0.08); sendKey("keyup", "KeyE"); }
    else if (state.pressure > 212) { sendKey("keydown", "KeyQ"); stepSeconds(0.08); sendKey("keyup", "KeyQ"); }
    alignGuard++;
  }
  if (!state.cycleStarted) elements.btnStartCycle.dispatch("click");

  let runGuard = 0;
  while ((!state.bays[0].sterile || !state.bays[1].sterile) && runGuard < 350) {
    if (state.temp < 124) { sendKey("keydown", "KeyW"); stepSeconds(0.08); sendKey("keyup", "KeyW"); }
    else if (state.temp > 132) { sendKey("keydown", "KeyS"); stepSeconds(0.08); sendKey("keyup", "KeyS"); }
    if (state.pressure < 180) { sendKey("keydown", "KeyE"); stepSeconds(0.08); sendKey("keyup", "KeyE"); }
    else if (state.pressure > 212) { sendKey("keydown", "KeyQ"); stepSeconds(0.08); sendKey("keyup", "KeyQ"); }
    stepSeconds(0.1);
    runGuard++;
  }
  elements.btnTrayAction.dispatch("click");
  elements.btnTrayAction.dispatch("click");
}
assert.strictEqual(state.mode, "levelComplete");
assert.strictEqual(elements.completeKicker.textContent, "LEVEL 2 COMPLETE");

// Timeout & safety shutdown checks
elements.replayLevelBtn.dispatch("click");
elements.selectLevel1Btn.dispatch("click");
elements.startGameBtn.dispatch("click");
stepSeconds(61);
assert.strictEqual(elements.failReasonBadge.textContent, "TIME EXPIRED");

console.log(`ALL E2E ASSERTIONS PASSED! Best Score: ${state.bestScore}`);
