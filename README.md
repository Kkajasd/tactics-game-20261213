[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![make.fun rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Kkajasd/tactics-game-20261213/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![make.fun reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Kkajasd/tactics-game-20261213/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

# Bannerfall — The Ashen Ford

A complete, original turn-based tactics game built for the
[make.fun bounty "Make the best turn-based tactics game"](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
($100, 50 paid places, free entry).

Six heroes — Ser Brant the knight, Tamsin the archer, Odile the embermage,
Brother Ansel the healer, Rook the cavalryman and Pell the spearman — ride
under one banner through **three chapters**: the raider-held bridge at the
Ashen Ford, an ambush on the Pinewatch road, and Warden Cale's Ember Keep.
Every unit on the field acts in **speed order**, shown in the turn-order
rail; the active hero's **blue movement range** and **red attack range**
are painted on the grid, and hovering a foe shows a **combat forecast**
(damage, hit chance, crit, counter) before you commit.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with
`node serve.ts` and open http://localhost:8080). No build step, no network
requests — every asset is a file under `game/`, all art is drawn in code,
and the sound (steel, bowstrings, ember crackle, turn chimes) is
synthesized with WebAudio.

- **Click a blue tile** — move the active hero (woods cost 2, crags 3,
  rivers and ruined walls block; cavalry cannot climb crags)
- **Click a red-ringed foe** — strike; the forecast panel shows the trade
- **S / Skill button** — arm the class trick: Shieldwall (+4 DEF),
  Longshot (archer range 2–4, ignores woods), Ember blast (mage splash),
  Mend (healer restores 14), Charge (cavalry +ATK per tiles ridden),
  Brace (spearman counters at +50%)
- **Space / Wait** — hold position · **Esc** — undo the move
- **Arrow keys + Enter** — full keyboard play · **H** — help · **M** — mute

Terrain matters: pinewood gives +2 DEF and 15% avoid, crags +3 DEF,
villages and the keep gate heal whoever stands on them each round. The
enemy mind scores every reachable tile and target — it focuses healers and
mages, takes lethal blows, and uses cover. Rout the enemy force to end
each map; heroes mend half their wounds between chapters, and the victory
screen names the banner's champion.

## What's inside

- `game/` — the static game (canvas, no libraries): `src/config.js`
  (terrain, classes, heroes, the three chapter maps), `src/world.js`
  (Dijkstra movement, forecasts, skills, turn queue, enemy AI),
  `src/render.js` (the painted board, figures, ranges, panels, screens),
  `src/audio.js` (synthesized battle sound), `src/main.js` (input,
  animation sequencing, screenshot scenes)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game (cover: Rook about to ride
  the Ashen Ford bridge, movement and attack ranges painted, turn order
  and combat forecast on show)
- `shots.mjs` / `shots.json` — how the screenshots were captured
- `serve.ts` — local static server for `game/`

MIT licensed. All names, art, maps and sounds are original to this entry.
