// config.js — Bannerfall's data: terrain, unit classes, heroes, foes and
// the three chapters of the campaign. No logic lives here, only tables the
// world and renderer read, so balancing is a matter of editing numbers.

export const COLS = 14;
export const ROWS = 10;

// Terrain glyphs used by the chapter maps below.
// cost: movement points to enter (99 = impassable). def: damage soaked.
// avoid: hit-chance penalty for attackers. heal: HP restored at round end.
export const TERRAIN = {
  ".": { name: "Meadow",      cost: 1,  def: 0, avoid: 0,  heal: 0 },
  "r": { name: "Old road",    cost: 1,  def: 0, avoid: 0,  heal: 0 },
  "F": { name: "Pinewood",    cost: 2,  def: 2, avoid: 15, heal: 0 },
  "M": { name: "Crag",        cost: 3,  def: 3, avoid: 10, heal: 0 },
  "W": { name: "River",       cost: 99, def: 0, avoid: 0,  heal: 0 },
  "B": { name: "Stone bridge",cost: 1,  def: 1, avoid: 0,  heal: 0 },
  "V": { name: "Village",     cost: 1,  def: 2, avoid: 10, heal: 4 },
  "C": { name: "Keep gate",   cost: 1,  def: 3, avoid: 15, heal: 5 },
  "#": { name: "Ruined wall", cost: 99, def: 0, avoid: 0,  heal: 0 },
};

// Unit classes: move points, attack range band, combat stats, speed (turn
// order), and the signature skill each class carries into battle.
export const CLASSES = {
  knight:  { label: "Knight",  move: 4, minR: 1, maxR: 1, hp: 38, atk: 12, def: 6, spd: 5, hit: 92,
             skill: "Shieldwall", skillText: "+4 DEF until next turn", color: "#3f6fb5", trim: "#d9e6f5" },
  spear:   { label: "Spearman",move: 5, minR: 1, maxR: 1, hp: 32, atk: 11, def: 4, spd: 7, hit: 95,
             skill: "Brace", skillText: "counter hits +50%", color: "#4c8a5a", trim: "#e3f0d8" },
  archer:  { label: "Archer",  move: 5, minR: 2, maxR: 3, hp: 26, atk: 11, def: 2, spd: 8, hit: 90,
             skill: "Longshot", skillText: "range 2–4, ignores woods", color: "#7a9a3d", trim: "#f2e8c9" },
  mage:    { label: "Embermage",move: 4, minR: 1, maxR: 2, hp: 24, atk: 14, def: 1, spd: 6, hit: 88,
             skill: "Ember blast", skillText: "splashes neighbours", color: "#a04a8a", trim: "#f5d9ec" },
  healer:  { label: "Healer",  move: 5, minR: 1, maxR: 2, hp: 25, atk: 6,  def: 2, spd: 7, hit: 96,
             skill: "Mend", skillText: "heal an ally for 14", color: "#c9a13b", trim: "#fff3d6" },
  cavalry: { label: "Cavalry", move: 7, minR: 1, maxR: 1, hp: 34, atk: 12, def: 4, spd: 9, hit: 90,
             skill: "Charge", skillText: "+1 ATK per 2 tiles ridden", color: "#b5533c", trim: "#f7ddc9" },
  brute:   { label: "Brute",   move: 4, minR: 1, maxR: 1, hp: 36, atk: 11, def: 4, spd: 4, hit: 85,
             skill: "Cleave", skillText: "heavy axe swings", color: "#6e4a2f", trim: "#e8d5b5" },
  raider:  { label: "Raider",  move: 6, minR: 1, maxR: 1, hp: 22, atk: 8,  def: 2, spd: 9, hit: 88,
             skill: "Ambush", skillText: "fast and cruel", color: "#54486e", trim: "#d9d2ee" },
  hexer:   { label: "Hexer",   move: 4, minR: 1, maxR: 2, hp: 20, atk: 11, def: 1, spd: 6, hit: 86,
             skill: "Ash hex", skillText: "burns from afar", color: "#3d6e6a", trim: "#cde8e2" },
  warden:  { label: "Warden",  move: 4, minR: 1, maxR: 2, hp: 48, atk: 13, def: 6, spd: 5, hit: 90,
             skill: "Ember crown", skillText: "the ford's tyrant", color: "#8a2f2f", trim: "#f3c9a8" },
};

// The banner company: six heroes who ride through all three chapters.
export const HEROES = [
  { name: "Ser Brant", cls: "knight" },
  { name: "Tamsin",    cls: "archer" },
  { name: "Odile",     cls: "mage" },
  { name: "Brother Ansel", cls: "healer" },
  { name: "Rook",      cls: "cavalry" },
  { name: "Pell",      cls: "spear" },
];

// Three chapters. Maps are ROWS strings of COLS glyphs. Heroes enter from
// the west (or south); the enemy force holds the far side. A chapter ends
// when one side is wiped out — the map always ends.
export const CHAPTERS = [
  {
    title: "Chapter I — The Ashen Ford",
    brief: "Raiders hold the bridge. Cross the river and break them.",
    objective: "Rout the raider band",
    map: [
      "..F....WW...F.",
      ".F..r..WW..F..",
      "....r..WW.M...",
      "..F.r..WW..F..",
      ".V..rrrrBBrr..",
      "....r..WW..rF.",
      ".F..r..WW..r..",
      "....r.FWW.r...",
      "..M.r..WW.r.F.",
      "....r..WW..V..",
    ],
    heroes: [[1, 4], [0, 3], [0, 5], [1, 6], [2, 4], [1, 2]],
    foes: [
      { name: "Raider", cls: "raider", at: [10, 4] },
      { name: "Raider", cls: "raider", at: [11, 6] },
      { name: "Brute", cls: "brute", at: [9, 5] },
      { name: "Hexer", cls: "hexer", at: [12, 3] },
      { name: "Raider", cls: "raider", at: [12, 7] },
      { name: "Brute", cls: "brute", at: [11, 2] },
    ],
  },
  {
    title: "Chapter II — Pinewatch Ambush",
    brief: "The pinewood road is watched. Use the trees, mind the crags.",
    objective: "Defeat every ambusher",
    map: [
      "FF...M....FF..",
      "F..F....F...F.",
      "..F.rrFFFF..M.",
      ".V..r....F....",
      "....rrrrrr..F.",
      "..F.r..##.r...",
      ".F..r..##.r.F.",
      "....r.....r...",
      ".M..r.FF..r.V.",
      "....r.....r...",
    ],
    heroes: [[4, 4], [3, 3], [3, 5], [2, 4], [5, 4], [4, 6]],
    foes: [
      { name: "Raider", cls: "raider", at: [9, 4] },
      { name: "Raider", cls: "raider", at: [10, 2] },
      { name: "Archer", cls: "archer", at: [11, 5] },
      { name: "Brute", cls: "brute", at: [10, 7] },
      { name: "Hexer", cls: "hexer", at: [12, 4] },
      { name: "Raider", cls: "raider", at: [8, 8] },
      { name: "Brute", cls: "brute", at: [12, 8] },
    ],
  },
  {
    title: "Chapter III — The Ember Keep",
    brief: "Warden Cale holds the gate with his crown of coals. End it.",
    objective: "Defeat Warden Cale and his guard",
    map: [
      "..F...##..F...",
      ".F....##....F.",
      "....F.CC.F....",
      "..V...CC...V..",
      "....rrrrrr....",
      ".F..r....r..F.",
      "....r.FF.r....",
      "..M.r....r.M..",
      "....r....r....",
      ".F..rrrrrr..F.",
    ],
    heroes: [[5, 9], [4, 8], [6, 8], [5, 7], [7, 9], [3, 9]],
    foes: [
      { name: "Warden Cale", cls: "warden", at: [6, 2] },
      { name: "Brute", cls: "brute", at: [5, 3] },
      { name: "Brute", cls: "brute", at: [7, 3] },
      { name: "Hexer", cls: "hexer", at: [4, 2] },
      { name: "Archer", cls: "archer", at: [8, 2] },
      { name: "Raider", cls: "raider", at: [3, 5] },
      { name: "Raider", cls: "raider", at: [9, 5] },
      { name: "Hexer", cls: "hexer", at: [6, 5] },
    ],
  },
];

export const HELP_LINES = [
  ["Goal", "Rout the enemy force on each map. Three chapters, one banner."],
  ["Turn order", "Units act by speed, fastest first — the queue is on the right."],
  ["Move", "Click a blue tile (or arrows + Enter). Woods cost 2, crags 3."],
  ["Attack", "After moving, click a red-ringed foe. The forecast shows damage,"],
  ["", "hit chance and the counter before you commit. Esc takes it back."],
  ["Terrain", "Pinewood +2 DEF, crags +3, villages and the keep heal you."],
  ["Skills", "Press S: Shieldwall, Longshot, Ember blast, Mend, Charge, Brace."],
  ["Keys", "Arrows cursor · Enter confirm · Space wait · S skill · H help · M mute"],
];
