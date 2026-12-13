// render.js — Bannerfall's painted board: terrain, banner-company figures,
// movement and attack washes, the turn-order rail, forecasts and screens.
// Everything is drawn in code on one 1280x720 canvas; no image files.

import { CHAPTERS, CLASSES, COLS, HELP_LINES, ROWS } from "./config.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BOARD_X = 26;
export const BOARD_Y = 86;
export const TILE = 54;
export const PANEL_X = 806;
export const PANEL_W = 448;

export const BUTTONS = [
  { id: "skill", label: "Skill  [S]", x: PANEL_X + 16, y: 612, w: 132, h: 44 },
  { id: "wait", label: "Wait  [Space]", x: PANEL_X + 160, y: 612, w: 132, h: 44 },
  { id: "help", label: "Help  [H]", x: PANEL_X + 304, y: 612, w: 128, h: 44 },
];

function hash(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + (salt || 0) * 974634211) >>> 0;
  n = (n ^ (n >> 13)) * 1274126177 >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill || "rgba(38,28,20,.92)"; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14);
  ctx.strokeStyle = "rgba(232,197,132,.55)"; ctx.lineWidth = 1.6; ctx.stroke();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color || "#f3e9d2";
  ctx.font = (weight || 600) + " " + size + "px Georgia, 'Times New Roman', serif";
  ctx.textAlign = align || "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(s, x, y);
}

const tileXY = (x, y) => [BOARD_X + x * TILE, BOARD_Y + y * TILE];

// ---------------------------------------------------------------- terrain
function drawTerrain(ctx, world, t) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const [px, py] = tileXY(x, y);
    const g = world.glyphAt(x, y);
    const v = hash(x, y, 1);
    // meadow base, checker of two moss greens with warm variation
    const base = (x + y) % 2 ? "#6d8f4e" : "#779a55";
    ctx.fillStyle = g === "W" ? "#3d6e8a" : g === "M" ? "#8a7f72" : g === "#" ? "#7d7468" : base;
    ctx.fillRect(px, py, TILE, TILE);
    if (g !== "W") { // grass flecks
      ctx.strokeStyle = "rgba(46,74,34,.5)"; ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const gx = px + 6 + hash(x, y, 10 + i) * 42, gy = py + 10 + hash(x, y, 20 + i) * 38;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 5); ctx.stroke();
      }
      if (v > 0.86) { ctx.fillStyle = "#e8d98a"; ctx.beginPath(); ctx.arc(px + 12 + v * 30, py + 14 + v * 24, 2.2, 0, 7); ctx.fill(); }
    }
    if (g === "r" || g === "B") drawRoad(ctx, px, py, g === "B");
    if (g === "W") drawWater(ctx, px, py, x, y, t);
    if (g === "F") drawPines(ctx, px, py, x, y);
    if (g === "M") drawCrag(ctx, px, py, x, y);
    if (g === "V") drawVillage(ctx, px, py, x, y);
    if (g === "C") drawKeep(ctx, px, py);
    if (g === "#") drawRuin(ctx, px, py, x, y);
    ctx.strokeStyle = "rgba(30,42,24,.35)"; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  // board frame
  ctx.strokeStyle = "#2b1d12"; ctx.lineWidth = 6;
  ctx.strokeRect(BOARD_X - 3, BOARD_Y - 3, COLS * TILE + 6, ROWS * TILE + 6);
  ctx.strokeStyle = "rgba(232,197,132,.7)"; ctx.lineWidth = 1.6;
  ctx.strokeRect(BOARD_X - 6, BOARD_Y - 6, COLS * TILE + 12, ROWS * TILE + 12);
}

function drawRoad(ctx, px, py, bridge) {
  ctx.fillStyle = bridge ? "#9a8d7a" : "#b39b6d";
  ctx.fillRect(px, py + 12, TILE, TILE - 24);
  ctx.fillStyle = bridge ? "rgba(70,58,44,.55)" : "rgba(122,96,58,.5)";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * 13, py + 14, 2, TILE - 28);
  if (bridge) {
    ctx.fillStyle = "#6e5a42";
    ctx.fillRect(px, py + 8, TILE, 5); ctx.fillRect(px, py + TILE - 13, TILE, 5);
  }
}

function drawWater(ctx, px, py, x, y, t) {
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, "#4a86a8"); grad.addColorStop(1, "#2f5d7d");
  ctx.fillStyle = grad; ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "rgba(220,242,255,.65)"; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 12 + i * 16 + Math.sin(t * 1.6 + x + i * 2) * 2;
    const wx = px + 6 + hash(x, y, 30 + i) * 18;
    ctx.beginPath(); ctx.arc(wx, wy, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(wx + 20, wy + 3, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
}

function drawPines(ctx, px, py, x, y) {
  const trees = [[16, 34, 1], [34, 28, 0.85], [26, 44, 0.7]];
  for (const [ox, oy, s] of trees) {
    const cx = px + ox + (hash(x, y, ox) - 0.5) * 6, base = py + oy + 10;
    ctx.fillStyle = "rgba(20,36,18,.35)";
    ctx.beginPath(); ctx.ellipse(cx, base + 2, 13 * s, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#5a4230"; ctx.fillRect(cx - 2, base - 8 * s, 4, 9 * s);
    for (let i = 0; i < 3; i++) {
      const w = (22 - i * 5) * s, ty = base - 8 * s - i * 11 * s;
      ctx.fillStyle = ["#2f5d33", "#38693b", "#417a44"][i];
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, ty); ctx.lineTo(cx + w / 2, ty); ctx.lineTo(cx, ty - 16 * s);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawCrag(ctx, px, py, x, y) {
  const j = (hash(x, y, 7) - 0.5) * 6;
  ctx.fillStyle = "rgba(40,34,28,.3)";
  ctx.beginPath(); ctx.ellipse(px + 27, py + 47, 22, 5, 0, 0, 7); ctx.fill();
  const peak = (cx, h, w, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx - w, py + 48); ctx.lineTo(cx + j, py + 48 - h); ctx.lineTo(cx + w, py + 48);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4f1e8";
    ctx.beginPath();
    ctx.moveTo(cx + j - w * 0.28, py + 48 - h * 0.72);
    ctx.lineTo(cx + j, py + 48 - h);
    ctx.lineTo(cx + j + w * 0.3, py + 48 - h * 0.7);
    ctx.lineTo(cx + j + w * 0.08, py + 48 - h * 0.6);
    ctx.closePath(); ctx.fill();
  };
  peak(px + 17, 30, 16, "#6f6357");
  peak(px + 34, 42, 20, "#7d7060");
}

function drawVillage(ctx, px, py, x, y) {
  ctx.fillStyle = "rgba(60,44,26,.3)";
  ctx.beginPath(); ctx.ellipse(px + 27, py + 46, 20, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#e6d3ae"; ctx.fillRect(px + 12, py + 26, 30, 19);
  ctx.fillStyle = "#a85a38";
  ctx.beginPath();
  ctx.moveTo(px + 8, py + 27); ctx.lineTo(px + 27, py + 12); ctx.lineTo(px + 46, py + 27);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5a4230"; ctx.fillRect(px + 23, py + 33, 8, 12);
  ctx.fillStyle = "#ffd98a"; ctx.fillRect(px + 15, py + 31, 6, 6); ctx.fillRect(px + 34, py + 31, 6, 6);
  if (hash(x, y, 3) > 0.4) { ctx.fillStyle = "#7d7468"; ctx.fillRect(px + 36, py + 13, 5, 9); }
}

function drawKeep(ctx, px, py) {
  ctx.fillStyle = "#8d8272"; ctx.fillRect(px + 6, py + 14, TILE - 12, TILE - 14);
  ctx.fillStyle = "#776c5c";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 11, py + 7, 7, 10);
  ctx.strokeStyle = "rgba(50,42,32,.5)"; ctx.lineWidth = 1;
  for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.moveTo(px + 6, py + 26 + r * 9); ctx.lineTo(px + TILE - 6, py + 26 + r * 9); ctx.stroke(); }
  ctx.fillStyle = "#3a2c1e";
  ctx.beginPath(); ctx.arc(px + 27, py + TILE, 9, Math.PI, 0); ctx.fill();
  ctx.fillRect(px + 18, py + 38, 18, TILE - 38);
  ctx.fillStyle = "#c0392b";
  ctx.beginPath(); ctx.moveTo(px + 27, py + 2); ctx.lineTo(px + 42, py + 6); ctx.lineTo(px + 27, py + 11); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#4a3826"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 27, py + 1); ctx.lineTo(px + 27, py + 16); ctx.stroke();
}

function drawRuin(ctx, px, py, x, y) {
  ctx.fillStyle = "#8d8272";
  const heights = [30, 20, 36, 16];
  heights.forEach((h, i) => {
    ctx.fillRect(px + 4 + i * 12, py + TILE - h, 11, h);
    ctx.fillStyle = "#776c5c"; ctx.fillRect(px + 4 + i * 12, py + TILE - h, 11, 4);
    ctx.fillStyle = "#8d8272";
  });
  ctx.strokeStyle = "rgba(50,42,32,.55)";
  ctx.beginPath(); ctx.moveTo(px + 6, py + 30); ctx.lineTo(px + 20, py + 42); ctx.lineTo(px + 34, py + 34); ctx.stroke();
  if (hash(x, y, 5) > 0.5) { ctx.fillStyle = "#5d7a44"; ctx.beginPath(); ctx.arc(px + 42, py + 44, 6, 0, 7); ctx.fill(); }
}

// ------------------------------------------------------------------- units
function drawUnit(ctx, u, t, isActive, isTarget, isHeal) {
  const cx = BOARD_X + u.px * TILE + TILE / 2;
  const bob = isActive ? Math.sin(t * 5) * 2.2 : Math.sin(t * 2 + u.id) * 0.8;
  const cy = BOARD_Y + u.py * TILE + TILE / 2 + bob;
  const cls = CLASSES[u.cls];
  const hero = u.side === "hero";
  const dead = u.hp <= 0;

  ctx.save();
  if (dead) ctx.globalAlpha = 0.35;
  // ground shadow + team ring
  ctx.fillStyle = "rgba(18,26,14,.4)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 17, 6, 0, 0, 7); ctx.fill();
  ctx.lineWidth = isActive ? 3.4 : 2.4;
  ctx.strokeStyle = isTarget ? "#ff5347" : isHeal ? "#8fe388" : hero ? "#ffd23c" : "#ff7a5c";
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 18, 7, 0, 0, 7); ctx.stroke();
  if (isActive) {
    ctx.strokeStyle = "rgba(255,255,255," + (0.55 + Math.sin(t * 6) * 0.3) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 22, 9, 0, 0, 7); ctx.stroke();
    // bouncing arrow over the active unit
    const ay = cy - 38 + Math.sin(t * 6) * 3;
    ctx.fillStyle = "#ffd23c";
    ctx.beginPath(); ctx.moveTo(cx - 8, ay); ctx.lineTo(cx + 8, ay); ctx.lineTo(cx, ay + 11); ctx.closePath(); ctx.fill();
  }
  if (u.acted && !isActive && hero) ctx.globalAlpha *= 0.72;

  if (u.cls === "cavalry") drawHorse(ctx, cx, cy, cls);
  // cloak / body
  const bodyY = u.cls === "cavalry" ? cy - 12 : cy;
  const grad = ctx.createLinearGradient(cx, bodyY - 16, cx, bodyY + 20);
  grad.addColorStop(0, cls.color); grad.addColorStop(1, shade(cls.color, -38));
  ctx.fillStyle = u.flash > 0.4 ? "#ffffff" : grad;
  ctx.beginPath();
  ctx.moveTo(cx - 13, bodyY + 19);
  ctx.quadraticCurveTo(cx - 14, bodyY - 8, cx - 7, bodyY - 13);
  ctx.lineTo(cx + 7, bodyY - 13);
  ctx.quadraticCurveTo(cx + 14, bodyY - 8, cx + 13, bodyY + 19);
  ctx.quadraticCurveTo(cx, bodyY + 23, cx - 13, bodyY + 19);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(24,16,10,.65)"; ctx.lineWidth = 1.6; ctx.stroke();
  // sash / trim
  ctx.strokeStyle = cls.trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 8, bodyY - 6); ctx.lineTo(cx + 8, bodyY + 8); ctx.stroke();
  ctx.fillStyle = hero ? "#ffd23c" : "#3a2c1e";
  ctx.beginPath(); ctx.arc(cx, bodyY + 1, 3.4, 0, 7); ctx.fill();
  // head
  ctx.fillStyle = "#f0c8a0";
  ctx.beginPath(); ctx.arc(cx, bodyY - 19, 8.4, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(24,16,10,.5)"; ctx.lineWidth = 1.2; ctx.stroke();
  drawHeadgear(ctx, u, cx, bodyY - 19, cls);
  drawWeapon(ctx, u, cx, bodyY, cls, t);
  ctx.restore();

  if (!dead) drawHpBar(ctx, u, cx, BOARD_Y + u.py * TILE + 3);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return "rgb(" + r + "," + g + "," + b + ")";
}

function drawHorse(ctx, cx, cy, cls) {
  ctx.fillStyle = "#7a5230";
  ctx.beginPath(); ctx.ellipse(cx, cy + 8, 21, 10, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 19, cy - 3, 8, 6, -0.6, 0, 7); ctx.fill(); // head
  ctx.fillStyle = "#4a3220";
  ctx.beginPath(); ctx.moveTo(cx + 12, cy - 8); ctx.lineTo(cx + 20, cy - 13); ctx.lineTo(cx + 22, cy - 4); ctx.closePath(); ctx.fill(); // mane
  ctx.strokeStyle = "#5d3f24"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (const [lx, ly] of [[-14, 20], [-6, 21], [10, 21], [17, 19]]) {
    ctx.beginPath(); ctx.moveTo(cx + lx, cy + 13); ctx.lineTo(cx + lx + (lx > 0 ? 3 : -3), cy + ly); ctx.stroke();
  }
  ctx.strokeStyle = "#3a2817"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx - 20, cy + 3); ctx.quadraticCurveTo(cx - 27, cy + 12, cx - 24, cy + 20); ctx.stroke(); // tail
  ctx.fillStyle = cls.color; ctx.fillRect(cx - 9, cy - 1, 18, 9); // caparison
  ctx.fillStyle = cls.trim; ctx.fillRect(cx - 9, cy + 6, 18, 2.4);
}

function drawHeadgear(ctx, u, cx, hy, cls) {
  if (u.cls === "knight" || u.cls === "warden" || u.cls === "brute") {
    ctx.fillStyle = u.cls === "warden" ? "#4a2c2c" : "#b9c4cf";
    ctx.beginPath(); ctx.arc(cx, hy - 1, 9.4, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 9.4, hy - 2, 18.8, 3);
    if (u.cls === "knight") { // plume
      ctx.fillStyle = "#3f6fb5";
      ctx.beginPath(); ctx.ellipse(cx, hy - 13, 4, 7, 0.4, 0, 7); ctx.fill();
    }
    if (u.cls === "warden") { // ember crown
      ctx.fillStyle = "#ffb03c";
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 7 - 3, hy - 8); ctx.lineTo(cx + i * 7, hy - 19); ctx.lineTo(cx + i * 7 + 3, hy - 8);
        ctx.closePath(); ctx.fill();
      }
    }
    if (u.cls === "brute") { // horns
      ctx.strokeStyle = "#e8dcc2"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx - 8, hy - 6); ctx.quadraticCurveTo(cx - 15, hy - 12, cx - 13, hy - 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8, hy - 6); ctx.quadraticCurveTo(cx + 15, hy - 12, cx + 13, hy - 18); ctx.stroke();
    }
  } else if (u.cls === "mage" || u.cls === "hexer") {
    ctx.fillStyle = cls.color;
    ctx.beginPath();
    ctx.moveTo(cx - 10, hy - 3); ctx.lineTo(cx + 3, hy - 24); ctx.lineTo(cx + 10, hy - 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(cls.color, -30); ctx.fillRect(cx - 11, hy - 5, 22, 3.4);
  } else if (u.cls === "healer") {
    ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, hy - 2, 10.4, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.fillStyle = "#ffd23c"; ctx.beginPath(); ctx.arc(cx, hy - 13, 3, 0, 7); ctx.fill();
  } else { // hood
    ctx.fillStyle = shade(cls.color, -18);
    ctx.beginPath(); ctx.arc(cx, hy - 1, 10, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 10, hy - 2); ctx.lineTo(cx, hy - 17); ctx.lineTo(cx + 10, hy - 2); ctx.closePath(); ctx.fill();
  }
  // eyes
  ctx.fillStyle = "#2b1d12";
  ctx.beginPath(); ctx.arc(cx - 3, hy + 1, 1.3, 0, 7); ctx.arc(cx + 3, hy + 1, 1.3, 0, 7); ctx.fill();
}

function drawWeapon(ctx, u, cx, cy, cls, t) {
  ctx.lineCap = "round";
  const hx = cx + 13, hy = cy + 2;
  if (u.cls === "knight" || u.cls === "cavalry" || u.cls === "raider" || u.cls === "warden") {
    ctx.strokeStyle = "#dfe7ee"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 9, hy - 19); ctx.stroke();
    ctx.strokeStyle = "#8a6a3b"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - 3, hy - 3); ctx.lineTo(hx + 4, hy + 3); ctx.stroke();
    if (u.cls === "knight") { // shield
      ctx.fillStyle = "#3f6fb5";
      ctx.beginPath();
      ctx.moveTo(cx - 19, cy - 8); ctx.lineTo(cx - 8, cy - 8); ctx.lineTo(cx - 8, cy + 8);
      ctx.quadraticCurveTo(cx - 13.5, cy + 16, cx - 19, cy + 8);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#d9e6f5"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = "#ffd23c"; ctx.beginPath(); ctx.arc(cx - 13.5, cy, 3, 0, 7); ctx.fill();
    }
  } else if (u.cls === "spear") {
    ctx.strokeStyle = "#8a6a3b"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 14); ctx.lineTo(hx + 4, hy - 24); ctx.stroke();
    ctx.fillStyle = "#dfe7ee";
    ctx.beginPath(); ctx.moveTo(hx + 1, hy - 22); ctx.lineTo(hx + 4.5, hy - 32); ctx.lineTo(hx + 8, hy - 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4c8a5a";
    ctx.beginPath(); ctx.moveTo(hx + 4, hy - 20); ctx.lineTo(hx + 13, hy - 16); ctx.lineTo(hx + 4, hy - 12); ctx.closePath(); ctx.fill();
  } else if (u.cls === "archer") {
    ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx + 2, hy - 6, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "rgba(240,235,220,.9)"; ctx.lineWidth = 1.2;
    const top = [hx + 2 + 15 * Math.cos(-1.25), hy - 6 + 15 * Math.sin(-1.25)];
    const bot = [hx + 2 + 15 * Math.cos(1.25), hy - 6 + 15 * Math.sin(1.25)];
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
  } else if (u.cls === "mage" || u.cls === "hexer" || u.cls === "healer") {
    ctx.strokeStyle = "#6e4a2f"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 15); ctx.lineTo(hx + 3, hy - 20); ctx.stroke();
    const glow = u.cls === "healer" ? "#8fe388" : u.cls === "mage" ? "#ff9a3c" : "#7ad9c9";
    const pulse = 4.6 + Math.sin(t * 4 + u.id) * 1.1;
    const g = ctx.createRadialGradient(hx + 3, hy - 23, 0, hx + 3, hy - 23, pulse * 2.6);
    g.addColorStop(0, glow); g.addColorStop(1, "rgba(255,154,60,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(hx + 3, hy - 23, pulse * 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hx + 3, hy - 23, pulse * 0.62, 0, 7); ctx.fill();
  } else if (u.cls === "brute") {
    ctx.strokeStyle = "#6e4a2f"; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(hx - 2, hy + 12); ctx.lineTo(hx + 7, hy - 14); ctx.stroke();
    ctx.fillStyle = "#b9c4cf";
    ctx.beginPath();
    ctx.moveTo(hx + 4, hy - 20); ctx.quadraticCurveTo(hx + 20, hy - 16, hx + 17, hy - 2);
    ctx.quadraticCurveTo(hx + 10, hy - 6, hx + 5, hy - 5);
    ctx.closePath(); ctx.fill();
  }
}

function drawHpBar(ctx, u, cx, top) {
  const w = 42, x = cx - w / 2;
  ctx.fillStyle = "rgba(20,14,8,.78)"; rr(ctx, x - 1, top - 1, w + 2, 9, 3); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#7ec850" : frac > 0.25 ? "#e8b93c" : "#e04a3a";
  if (frac > 0) { rr(ctx, x, top, w * frac, 7, 2.5); ctx.fill(); }
  text(ctx, String(u.hp), cx, top + 7.5, 8.5, "#ffffff", "center", 800);
}

// ---------------------------------------------------------------- overlays
function drawRanges(ctx, world, t) {
  const u = world.active();
  if (!u || world.screen !== "battle") return;
  if (world.phase === "move" && u.side === "hero") {
    for (const [k] of world.moveTiles) {
      const [x, y] = k.split(",").map(Number);
      const [px, py] = tileXY(x, y);
      ctx.fillStyle = "rgba(64,140,255,.42)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(170,215,255,.85)"; ctx.lineWidth = 1.4;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
    // attack reach from the hovered destination, in red hatch wash
    const dest = world.hover && world.moveTiles.has(world.hover.x + "," + world.hover.y)
      ? world.hover : { x: u.x, y: u.y };
    const ghost = { ...u, x: dest.x, y: dest.y };
    for (const [x, y] of world.threatTiles(ghost, world.skillArmed)) {
      if (world.moveTiles.has(x + "," + y)) continue;
      const [px, py] = tileXY(x, y);
      ctx.fillStyle = "rgba(255,64,48,.20)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    // path preview to the hovered tile
    const entry = world.hover && world.moveTiles.get(world.hover.x + "," + world.hover.y);
    if (entry && entry.path.length > 1) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
      ctx.setLineDash([1, 9]);
      ctx.beginPath();
      entry.path.forEach(([x, y], i) => {
        const cx = BOARD_X + x * TILE + TILE / 2, cy = BOARD_Y + y * TILE + TILE / 2;
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (world.phase === "act") {
    for (const [x, y] of world.threatTiles(u, world.skillArmed)) {
      const [px, py] = tileXY(x, y);
      ctx.fillStyle = "rgba(255,64,48,.30)";
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = "rgba(255,150,130,.8)"; ctx.lineWidth = 1.3;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
    }
    for (const e of [...world.targets, ...world.healTargets]) {
      const [px, py] = tileXY(e.x, e.y);
      const pulse = 3 + Math.sin(t * 7) * 1.6;
      ctx.strokeStyle = e.side === "hero" ? "#8fe388" : "#ff5347";
      ctx.lineWidth = 3.2;
      rr(ctx, px + pulse, py + pulse, TILE - pulse * 2, TILE - pulse * 2, 8); ctx.stroke();
    }
  }
  // keyboard cursor
  const [cxp, cyp] = tileXY(world.cursor.x, world.cursor.y);
  ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 2.6;
  const L = 13;
  for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cxp + ox + dx * L, cyp + oy);
    ctx.lineTo(cxp + ox, cyp + oy);
    ctx.lineTo(cxp + ox, cyp + oy + dy * L);
    ctx.stroke();
  }
}

function drawEffects(ctx, world) {
  for (const p of world.projectiles) {
    const x = BOARD_X + (p.x0 + (p.x1 - p.x0) * p.t) * TILE + TILE / 2;
    const y = BOARD_Y + (p.y0 + (p.y1 - p.y0) * p.t) * TILE + TILE / 2 - Math.sin(p.t * Math.PI) * 42;
    if (p.kind === "arrow") {
      ctx.strokeStyle = "#f3e9d2"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      const ang = Math.atan2(p.y1 - p.y0, p.x1 - p.x0);
      ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 11, y - Math.sin(ang) * 11);
      ctx.lineTo(x + Math.cos(ang) * 5, y + Math.sin(ang) * 5); ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 17);
      g.addColorStop(0, "#ffe9b0"); g.addColorStop(0.45, "#ff9a3c"); g.addColorStop(1, "rgba(255,90,40,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
    }
  }
  for (const b of world.bursts) {
    const cx = BOARD_X + b.x * TILE + TILE / 2, cy = BOARD_Y + b.y * TILE + TILE / 2;
    for (let i = 0; i < 14; i++) {
      const ang = hash(i, Math.floor(b.seed * 10), 3) * Math.PI * 2;
      const dist = b.t * (26 + hash(i, 4, 5) * 30);
      ctx.globalAlpha = Math.max(0, 1 - b.t);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist - b.t * 14, 3.2 - b.t * 1.8, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const f of world.floaters) {
    const x = BOARD_X + f.x * TILE + TILE / 2;
    const y = BOARD_Y + f.y * TILE + 6 - f.t * 40;
    ctx.globalAlpha = Math.max(0, 1 - f.t * f.t);
    ctx.font = "800 21px Georgia, serif"; ctx.textAlign = "center";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(24,14,6,.9)";
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------- panels
function drawTopBar(ctx, world) {
  const ch = CHAPTERS[world.chapter];
  panel(ctx, 18, 12, 770, 62, "rgba(38,28,20,.94)");
  text(ctx, "BANNERFALL", 36, 44, 27, "#ffd98a", "left", 800);
  text(ctx, ch.title, 36, 66, 16.5, "#e8dcc0", "left", 600);
  text(ctx, "Round " + world.round, 348, 44, 21, "#ffffff", "left", 800);
  text(ctx, "Heroes " + world.heroes().length + "  ·  Foes " + world.foes().length, 348, 66, 16, "#cfe0b8", "left", 600);
  text(ctx, "Objective: " + ch.objective, 788, 44, 15.5, "#ffd98a", "right", 700);
  const u = world.active();
  const phaseText = world.screen !== "battle" ? "" :
    !u ? "" : u.side === "foe" ? "Enemy turn — " + u.name :
    world.phase === "move" ? u.name + ": choose a blue tile to move" :
    world.phase === "act" ? u.name + ": strike a red foe, or Wait" : u.name + " acts…";
  text(ctx, phaseText, 788, 66, 15, "#ffffff", "right", 700);
}

function drawTurnRail(ctx, world) {
  panel(ctx, PANEL_X, 12, PANEL_W, 118);
  text(ctx, "TURN ORDER", PANEL_X + 18, 40, 17, "#ffd98a", "left", 800);
  text(ctx, "fastest acts first", PANEL_X + PANEL_W - 18, 40, 14.5, "#cbb896", "right", 600);
  const order = [];
  if (world.activeId) order.push(world.activeId);
  order.push(...world.queue);
  const shown = order.slice(0, 8);
  shown.forEach((id, i) => {
    const u = world.byId(id);
    if (!u) return;
    const x = PANEL_X + 16 + i * 53, y = 52;
    const cls = CLASSES[u.cls];
    rr(ctx, x, y, 47, 62, 9);
    ctx.fillStyle = i === 0 ? "rgba(255,210,60,.30)" : "rgba(255,255,255,.07)"; ctx.fill();
    ctx.strokeStyle = i === 0 ? "#ffd23c" : u.side === "hero" ? "rgba(255,217,138,.6)" : "rgba(255,122,92,.65)";
    ctx.lineWidth = i === 0 ? 2.6 : 1.4; ctx.stroke();
    // mini figure
    ctx.fillStyle = cls.color;
    ctx.beginPath(); ctx.arc(x + 23.5, y + 19, 10, 0, 7); ctx.fill();
    ctx.fillStyle = "#f0c8a0"; ctx.beginPath(); ctx.arc(x + 23.5, y + 15, 6.4, 0, 7); ctx.fill();
    ctx.fillStyle = cls.color; ctx.beginPath(); ctx.arc(x + 23.5, y + 13, 7, Math.PI, 0); ctx.fill();
    text(ctx, u.name.split(" ").pop().slice(0, 7), x + 23.5, y + 43, 11.5, "#ffffff", "center", 700);
    text(ctx, "SPD " + u.spd, x + 23.5, y + 57, 10.5, "#cfe0b8", "center", 700);
    if (i < shown.length - 1) text(ctx, "›", x + 50, y + 36, 17, "#e8c584", "center", 800);
  });
  if (order.length > 8) text(ctx, "+" + (order.length - 8) + " more", PANEL_X + PANEL_W - 16, 126, 13, "#cbb896", "right", 600);
}

function statChip(ctx, x, y, label, value, color) {
  rr(ctx, x, y, 64, 40, 8);
  ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fill();
  text(ctx, label, x + 32, y + 16, 11, "#c9b896", "center", 800);
  text(ctx, String(value), x + 32, y + 34, 17, color || "#ffffff", "center", 800);
}

function drawUnitCard(ctx, world) {
  panel(ctx, PANEL_X, 142, PANEL_W, 196);
  const hoverUnit = world.hover ? world.unitAt(world.hover.x, world.hover.y) : null;
  const u = hoverUnit || world.active();
  if (!u) { text(ctx, "Hover a unit to inspect it.", PANEL_X + 20, 180, 17, "#e8dcc0"); return; }
  const cls = CLASSES[u.cls];
  ctx.fillStyle = cls.color; rr(ctx, PANEL_X + 16, 158, 58, 58, 12); ctx.fill();
  ctx.fillStyle = "#f0c8a0"; ctx.beginPath(); ctx.arc(PANEL_X + 45, 180, 15, 0, 7); ctx.fill();
  ctx.fillStyle = cls.color; ctx.beginPath(); ctx.arc(PANEL_X + 45, 175, 16.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = cls.trim; ctx.fillRect(PANEL_X + 28, 198, 34, 6);
  text(ctx, u.name, PANEL_X + 88, 182, 25, "#ffffff", "left", 800);
  text(ctx, cls.label + (u.side === "hero" ? "  ·  Banner company" : "  ·  Enemy force"),
    PANEL_X + 88, 206, 16, u.side === "hero" ? "#ffd98a" : "#ff9a7a", "left", 700);
  // HP bar
  const bx = PANEL_X + 16, bw = PANEL_W - 32;
  ctx.fillStyle = "rgba(0,0,0,.55)"; rr(ctx, bx, 226, bw, 17, 6); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#7ec850" : frac > 0.25 ? "#e8b93c" : "#e04a3a";
  if (frac > 0) { rr(ctx, bx, 226, bw * frac, 17, 6); ctx.fill(); }
  text(ctx, "HP " + u.hp + " / " + u.maxHp, bx + bw / 2, 239.5, 14.5, "#ffffff", "center", 800);
  const chips = [
    ["MOVE", u.move], ["RANGE", u.minR + "–" + u.maxR], ["ATK", u.atk],
    ["DEF", u.def + (u.guard ? "+" + u.guard : "")], ["SPD", u.spd], ["HIT", u.hit + "%"],
  ];
  chips.forEach(([label, value], i) => {
    statChip(ctx, PANEL_X + 16 + i * 70, 252, label, value);
  });
  text(ctx, "Skill — " + cls.skill + ": " + cls.skillText, PANEL_X + 16, 314, 16.5, "#ffd98a", "left", 700);
  const terr = world.terrainAt(u.x, u.y);
  text(ctx, "Standing on " + terr.name +
    (terr.def ? "  (+" + terr.def + " DEF" + (terr.avoid ? ", " + terr.avoid + "% avoid" : "") + ")" : "") +
    (terr.heal ? "  (heals " + terr.heal + "/round)" : ""),
    PANEL_X + 16, 333, 15, "#cfe0b8", "left", 600);
}

function drawForecast(ctx, world) {
  panel(ctx, PANEL_X, 350, PANEL_W, 150);
  const f = world.forecastInfo;
  if (f) {
    text(ctx, "COMBAT FORECAST", PANEL_X + 18, 380, 16, "#ffd98a", "left", 800);
    text(ctx, f.att.name + "  →  " + f.def.name, PANEL_X + 18, 408, 21, "#ffffff", "left", 800);
    text(ctx, "Damage " + f.f.dmg + (f.f.kills ? "  — LETHAL" : ""), PANEL_X + 18, 438, 19,
      f.f.kills ? "#ffd23c" : "#ffffff", "left", 800);
    text(ctx, "Hit " + f.f.hit + "%   Crit " + f.f.crit + "%", PANEL_X + 250, 438, 18, "#cfe0b8", "left", 700);
    if (f.f.counter)
      text(ctx, "Counter: " + f.f.counter.dmg + " dmg at " + f.f.counter.hit + "%",
        PANEL_X + 18, 466, 17.5, "#ff9a7a", "left", 700);
    else
      text(ctx, "No counter — out of their reach.", PANEL_X + 18, 466, 17.5, "#8fe388", "left", 700);
    text(ctx, f.def.name + " on " + f.f.terrName + (f.f.terrDef ? " (+" + f.f.terrDef + " DEF)" : "") +
      "   ·   click to strike", PANEL_X + 18, 490, 15, "#e8dcc0", "left", 600);
    return;
  }
  text(ctx, "HOW A TURN FLOWS", PANEL_X + 18, 380, 16, "#ffd98a", "left", 800);
  const lines = [
    ["1", "Blue tiles — where the active hero can move"],
    ["2", "Red wash — tiles in weapon range from there"],
    ["3", "Click a red-ringed foe to see the forecast"],
    ["4", "Skill [S] arms the class trick before striking"],
  ];
  lines.forEach(([n, s], i) => {
    const y = 410 + i * 24;
    ctx.fillStyle = i < 2 ? (i === 0 ? "#408cff" : "#ff5347") : "#e8c584";
    ctx.beginPath(); ctx.arc(PANEL_X + 30, y - 6, 10, 0, 7); ctx.fill();
    text(ctx, n, PANEL_X + 30, y - 0.5, 14, "#241a10", "center", 800);
    text(ctx, s, PANEL_X + 50, y, 16.5, "#f3e9d2", "left", 600);
  });
}

function drawLog(ctx, world) {
  panel(ctx, PANEL_X, 512, PANEL_W, 88);
  text(ctx, "BATTLE LOG", PANEL_X + 18, 534, 14.5, "#ffd98a", "left", 800);
  world.log.slice(0, 3).forEach((line, i) => {
    text(ctx, line, PANEL_X + 18, 556 + i * 18, 15.5, i === 0 ? "#ffffff" : "#c9b896", "left", i === 0 ? 700 : 600);
  });
}

function drawButtons(ctx, world, muted) {
  for (const b of BUTTONS) {
    const u = world.active();
    const skillOn = b.id === "skill" && world.skillArmed;
    const enabled = world.screen === "battle" && u && u.side === "hero" &&
      (world.phase === "move" || world.phase === "act");
    rr(ctx, b.x, b.y, b.w, b.h, 11);
    ctx.fillStyle = skillOn ? "#b57a1e" : enabled ? "rgba(84,60,36,.95)" : "rgba(52,42,32,.8)";
    ctx.fill();
    ctx.strokeStyle = skillOn ? "#ffd23c" : "rgba(232,197,132,.6)"; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, b.id === "skill" && u ? CLASSES[u.cls].skill + " [S]" : b.label,
      b.x + b.w / 2, b.y + 28, 16.5, enabled || skillOn ? "#ffffff" : "#9a8a72", "center", 800);
  }
  if (muted) text(ctx, "Muted [M]", PANEL_X + PANEL_W - 4, 509, 12.5, "#c9b896", "right", 600);
}

function drawBottomBar(ctx, world) {
  panel(ctx, 18, 640, 770, 62, "rgba(38,28,20,.94)");
  const items = [
    ["#408cff", "MOVE range"], ["#ff5347", "ATTACK range"],
    ["#2f5d33", "Pinewood +2 DEF"], ["#7d7060", "Crag +3 DEF"],
    ["#3d6e8a", "River blocks"], ["#e6d3ae", "Village heals"],
  ];
  items.forEach(([color, label], i) => {
    const x = 34 + i * 124;
    ctx.fillStyle = color; rr(ctx, x, 656, 20, 20, 5); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, label, x + 25, 671, 13.5, "#f3e9d2", "left", 700);
  });
  text(ctx, "Click / arrows + Enter to move & strike · Esc undo · Space wait · H help",
    36, 694, 15, "#c9b896", "left", 600);
}

function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b || b.t > 2.6) return;
  const alpha = b.t < 0.3 ? b.t / 0.3 : b.t > 2.1 ? Math.max(0, (2.6 - b.t) / 0.5) : 1;
  ctx.save(); ctx.globalAlpha = alpha;
  const w = 640, x = BOARD_X + (COLS * TILE - w) / 2, y = 300;
  panel(ctx, x, y, w, b.sub ? 104 : 76, "rgba(30,20,12,.93)");
  text(ctx, b.text, x + w / 2, y + 48, 34, "#ffd98a", "center", 800);
  if (b.sub) text(ctx, b.sub, x + w / 2, y + 80, 17.5, "#f3e9d2", "center", 600);
  ctx.restore();
}

// ------------------------------------------------------------------ screens
function drawBackdrop(ctx, world, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, "#2a1e14"); grad.addColorStop(0.55, "#1d150e"); grad.addColorStop(1, "#120d08");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // drifting embers
  for (let i = 0; i < 42; i++) {
    const ex = hash(i, 1, 9) * VIEW_W + Math.sin(t * 0.4 + i) * 16;
    const ey = VIEW_H - ((hash(i, 2, 9) * VIEW_H + t * (9 + hash(i, 3, 9) * 14)) % VIEW_H);
    ctx.globalAlpha = 0.25 + hash(i, 4, 9) * 0.5;
    ctx.fillStyle = i % 3 ? "#ff9a3c" : "#ffd23c";
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + hash(i, 5, 9) * 1.8, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, world, t) {
  drawTerrain(ctx, world, t);
  for (const u of [...world.units].sort((a, b) => a.y - b.y)) drawUnit(ctx, u, t, false, false, false);
  ctx.fillStyle = "rgba(16,10,6,.55)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 300, 92, 680, 500, "rgba(32,22,14,.96)");
  text(ctx, "BANNERFALL", 640, 196, 74, "#ffd98a", "center", 800);
  text(ctx, "—  T H E   A S H E N   F O R D  —", 640, 234, 21, "#e8c584", "center", 700);
  text(ctx, "A turn-based tactics campaign in three chapters.", 640, 282, 21, "#f3e9d2", "center", 600);
  const lines = [
    "Six heroes. One banner. Every unit acts in speed order —",
    "move on the blue tiles, strike inside the red range,",
    "and rout the enemy force before the map ends you.",
    "",
    "Knight · Spearman · Archer · Embermage · Healer · Cavalry",
    "Woods, crags, rivers and villages all bend the battle.",
  ];
  lines.forEach((s, i) => text(ctx, s, 640, 326 + i * 30, 18.5, "#e8dcc0", "center", 600));
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  rr(ctx, 490, 496, 300, 56, 13);
  ctx.fillStyle = "#b57a1e"; ctx.fill();
  ctx.strokeStyle = "#ffd23c"; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, "BEGIN THE CAMPAIGN", 640, 532, 21, "#ffffff", "center", 800);
  ctx.restore();
  text(ctx, "Mouse + keyboard · H for help · M to mute", 640, 580, 15.5, "#c9b896", "center", 600);
}

function drawEnd(ctx, world, t) {
  drawTerrain(ctx, world, t);
  for (const u of [...world.units].sort((a, b) => a.y - b.y)) drawUnit(ctx, u, t, false, false, false);
  ctx.fillStyle = "rgba(16,10,6,.6)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 330, 130, 620, 440, "rgba(32,22,14,.97)");
  const victory = world.screen === "victory";
  const chapterEnd = world.screen === "chapterEnd";
  const title = victory ? "THE BANNER STANDS" : chapterEnd ? "CHAPTER WON" : "THE BANNER FALLS";
  text(ctx, title, 640, 216, 46, victory || chapterEnd ? "#ffd98a" : "#ff9a7a", "center", 800);
  const sub = victory ? "Warden Cale is broken and the ford is free. The company rides home."
    : chapterEnd ? CHAPTERS[world.chapter].title + " is yours. The heroes mend half their wounds."
    : "The company is scattered. Raise the banner and try the ford again.";
  wrapText(ctx, sub, 640, 258, 520, 21, "#f3e9d2");
  const mvp = [...world.units].filter((u) => u.side === "hero")
    .sort((a, b) => b.dealt - a.dealt)[0];
  const rows = [
    ["Rounds fought", world.stats.rounds + world.round],
    ["Foes felled", world.stats.kills],
    ["Damage dealt", world.stats.dealt],
    ["Damage taken", world.stats.taken],
    ["Banner's champion", mvp ? mvp.name + " (" + mvp.dealt + " dmg, " + mvp.kills + " kills)" : "—"],
  ];
  rows.forEach(([label, value], i) => {
    const y = 330 + i * 34;
    text(ctx, label, 430, y, 18.5, "#c9b896", "left", 600);
    text(ctx, String(value), 850, y, 18.5, "#ffffff", "right", 800);
  });
  rr(ctx, 480, 492, 320, 54, 13);
  ctx.fillStyle = "#b57a1e"; ctx.fill();
  ctx.strokeStyle = "#ffd23c"; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, chapterEnd ? "RIDE TO " + CHAPTERS[world.chapter + 1].title.split("—")[0].trim().toUpperCase()
    : "PLAY AGAIN", 640, 527, 20, "#ffffff", "center", 800);
}

function wrapText(ctx, s, cx, y, maxW, size, color) {
  ctx.font = "600 " + size + "px Georgia, serif";
  const words = s.split(" ");
  let line = "", ly = y;
  for (const word of words) {
    if (ctx.measureText(line + " " + word).width > maxW && line) {
      text(ctx, line, cx, ly, size, color, "center", 600);
      ly += size + 8; line = word;
    } else line = line ? line + " " + word : word;
  }
  if (line) text(ctx, line, cx, ly, size, color, "center", 600);
}

function drawHelp(ctx) {
  ctx.fillStyle = "rgba(12,8,5,.72)"; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 110, 700, 470, "rgba(32,22,14,.98)");
  text(ctx, "HOW TO PLAY BANNERFALL", 640, 172, 32, "#ffd98a", "center", 800);
  HELP_LINES.forEach(([label, line], i) => {
    const y = 222 + i * 38;
    text(ctx, label, 350, y, 18, "#ffd98a", "left", 800);
    text(ctx, line, 500, y, 18, "#f3e9d2", "left", 600);
  });
  text(ctx, "Press H or Esc to return to the battle", 640, 548, 16.5, "#c9b896", "center", 600);
}

// -------------------------------------------------------------------- entry
export function draw(ctx, world, muted) {
  const t = world.time;
  drawBackdrop(ctx, world, t);
  if (world.screen === "title") { drawTitle(ctx, world, t); if (world.help) drawHelp(ctx); return; }
  if (world.screen !== "battle") { drawEnd(ctx, world, t); if (world.help) drawHelp(ctx); return; }

  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawTerrain(ctx, world, t);
  drawRanges(ctx, world, t);
  const targetIds = new Set(world.targets.map((u) => u.id));
  const healIds = new Set(world.healTargets.map((u) => u.id));
  for (const u of [...world.units].sort((a, b) => a.py - b.py))
    drawUnit(ctx, u, t, u.id === world.activeId, targetIds.has(u.id), healIds.has(u.id));
  drawEffects(ctx, world);
  ctx.restore();

  drawTopBar(ctx, world);
  drawTurnRail(ctx, world);
  drawUnitCard(ctx, world);
  drawForecast(ctx, world);
  drawLog(ctx, world);
  drawButtons(ctx, world, muted);
  drawBottomBar(ctx, world);
  drawBanner(ctx, world);
  if (world.help) drawHelp(ctx);
}
