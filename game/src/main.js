// main.js — Bannerfall's shell: canvas scaling, mouse and keyboard input,
// move/attack animation sequencing, the enemy phase driver, and the
// deterministic ?shot= scenes used for the entry screenshots.

import { COLS, ROWS } from "./config.js";
import { World } from "./world.js";
import { BOARD_X, BOARD_Y, BUTTONS, TILE, VIEW_H, VIEW_W, draw } from "./render.js";
import { isMuted, setMuted, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const world = new World();
world.loadChapter(0);
world.screen = "title";
world.banner = null;

let scale = 1, offsetX = 0, offsetY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  offsetX = (canvas.width - VIEW_W * scale) / 2;
  offsetY = (canvas.height - VIEW_H * scale) / 2;
}
window.addEventListener("resize", resize);
resize();

// ------------------------------------------------------------- sequencing
let busy = null;      // {update(dt) -> done}
let waitTimer = 0;
let pending = null;   // callback after waitTimer
let enemyTimer = 0;

function after(seconds, fn) { waitTimer = seconds; pending = fn; }

function animateMove(u, path, done) {
  if (!path || path.length < 2) { u.px = u.x; u.py = u.y; done(); return; }
  let seg = 0, t = 0;
  const speed = 6.5; // tiles per second
  busy = {
    update(dt) {
      t += dt * speed;
      while (t >= 1 && seg < path.length - 1) { t -= 1; seg++; sfx.step(); }
      const a = path[seg], b = path[Math.min(seg + 1, path.length - 1)];
      u.px = a[0] + (b[0] - a[0]) * Math.min(1, t);
      u.py = a[1] + (b[1] - a[1]) * Math.min(1, t);
      if (seg >= path.length - 1) { u.px = u.x; u.py = u.y; busy = null; done(); return true; }
      return false;
    },
  };
}

function animateStrike(att, def, skill, done) {
  const ranged = Math.abs(att.x - def.x) + Math.abs(att.y - def.y) > 1;
  if (ranged) {
    if (att.cls === "archer") sfx.bow(); else sfx.ember();
    world.projectiles.push({
      x0: att.x, y0: att.y, x1: def.x, y1: def.y, t: 0,
      kind: att.cls === "archer" ? "arrow" : "ember",
    });
    after(0.42, () => resolveStrike(att, def, skill, done));
  } else {
    sfx.sword();
    const ox = att.px, oy = att.py;
    const dx = Math.sign(def.x - att.x) * 0.45, dy = Math.sign(def.y - att.y) * 0.45;
    let t = 0, struck = false;
    busy = {
      update(dt) {
        t += dt * 3.4;
        const k = t < 0.5 ? t * 2 : Math.max(0, 2 - t * 2);
        att.px = ox + dx * k; att.py = oy + dy * k;
        if (!struck && t >= 0.5) { struck = true; resolveStrike(att, def, skill, null); }
        if (t >= 1) { att.px = att.x; att.py = att.y; busy = null; done(); return true; }
        return false;
      },
    };
  }
}

function resolveStrike(att, def, skill, done) {
  const hpBefore = def.hp;
  world.strike(att, def, skill);
  if (def.hp <= 0 && hpBefore > 0) sfx.fall();
  else if (def.hp < hpBefore) sfx.hurt();
  if (att.hp <= 0) sfx.fall();
  if (done) after(0.55, done);
}

function finishTurn() {
  world.forecastInfo = null;
  world.endTurn();
  after(0.35, () => {
    if (world.checkEnd()) {
      if (world.screen === "victory" || world.screen === "chapterEnd") sfx.victory();
      if (world.screen === "defeat") sfx.defeat();
      announce();
      return;
    }
    world.nextTurn();
    const u = world.active();
    if (u && u.side === "hero") sfx.turn();
    if (u && u.side === "foe") { sfx.enemyTurn(); enemyTimer = 0.75; }
    announce();
  });
}

function announce() {
  const u = world.active();
  statusEl.textContent = world.screen === "battle" && u
    ? "Round " + world.round + ". " + u.name + " to act. Heroes " +
      world.heroes().length + ", foes " + world.foes().length + "."
    : world.screen;
}

// ------------------------------------------------------------ player acts
function heroMoveTo(x, y) {
  const u = world.active();
  const entry = world.moveTiles.get(x + "," + y);
  if (!u || !entry) return;
  world.movedFrom = { x: u.x, y: u.y };
  world.rideTiles = entry.path.length - 1;
  u.x = x; u.y = y;
  world.cursor = { x, y };
  world.phase = "anim";
  world.moveTiles = new Map();
  sfx.confirm();
  animateMove(u, entry.path, () => {
    world.phase = "act";
    world.refreshTargets();
    updateForecast();
    announce();
  });
}

function heroAttack(def) {
  const u = world.active();
  if (!u) return;
  world.phase = "anim";
  world.targets = []; world.healTargets = [];
  animateStrike(u, def, world.skillArmed, finishTurn);
}

function heroHeal(ally) {
  const u = world.active();
  if (!u) return;
  world.phase = "anim";
  sfx.heal();
  world.healUnit(u, ally);
  after(0.6, finishTurn);
}

function useSkill() {
  const u = world.active();
  if (!u || u.side !== "hero") return;
  if (world.phase !== "move" && world.phase !== "act") return;
  if (u.cls === "knight") {
    // Shieldwall: plant the shield where he stands and end the turn.
    if (world.phase === "move") { world.movedFrom = { x: u.x, y: u.y }; }
    u.guard = 4;
    world.addLog(u.name + " raises the Shieldwall (+4 DEF).");
    world.bursts.push({ x: u.x, y: u.y, color: "#9fc7ff", t: 0, seed: 3 });
    sfx.confirm();
    world.phase = "anim";
    after(0.5, finishTurn);
    return;
  }
  world.skillArmed = !world.skillArmed;
  sfx.select();
  if (world.phase === "act") world.refreshTargets();
  updateForecast();
}

function waitTurn() {
  const u = world.active();
  if (!u || u.side !== "hero") return;
  if (world.phase === "move") {
    world.movedFrom = { x: u.x, y: u.y };
    world.phase = "act";
    world.moveTiles = new Map();
    world.refreshTargets();
    updateForecast();
    sfx.select();
    return;
  }
  if (world.phase === "act") {
    world.addLog(u.name + " holds position.");
    finishTurn();
  }
}

function undoMove() {
  const u = world.active();
  if (!u || world.phase !== "act" || !world.movedFrom) return false;
  u.x = world.movedFrom.x; u.y = world.movedFrom.y;
  u.px = u.x; u.py = u.y;
  world.movedFrom = null;
  world.rideTiles = 0;
  world.phase = "move";
  world.targets = []; world.healTargets = [];
  world.computeMoves(u);
  world.forecastInfo = null;
  sfx.cancel();
  return true;
}

function updateForecast() {
  world.forecastInfo = null;
  const u = world.active();
  if (!u || !world.hover) return;
  if (world.phase === "act") {
    const def = world.targets.find((e) => e.x === world.hover.x && e.y === world.hover.y);
    if (def) world.forecastInfo = { att: u, def, f: world.forecast(u, def, world.skillArmed) };
  } else if (world.phase === "move" && world.moveTiles.has(world.hover.x + "," + world.hover.y)) {
    // Preview the best strike available from the hovered destination.
    const ghost = { ...u, x: world.hover.x, y: world.hover.y };
    const [min, max] = world.attackRange(u, world.skillArmed);
    const def = world.foes().find((e) => {
      const d = Math.abs(e.x - ghost.x) + Math.abs(e.y - ghost.y);
      return d >= min && d <= max;
    });
    if (def) {
      const saved = world.rideTiles;
      const entry = world.moveTiles.get(world.hover.x + "," + world.hover.y);
      world.rideTiles = entry.path.length - 1;
      world.forecastInfo = { att: ghost, def, f: world.forecast(ghost, def, world.skillArmed) };
      world.rideTiles = saved;
    }
  }
}

// -------------------------------------------------------------- enemy acts
function enemyAct() {
  const u = world.active();
  if (!u || u.side !== "foe") return;
  const plan = world.planEnemy(u);
  world.phase = "anim";
  if (!plan) { finishTurn(); return; }
  const entry = world.moveTiles.get(plan.x + "," + plan.y);
  const path = entry ? entry.path : [[u.x, u.y], [plan.x, plan.y]];
  u.x = plan.x; u.y = plan.y;
  world.cursor = { x: u.x, y: u.y };
  animateMove(u, path, () => {
    if (plan.target && plan.target.hp > 0) {
      after(0.3, () => animateStrike(u, plan.target, false, finishTurn));
    } else {
      world.addLog(u.name + " advances.");
      after(0.3, finishTurn);
    }
  });
}

// ------------------------------------------------------------------- input
function toView(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const px = (clientX - rect.left) * (canvas.width / rect.width);
  const py = (clientY - rect.top) * (canvas.height / rect.height);
  return [(px - offsetX) / scale, (py - offsetY) / scale];
}

function tileAt(vx, vy) {
  const x = Math.floor((vx - BOARD_X) / TILE);
  const y = Math.floor((vy - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

function pressTile(tile) {
  if (!tile || world.screen !== "battle" || busy || pending) return;
  const u = world.active();
  if (!u || u.side !== "hero") return;
  world.cursor = { ...tile };
  if (world.phase === "move") {
    if (world.moveTiles.has(tile.x + "," + tile.y)) heroMoveTo(tile.x, tile.y);
    else sfx.cancel();
  } else if (world.phase === "act") {
    const def = world.targets.find((e) => e.x === tile.x && e.y === tile.y);
    const ally = world.healTargets.find((e) => e.x === tile.x && e.y === tile.y);
    if (def) heroAttack(def);
    else if (ally) heroHeal(ally);
    else sfx.cancel();
  }
}

function pressButton(id) {
  if (id === "help") { world.help = !world.help; sfx.select(); return; }
  if (id === "skill") useSkill();
  if (id === "wait") waitTurn();
}

function startOrAdvance() {
  if (world.screen === "title") {
    world.startCampaign();
    sfx.confirm();
    const u = world.active();
    if (u && u.side === "foe") enemyTimer = 0.9;
    announce();
  } else if (world.screen === "chapterEnd") {
    world.loadChapter(world.chapter + 1);
    sfx.confirm();
    announce();
  } else if (world.screen === "victory" || world.screen === "defeat") {
    world.startCampaign();
    sfx.confirm();
    announce();
  }
}

canvas.addEventListener("pointermove", (ev) => {
  const [vx, vy] = toView(ev.clientX, ev.clientY);
  const tile = tileAt(vx, vy);
  const changed = JSON.stringify(tile) !== JSON.stringify(world.hover);
  world.hover = tile;
  if (tile) world.cursor = { ...tile };
  if (changed) updateForecast();
});

canvas.addEventListener("pointerdown", (ev) => {
  const [vx, vy] = toView(ev.clientX, ev.clientY);
  if (world.help) { world.help = false; return; }
  if (world.screen !== "battle") { startOrAdvance(); return; }
  for (const b of BUTTONS) {
    if (vx >= b.x && vx <= b.x + b.w && vy >= b.y && vy <= b.y + b.h) { pressButton(b.id); return; }
  }
  pressTile(tileAt(vx, vy));
});

window.addEventListener("keydown", (ev) => {
  const key = ev.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) ev.preventDefault();
  if (key === "m") { setMuted(!isMuted()); return; }
  if (key === "h") { world.help = !world.help; return; }
  if (world.help) { if (key === "escape") world.help = false; return; }
  if (world.screen !== "battle") {
    if (key === "enter" || key === " ") startOrAdvance();
    return;
  }
  const c = { ...world.cursor };
  if (key === "arrowleft" || key === "a") c.x = Math.max(0, c.x - 1);
  else if (key === "arrowright" || key === "d") c.x = Math.min(COLS - 1, c.x + 1);
  else if (key === "arrowup" || key === "w") c.y = Math.max(0, c.y - 1);
  else if (key === "arrowdown") c.y = Math.min(ROWS - 1, c.y + 1);
  else if (key === "enter") { world.hover = { ...world.cursor }; pressTile({ ...world.cursor }); return; }
  else if (key === " ") { waitTurn(); return; }
  else if (key === "s") { useSkill(); return; }
  else if (key === "escape") { undoMove(); return; }
  else return;
  world.cursor = c;
  world.hover = { ...c };
  updateForecast();
});

// ------------------------------------------------------- screenshot scenes
function setActive(name, queueNames) {
  const u = world.units.find((x) => x.name === name);
  world.activeId = u.id;
  world.queue = queueNames
    .map((n) => world.units.find((x) => x.name === n && x.hp > 0 && x.id !== u.id))
    .filter(Boolean).map((x) => x.id);
  world.cursor = { x: u.x, y: u.y };
  return u;
}

function place(name, x, y, hp) {
  const u = world.units.find((v) => v.name === name);
  if (u) { u.x = x; u.y = y; u.px = x; u.py = y; if (hp !== undefined) u.hp = hp; }
  return u;
}

function shotScene(name) {
  world.banner = null;
  if (name === "cover") {
    // Chapter I mid-battle: Rook the cavalry is about to ride the bridge.
    world.loadChapter(0);
    world.round = 3;
    place("Ser Brant", 6, 3, 33); place("Tamsin", 4, 2, 26); place("Odile", 5, 7, 20);
    place("Brother Ansel", 4, 6, 25); place("Rook", 6, 5, 29); place("Pell", 5, 4, 27);
    const foes = world.foes();
    const spots = [[10, 4, 16], [11, 6, 22], [10, 5, 30], [12, 3, 20], [12, 7, 14], [11, 2, 34]];
    foes.forEach((f, i) => { f.x = spots[i][0]; f.y = spots[i][1]; f.px = f.x; f.py = f.y; f.hp = spots[i][2]; });
    world.units.forEach((u) => { u.acted = ["Tamsin", "Pell"].includes(u.name); });
    const rook = setActive("Rook", ["Raider", "Odile", "Brute", "Ser Brant", "Hexer", "Brother Ansel", "Raider", "Brute"]);
    world.phase = "move";
    world.computeMoves(rook);
    world.hover = { x: 9, y: 4 };
    world.cursor = { x: 9, y: 4 };
    updateForecast();
    world.log = ["Tamsin wounds the bridge raider for 6.", "Pell holds the road against the brute.",
      "Rout the raider band — the bridge is the only way over."];
    world.time = 4.2;
  } else if (name === "combat") {
    // Chapter III: Odile's ember blast hangs over Warden Cale.
    world.loadChapter(2);
    world.round = 4;
    place("Ser Brant", 5, 4, 24); place("Tamsin", 4, 6, 18); place("Odile", 6, 5, 15);
    place("Brother Ansel", 5, 7, 21); place("Rook", 8, 6, 22); place("Pell", 7, 4, 19);
    const warden = place("Warden Cale", 6, 3, 31);
    world.foes().forEach((f, i) => { if (f.name !== "Warden Cale") f.hp = [26, 18, 20, 12, 24, 9, 14][i % 7]; });
    const odile = setActive("Odile", ["Raider", "Tamsin", "Warden Cale", "Pell", "Brother Ansel", "Hexer", "Ser Brant", "Rook"]);
    world.phase = "act";
    world.skillArmed = true;
    world.movedFrom = { x: 6, y: 6 };
    world.refreshTargets();
    world.hover = { x: warden.x, y: warden.y };
    world.cursor = { x: warden.x, y: warden.y };
    updateForecast();
    world.projectiles.push({ x0: odile.x, y0: odile.y, x1: warden.x, y1: warden.y, t: 0.48, kind: "ember" });
    world.bursts.push({ x: 5, y: 3, color: "#ff9a3c", t: 0.35, seed: 4 });
    world.floaters.push({ x: 5, y: 3, text: "-7", color: "#ffffff", t: 0.3 });
    world.log = ["Ember blast splashes the gate guard.", "Ser Brant holds the road at 24 HP.",
      "Defeat Warden Cale and his guard."];
    world.time = 7.7;
  } else if (name === "archer") {
    // Chapter II: Tamsin's Longshot threads the pinewood.
    world.loadChapter(1);
    world.round = 2;
    place("Ser Brant", 6, 4, 31); place("Tamsin", 5, 4, 22); place("Odile", 4, 5, 20);
    place("Brother Ansel", 4, 3, 19); place("Rook", 7, 5, 27); place("Pell", 6, 6, 23);
    const foes = world.foes();
    const spots = [[9, 4, 16], [10, 2, 24], [11, 5, 22], [10, 7, 35], [12, 4, 20], [8, 8, 24], [12, 8, 29]];
    foes.forEach((f, i) => { f.x = spots[i][0]; f.y = spots[i][1]; f.px = f.x; f.py = f.y; f.hp = spots[i][2]; });
    const tamsin = setActive("Tamsin", ["Raider", "Rook", "Archer", "Pell", "Brother Ansel", "Odile", "Brute", "Ser Brant"]);
    world.phase = "act";
    world.skillArmed = true;
    world.movedFrom = { x: 4, y: 4 };
    world.refreshTargets();
    const target = foes[0];
    world.hover = { x: target.x, y: target.y };
    world.cursor = { x: target.x, y: target.y };
    updateForecast();
    world.projectiles.push({ x0: tamsin.x, y0: tamsin.y, x1: target.x, y1: target.y, t: 0.45, kind: "arrow" });
    world.log = ["Rook rides down the road raider for 8.", "The pinewood gives +2 DEF and 15% avoid.",
      "Defeat every ambusher."];
    world.time = 2.9;
  } else if (name === "victory") {
    world.loadChapter(2);
    world.round = 6;
    place("Ser Brant", 6, 4, 18); place("Tamsin", 5, 5, 14); place("Odile", 6, 6, 11);
    place("Brother Ansel", 5, 7, 17); place("Rook", 8, 5, 20); place("Pell", 7, 4, 13);
    world.foes().forEach((f) => { f.hp = 0; });
    world.units.filter((u) => u.side === "hero").forEach((u, i) => { u.dealt = [64, 58, 74, 12, 71, 63][i]; u.kills = [3, 4, 5, 1, 5, 3][i]; });
    world.stats = { rounds: 14, kills: 21, dealt: 342, taken: 187 };
    world.screen = "victory";
    world.phase = "done";
    world.time = 9.4;
  }
  world.banner = null;
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) shotScene(shot);

// -------------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  world.time += dt;
  if (!shot) {
    if (world.banner) world.banner.t += dt;
    world.floaters = world.floaters.filter((f) => (f.t += dt / 1.15) < 1);
    world.bursts = world.bursts.filter((b) => (b.t += dt / 0.55) < 1);
    world.projectiles = world.projectiles.filter((p) => (p.t += dt / 0.4) < 1.05);
    world.shake = Math.max(0, world.shake - dt * 22);
    for (const u of world.units) u.flash = Math.max(0, u.flash - dt * 3);
    if (busy) busy.update(dt);
    else if (pending) {
      waitTimer -= dt;
      if (waitTimer <= 0) { const fn = pending; pending = null; fn(); }
    } else if (world.screen === "battle" && world.phase === "enemy") {
      enemyTimer -= dt;
      if (enemyTimer <= 0) enemyAct();
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#120d08";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  draw(ctx, world, isMuted());
  if (shot && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();
