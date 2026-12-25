/**
 * GTA-style input manager — adapted from viber3d poll-input pattern.
 * Uses e.code for reliable WASD/arrows. Frame snapshot polled once per frame.
 * Also merges gamepad + on-screen touch (VC Web–style).
 */

export type GameInputState = {
  forward: number;
  strafe: number;
  sprint: boolean;
  /** Held C: stroll instead of jog. */
  walk: boolean;
  jump: boolean;
  interact: boolean;
  /** Tab: the second choice for whatever is in front of you. */
  more: boolean;
  punch: boolean;
  brake: boolean;
  handbrake: boolean;
  mouseDeltaX: number;
  mouseDeltaY: number;
  pointerLocked: boolean;
  scrollDelta: number;
};

const live: GameInputState = {
  forward: 0,
  strafe: 0,
  sprint: false,
  walk: false,
  jump: false,
  interact: false,
  more: false,
  punch: false,
  brake: false,
  handbrake: false,
  mouseDeltaX: 0,
  mouseDeltaY: 0,
  pointerLocked: false,
  scrollDelta: 0,
};

/** Virtual overlay (touch) axes/buttons — layered on top of keyboard */
const virtual = {
  forward: 0,
  strafe: 0,
  sprint: false,
  jump: false,
  interact: false,
  punch: false,
  brake: false,
};

/** Immutable snapshot for the current frame (set by beginFrameInput) */
let frame: GameInputState = { ...live };

let initialized = false;
let inputBlocked = false;
export function setGameInputBlocked(blocked: boolean) {
  inputBlocked = blocked;
  clearHeldInput();
}
export const isInputBlocked = () => inputBlocked;
let canvasEl: HTMLCanvasElement | null = null;
/** Hand the mouse to the game. The browser may say no just after Esc; then a click on the street does it. */
export function requestLook() {
  if (!canvasEl || window.matchMedia("(pointer: coarse)").matches) return;
  try { Promise.resolve(canvasEl.requestPointerLock?.()).catch(() => {}); } catch { /* the hint on screen says what to do */ }
}
let prevPadInteract = false;
let prevPadPunch = false, prevPadMore = false;
let prevPadJump = false;

function applyKey(code: string, key: string, down: boolean) {
  const k = key.toLowerCase();
  const isW = code === "KeyW" || code === "ArrowUp" || k === "w" || k === "arrowup";
  const isS = code === "KeyS" || code === "ArrowDown" || k === "s" || k === "arrowdown";
  const isA = code === "KeyA" || code === "ArrowLeft" || k === "a" || k === "arrowleft";
  const isD = code === "KeyD" || code === "ArrowRight" || k === "d" || k === "arrowright";

  if (isW) live.forward = down ? 1 : live.forward === 1 ? 0 : live.forward;
  if (isS) {
    live.forward = down ? -1 : live.forward === -1 ? 0 : live.forward;
    live.brake = down;
  }
  if (isA) live.strafe = down ? -1 : live.strafe === -1 ? 0 : live.strafe;
  if (isD) live.strafe = down ? 1 : live.strafe === 1 ? 0 : live.strafe;
  if (code === "ShiftLeft" || code === "ShiftRight" || k === "shift") live.sprint = down;
  if (code === "KeyC" || k === "c") live.walk = down;
  if (code === "Space" || k === " ") {
    live.jump = down;
    live.handbrake = down;
  }
  if (down && (code === "Enter" || code === "NumpadEnter" || code === "KeyF" || k === "f")) live.interact = true;
  if (down && code === "Tab") live.more = true;
}

function onKeyDown(e: KeyboardEvent) {
  if (inputBlocked) return;
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (e.repeat && ["Enter", "NumpadEnter", "Tab", "KeyF"].includes(e.code)) { e.preventDefault(); return; }
  applyKey(e.code, e.key, true);
  if (["Enter", "NumpadEnter", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code) || e.key === " ") {
    e.preventDefault();
  }
}

function onKeyUp(e: KeyboardEvent) {
  applyKey(e.code, e.key, false);
}

function onMouseMove(e: MouseEvent) {
  if (live.pointerLocked) {
    live.mouseDeltaX += e.movementX;
    live.mouseDeltaY += e.movementY;
  }
}

function onPointerLockChange() {
  live.pointerLocked = !!canvasEl && document.pointerLockElement === canvasEl;
}

function onWheel(e: WheelEvent) {
  if (!live.pointerLocked) return;
  e.preventDefault();
  live.scrollDelta += e.deltaY;
}

function onClick() {
  if (!canvasEl) return;
  if (!live.pointerLocked) {
    requestLook();
  } else {
    live.punch = true;
  }
}

function clearHeldInput() {
  live.forward=live.strafe=0;
  live.sprint=live.walk=live.jump=live.interact=live.more=live.punch=live.brake=live.handbrake=false;
  live.mouseDeltaX=live.mouseDeltaY=live.scrollDelta=0;
  virtual.forward=virtual.strafe=0;
  virtual.sprint=virtual.jump=virtual.interact=virtual.punch=virtual.brake=false;
}

/** Deadzone for sticks */
function dz(v: number, dead = 0.18) {
  return Math.abs(v) < dead ? 0 : v;
}

function pollGamepadIntoLive() {
  const pads = navigator.getGamepads?.() ?? [];
  const pad = pads.find((p) => p && p.connected);
  if (!pad) return;

  const lx = dz(pad.axes[0] ?? 0);
  const ly = dz(pad.axes[1] ?? 0);
  const rx = dz(pad.axes[2] ?? 0);
  const ry = dz(pad.axes[3] ?? 0);

  // Left stick overrides keyboard axes when significant
  if (Math.abs(lx) > 0.01 || Math.abs(ly) > 0.01) {
    live.strafe = Math.max(-1, Math.min(1, lx));
    live.forward = Math.max(-1, Math.min(1, -ly));
    live.brake = ly > 0.4;
  }

  // Right stick → look
  live.mouseDeltaX += rx * 14;
  live.mouseDeltaY += ry * 10;

  const a = !!pad.buttons[0]?.pressed; // A / Cross — jump / handbrake
  const b = !!pad.buttons[1]?.pressed; // B / Circle — punch
  const x = !!pad.buttons[2]?.pressed; // X / Square — interact
  const lb = !!pad.buttons[4]?.pressed;
  const rb = !!pad.buttons[5]?.pressed;
  const lt = (pad.buttons[6]?.value ?? 0) > 0.3;
  const rt = (pad.buttons[7]?.value ?? 0) > 0.3;

  live.sprint = live.sprint || lb || rb || rt;
  if (lt) live.brake = true;

  if (a && !prevPadJump) {
    live.jump = true;
    live.handbrake = true;
  } else if (!a) {
    // keep keyboard jump; only clear pad-driven if we set it this frame via edge — leave handbrake to keyboard Space
  }
  live.handbrake = live.handbrake || a;
  live.jump = live.jump || a;

  const y = !!pad.buttons[3]?.pressed; // Y / Triangle — second choice, or the phone
  if (y && !prevPadMore) live.more = true;
  prevPadMore = y;
  if (x && !prevPadInteract) live.interact = true;
  if (b && !prevPadPunch) live.punch = true;

  prevPadJump = a;
  prevPadInteract = x;
  prevPadPunch = b;
}

function mergeVirtual() {
  if (Math.abs(virtual.forward) > 0.01 || Math.abs(virtual.strafe) > 0.01) {
    live.forward = virtual.forward;
    live.strafe = virtual.strafe;
    live.brake = virtual.forward < -0.35 || virtual.brake;
  }
  if (virtual.sprint) live.sprint = true;
  if (virtual.jump) {
    live.jump = true;
    live.handbrake = true;
  }
  if (virtual.brake) live.brake = true;
  if (virtual.interact) live.interact = true;
  if (virtual.punch) live.punch = true;
}

export function setVirtualAxis(strafe: number, forward: number) {
  virtual.strafe = Math.max(-1, Math.min(1, strafe));
  virtual.forward = Math.max(-1, Math.min(1, forward));
}

export function setVirtualButton(
  key: "sprint" | "jump" | "interact" | "more" | "punch" | "brake",
  down: boolean
) {
  if (key === "more") { if (down) live.more = true; return; }
  virtual[key] = down;
  if (key === "interact" && down) live.interact = true;
  if (key === "punch" && down) live.punch = true;
}

export function initGameInput(canvas: HTMLCanvasElement) {
  if (initialized && canvasEl === canvas) return;
  if (initialized) destroyGameInput();
  canvasEl = canvas;
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener('blur',clearHeldInput);
  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("pointerlockchange", onPointerLockChange);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  initialized = true;
}

export function destroyGameInput() {
  if (!initialized) return;
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("keyup", onKeyUp);
  window.removeEventListener('blur',clearHeldInput);
  clearHeldInput();
  document.removeEventListener("mousemove", onMouseMove);
  document.removeEventListener("pointerlockchange", onPointerLockChange);
  canvasEl?.removeEventListener("click", onClick);
  canvasEl?.removeEventListener("wheel", onWheel);
  canvasEl = null;
  initialized = false;
}

/** Call once at the start of each frame (priority -1). */
export function beginFrameInput() {
  if (inputBlocked) { clearHeldInput(); frame = { ...live }; return; }
  // Keyboard is persistent; gamepad/touch overlays exist only for this snapshot.
  const keyboard={forward:live.forward,strafe:live.strafe,sprint:live.sprint,jump:live.jump,brake:live.brake,handbrake:live.handbrake};
  try {
    pollGamepadIntoLive();
  } catch {
    /* ignore */
  }
  mergeVirtual();

  frame = {
    ...live,
    mouseDeltaX: live.mouseDeltaX,
    mouseDeltaY: live.mouseDeltaY,
    scrollDelta: live.scrollDelta,
    interact: live.interact,
    punch: live.punch,
  };
  Object.assign(live,keyboard);
  // Clear one-shots after snapshot
  live.mouseDeltaX = 0;
  live.mouseDeltaY = 0;
  live.scrollDelta = 0;
  live.interact = false;
  live.more = false;
  live.punch = false;
  // Edge-triggered virtual interact/punch clear after consume
  if (virtual.interact) virtual.interact = false;
  if (virtual.punch) virtual.punch = false;
}

/** Read this frame's input (safe for all systems in the same frame). */
export function getFrameInput(): Readonly<GameInputState> {
  return frame;
}

/** @deprecated use getFrameInput after beginFrameInput */
export function pollGameInput(): GameInputState {
  beginFrameInput();
  return frame as GameInputState;
}

export function getGameInput(): Readonly<GameInputState> {
  return live;
}

export function exitPointerLock() {
  if (document.pointerLockElement) document.exitPointerLock();
}
