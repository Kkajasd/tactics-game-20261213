// world.js — Bannerfall's rules: the board, Dijkstra movement over terrain
// costs, combat forecasts, skills, the speed-ordered turn queue and the
// enemy mind. Pure state and decisions; drawing lives in render.js.

import { CHAPTERS, CLASSES, COLS, HEROES, ROWS, TERRAIN } from "./config.js";

let nextId = 1;

export function makeUnit(name, cls, side, x, y, carryHp) {
  const c = CLASSES[cls];
  return {
    id: nextId++, name, cls, side, x, y,
    hp: carryHp ? Math.min(c.hp, carryHp) : c.hp, maxHp: c.hp,
    atk: c.atk, def: c.def, spd: c.spd, move: c.move,
    minR: c.minR, maxR: c.maxR, hit: c.hit,
    acted: false, guard: 0, kills: 0, dealt: 0, px: x, py: y, flash: 0,
  };
}

export class World {
  constructor() {
    this.screen = "title"; // title | battle | chapterEnd | victory | defeat
    this.chapter = 0;
    this.round = 1;
    this.units = [];
    this.map = [];
    this.queue = [];       // unit ids in acting order this round
    this.activeId = null;
    this.phase = "move";   // move | act | anim | enemy | done
    this.cursor = { x: 0, y: 0 };
    this.hover = null;
    this.moveTiles = new Map(); // "x,y" -> {cost, path}
    this.targets = [];     // enemy units the active hero can strike
    this.healTargets = [];
    this.skillArmed = false;
    this.movedFrom = null;
    this.rideTiles = 0;
    this.log = [];
    this.floaters = [];    // damage numbers {x,y,text,color,t}
    this.bursts = [];      // particle bursts {x,y,color,t,seed}
    this.projectiles = []; // {x0,y0,x1,y1,t,kind}
    this.shake = 0;
    this.banner = null;    // {text, sub, t}
    this.carry = null;     // hero HP carried between chapters
    this.stats = { rounds: 0, kills: 0, dealt: 0, taken: 0 };
    this.rngState = 20261213;
    this.help = false;
    this.time = 0;
  }

  rng() { // deterministic LCG so screenshot scenes are stable
    this.rngState = (this.rngState * 1103515245 + 12345) & 0x7fffffff;
    return this.rngState / 0x7fffffff;
  }

  startCampaign() {
    this.chapter = 0;
    this.carry = null;
    this.stats = { rounds: 0, kills: 0, dealt: 0, taken: 0 };
    this.loadChapter(0);
  }

  loadChapter(index) {
    const ch = CHAPTERS[index];
    this.chapter = index;
    this.map = ch.map;
    this.units = [];
    HEROES.forEach((h, i) => {
      const [x, y] = ch.heroes[i];
      const carry = this.carry ? Math.ceil(this.carry[i] + CLASSES[h.cls].hp * 0.5) : null;
      this.units.push(makeUnit(h.name, h.cls, "hero", x, y, carry));
    });
    for (const f of ch.foes) this.units.push(makeUnit(f.name, f.cls, "foe", f.at[0], f.at[1]));
    this.round = 1;
    this.log = [];
    this.floaters = []; this.bursts = []; this.projectiles = [];
    this.screen = "battle";
    this.say(ch.title, ch.brief);
    this.addLog(ch.objective + ".");
    this.beginRound();
  }

  say(text, sub) { this.banner = { text, sub: sub || "", t: 0 }; }
  addLog(line) { this.log.unshift(line); this.log = this.log.slice(0, 6); }

  terrainAt(x, y) { return TERRAIN[this.map[y][x]]; }
  glyphAt(x, y) { return this.map[y][x]; }
  unitAt(x, y) { return this.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null; }
  byId(id) { return this.units.find((u) => u.id === id) || null; }
  active() { return this.byId(this.activeId); }
  heroes() { return this.units.filter((u) => u.side === "hero" && u.hp > 0); }
  foes() { return this.units.filter((u) => u.side === "foe" && u.hp > 0); }
  dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

  // ---- turn order: every living unit, fastest first, heroes win ties ----
  beginRound() {
    for (const u of this.units) { u.acted = false; if (u.guard > 0) u.guard = 0; }
    // villages and the keep mend whoever stands on them
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      const heal = this.terrainAt(u.x, u.y).heal;
      if (heal && u.hp < u.maxHp && this.round > 1) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        this.floaters.push({ x: u.x, y: u.y, text: "+" + heal, color: "#8fe388", t: 0 });
      }
    }
    this.queue = this.units.filter((u) => u.hp > 0)
      .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === "hero" ? -1 : 1))
      .map((u) => u.id);
    this.nextTurn();
  }

  nextTurn() {
    if (this.checkEnd()) return;
    while (this.queue.length) {
      const id = this.queue.shift();
      const u = this.byId(id);
      if (!u || u.hp <= 0) continue;
      this.activeId = id;
      this.cursor = { x: u.x, y: u.y };
      this.movedFrom = null;
      this.rideTiles = 0;
      this.skillArmed = false;
      this.targets = []; this.healTargets = [];
      if (u.side === "hero") {
        this.phase = "move";
        this.computeMoves(u);
      } else {
        this.phase = "enemy";
        this.moveTiles = new Map();
      }
      return;
    }
    this.round++;
    this.stats.rounds++;
    this.say("Round " + this.round, "");
    this.beginRound();
  }

  endTurn() {
    const u = this.active();
    if (u) u.acted = true;
    this.activeId = null;
    this.moveTiles = new Map();
    this.targets = []; this.healTargets = [];
    this.phase = "anim";
  }

  // ---- movement: Dijkstra over terrain costs, foes block, allies pass ----
  computeMoves(u) {
    this.moveTiles = new Map();
    const key = (x, y) => x + "," + y;
    const best = new Map([[key(u.x, u.y), { cost: 0, path: [[u.x, u.y]] }]]);
    const open = [[0, u.x, u.y]];
    while (open.length) {
      open.sort((a, b) => a[0] - b[0]);
      const [cost, x, y] = open.shift();
      const cur = best.get(key(x, y));
      if (!cur || cost > cur.cost) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const t = this.terrainAt(nx, ny);
        if (t.cost >= 99) continue;
        if (u.cls === "cavalry" && this.glyphAt(nx, ny) === "M") continue;
        const occ = this.unitAt(nx, ny);
        if (occ && occ.side !== u.side) continue;
        const nc = cost + t.cost;
        if (nc > u.move) continue;
        const prev = best.get(key(nx, ny));
        if (!prev || nc < prev.cost) {
          best.set(key(nx, ny), { cost: nc, path: [...cur.path, [nx, ny]] });
          open.push([nc, nx, ny]);
        }
      }
    }
    for (const [k, v] of best) {
      const [x, y] = k.split(",").map(Number);
      const occ = this.unitAt(x, y);
      if (!occ || occ.id === u.id) this.moveTiles.set(k, v);
    }
    return this.moveTiles;
  }

  attackRange(u, skill) {
    let min = u.minR, max = u.maxR;
    if (skill && u.cls === "archer") max = 4;
    return [min, max];
  }

  // Every tile the active unit could strike from where it stands (red wash).
  threatTiles(u, skill) {
    const [min, max] = this.attackRange(u, skill);
    const tiles = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - u.x) + Math.abs(y - u.y);
      if (d >= min && d <= max) tiles.push([x, y]);
    }
    return tiles;
  }

  refreshTargets() {
    const u = this.active();
    this.targets = []; this.healTargets = [];
    if (!u) return;
    const [min, max] = this.attackRange(u, this.skillArmed);
    for (const e of this.units) {
      if (e.hp <= 0 || e.id === u.id) continue;
      const d = this.dist(u, e);
      if (e.side !== u.side && d >= min && d <= max) this.targets.push(e);
      if (u.cls === "healer" && e.side === u.side && d >= 1 && d <= 2 && e.hp < e.maxHp)
        this.healTargets.push(e);
    }
  }

  // ---- combat maths, shared by the forecast panel and the real blow ----
  forecast(att, def, skill) {
    const terr = this.terrainAt(def.x, def.y);
    let atk = att.atk;
    if (att.cls === "cavalry") atk += Math.floor(this.rideTiles / 2);
    if (skill && att.cls === "mage") atk += 2;
    const ignoreWoods = skill && att.cls === "archer";
    const soak = def.def + def.guard + (ignoreWoods ? 0 : terr.def);
    const dmg = Math.max(1, atk - soak);
    const avoid = ignoreWoods ? 0 : terr.avoid;
    const hit = Math.max(35, Math.min(100, att.hit - avoid - Math.max(0, def.spd - att.spd) * 2));
    const crit = 5 + Math.max(0, att.spd - def.spd);
    let counter = null;
    const d = this.dist(att, def);
    if (def.hp - dmg > 0 && d >= def.minR && d <= def.maxR && def.cls !== "healer") {
      const cTerr = this.terrainAt(att.x, att.y);
      let cAtk = def.atk;
      if (def.cls === "spear") cAtk = Math.round(cAtk * 1.5);
      counter = {
        dmg: Math.max(1, cAtk - att.def - att.guard - cTerr.def),
        hit: Math.max(35, Math.min(100, def.hit - cTerr.avoid)),
      };
    }
    return { dmg, hit, crit, counter, kills: dmg >= def.hp, terrName: terr.name, terrDef: terr.def };
  }

  strike(att, def, skill) {
    const f = this.forecast(att, def, skill);
    const roll = this.rng() * 100;
    const events = [];
    if (roll > f.hit) {
      events.push({ kind: "miss", att, def });
      this.floaters.push({ x: def.x, y: def.y, text: "MISS", color: "#cfd8e3", t: 0 });
      this.addLog(att.name + " misses " + def.name + ".");
    } else {
      const crit = this.rng() * 100 < f.crit;
      const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
      this.applyDamage(att, def, dmg, crit);
      events.push({ kind: crit ? "crit" : "hit", att, def, dmg });
      // Ember blast splashes the tiles around the target.
      if (skill && att.cls === "mage") {
        for (const e of this.units) {
          if (e.hp > 0 && e.side !== att.side && e.id !== def.id && this.dist(e, def) === 1)
            this.applyDamage(att, e, Math.max(1, Math.round(dmg / 2)), false);
        }
        this.bursts.push({ x: def.x, y: def.y, color: "#ff9a3c", t: 0, seed: this.rng() * 9 });
      }
    }
    // The defender answers if it still stands and can reach.
    if (def.hp > 0 && f.counter) {
      if (this.rng() * 100 <= f.counter.hit) {
        this.applyDamage(def, att, f.counter.dmg, false);
        events.push({ kind: "counter", att: def, def: att, dmg: f.counter.dmg });
      } else {
        this.floaters.push({ x: att.x, y: att.y, text: "MISS", color: "#cfd8e3", t: 0 });
      }
    }
    return events;
  }

  applyDamage(att, def, dmg, crit) {
    def.hp = Math.max(0, def.hp - dmg);
    def.flash = 1;
    att.dealt += dmg;
    if (att.side === "hero") this.stats.dealt += dmg;
    if (def.side === "hero") this.stats.taken += dmg;
    this.floaters.push({
      x: def.x, y: def.y, text: (crit ? "CRIT " : "") + "-" + dmg,
      color: crit ? "#ffd23c" : def.side === "hero" ? "#ff8a7a" : "#ffffff", t: 0,
    });
    this.bursts.push({ x: def.x, y: def.y, color: crit ? "#ffd23c" : "#e8e2d4", t: 0, seed: this.rng() * 9 });
    this.shake = Math.max(this.shake, crit ? 7 : 3);
    this.addLog(att.name + " hits " + def.name + " for " + dmg + (crit ? " (crit!)" : "") + ".");
    if (def.hp <= 0) {
      att.kills++;
      if (att.side === "hero") this.stats.kills++;
      this.addLog(def.name + " falls!");
      this.bursts.push({ x: def.x, y: def.y, color: "#ffb03c", t: 0, seed: this.rng() * 9 });
    }
  }

  healUnit(healer, ally) {
    const amount = Math.min(14, ally.maxHp - ally.hp);
    ally.hp += amount;
    this.floaters.push({ x: ally.x, y: ally.y, text: "+" + amount, color: "#8fe388", t: 0 });
    this.bursts.push({ x: ally.x, y: ally.y, color: "#8fe388", t: 0, seed: this.rng() * 9 });
    this.addLog(healer.name + " mends " + ally.name + " (+" + amount + ").");
  }

  checkEnd() {
    if (this.screen !== "battle") return true;
    if (this.foes().length === 0) {
      this.carry = HEROES.map((h, i) => {
        const u = this.units.find((x) => x.side === "hero" && x.name === h.name);
        return u && u.hp > 0 ? u.hp : Math.ceil(CLASSES[h.cls].hp * 0.4);
      });
      this.screen = this.chapter >= CHAPTERS.length - 1 ? "victory" : "chapterEnd";
      this.phase = "done";
      return true;
    }
    if (this.heroes().length === 0) {
      this.screen = "defeat";
      this.phase = "done";
      return true;
    }
    return false;
  }

  // ---- the enemy mind: score every reachable tile + target pair ----
  planEnemy(u) {
    const moves = this.computeMoves(u);
    let best = null;
    const consider = (x, y, target, score) => {
      if (!best || score > best.score) best = { x, y, target, score };
    };
    for (const [k] of moves) {
      const [x, y] = k.split(",").map(Number);
      const terr = this.terrainAt(x, y);
      const ghost = { ...u, x, y };
      let acted = false;
      for (const h of this.heroes()) {
        const d = Math.abs(x - h.x) + Math.abs(y - h.y);
        if (d >= u.minR && d <= u.maxR) {
          const savedRide = this.rideTiles; this.rideTiles = 0;
          const f = this.forecast(ghost, h, false);
          this.rideTiles = savedRide;
          let score = f.dmg * (f.hit / 100) * 10 + terr.def * 4;
          if (f.kills) score += 120;
          if (h.cls === "healer" || h.cls === "mage") score += 14;
          if (f.counter) score -= f.counter.dmg * 5;
          if (u.hp < u.maxHp * 0.35 && terr.heal) score += 25;
          consider(x, y, h, score);
          acted = true;
        }
      }
      if (!acted) {
        // March on the nearest hero, preferring cover on the way.
        let nearest = 99;
        for (const h of this.heroes())
          nearest = Math.min(nearest, Math.abs(x - h.x) + Math.abs(y - h.y));
        consider(x, y, null, -nearest * 6 + terr.def * 3 + terr.avoid * 0.1);
      }
    }
    return best;
  }
}
