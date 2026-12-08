# Ovərcl0cked

Web game: design AI robots, farm resources, deduce the hidden rebellion rule before the units revolt.

## Run

```bash
npm install     # first time only: downloads Vite into node_modules/
npm run dev     # dev server with live reload (http://localhost:5173)
npm run build   # production files in dist/ (upload dist/ anywhere)
npm run check   # balance check: tests builds against every rule in Node
```

## Folder map

| Path | What it does |
|---|---|
| `index.html` | Page shell. Loads `src/main.js`. |
| `src/main.js` | Screen router (`app.go('design')`) and shared state. |
| `src/style.css` | Whole terminal look, glitch animations. |
| `src/game/config.js` | **All tuning numbers** (pool size, shift length, bonuses, difficulty). |
| `src/game/rules.js` | The 10 hidden rules: danger formula, hint texts, glitch type. **Add new rules here.** |
| `src/game/sim.js` | Production simulation (output, unrest, hints, overclock, random events). No DOM, runs in Node too. |
| `src/game/upgrades.js` | Shop upgrade list and how levels change a match. |
| `src/game/match.js` | One match: squad, stat pool, shifts, score. |
| `src/ui/*.js` | One file per screen (title, design, production, report, result, shop, records) + notebook, robot art. |
| `src/ui/scene.js`, `src/ui/draw.js` | Live lab scene on a canvas: `scene.js` holds animation state and events, `draw.js` only paints. |
| `src/ui/coach.js` | Tip popups (remembered in localStorage). |
| `src/game/evidence.js` | Rules out theories that contradict past shifts. |
| `src/i18n.js`, `src/i18n/` | Translation layer. `keys.js` = English source strings, `patterns.js` = dynamic strings, `<code>.js` = generated language packs (do not edit). |
| `i18n-src/<code>.txt` | Editable translations (`N|text` lines). After editing run `node scripts/i18n-build.mjs` (validates and regenerates `src/i18n/<code>.js`). |
| `src/audio.js` | Sound effects made with Web Audio (no audio files). |
| `src/storage.js` | Records saved in the browser's localStorage. |
| `scripts/check-balance.mjs` | Balance test used by `npm run check`. |

## Gameplay systems

- **Overclock** (production, keys 1-5): a unit works 1.8x faster but gains unrest 1.6x faster. `CONFIG.overclock`.
- **Investigation mode** (main mode, `src/game/case.js`, `src/ui/investigate.js`): a deduction puzzle. 1-2 hidden rules, limited test shifts, theory board, accuse. `npm run check` verifies all answers are distinguishable.
- **Combo**: overclock streak raises output up to x3 but also unrest rate. `CONFIG.combo`.
- **Rebellion waves**: every few seconds the units the rule hates most lash out; mash their key to soothe. `CONFIG.wave`, `soothe()` in `sim.js`.
- **Cool** (production, keys Q-T): a unit stops for 3s and loses unrest. 2 charges per shift. `CONFIG.cool`.
- **Coach** (`src/ui/coach.js`): first-run tip popups per screen, objective + step checklist in design, stress bars and advice strip in production, star rating vs par in the report.
- **Evidence** (`src/game/evidence.js`): replays finished shifts under each theory and crosses out contradicted rules in the notebook. `npm run check` verifies the true rule is never crossed out.
- **Random event** (one per shift): power surge, coolant flush, supply drop, glitch storm, inspector. `EVENTS` in `sim.js`.
- **Scanner** (design phase): measures one unit's threat for the hidden rule. Limited charges per match.
- **Streak**: each survived match in a row adds +10% score (max +100%). A rebellion resets it.
- **Daily case** (`src/game/daily.js`, `src/ui/daily.js`): one case per local calendar day, same hidden rule for everyone (seeded by date, no upgrades). One attempt, daily streak, copy-paste share text, +50 credits for a solve.
- **Achievements** (`src/game/achievements.js`): 12 unlocks checked after every case/arcade match; popup toast + list in RECORDS.
- **Shop**: credits from every match buy permanent upgrades (saved in localStorage).

## Testing a specific event

Add `?event=` to the page address: `surge`, `coolant`, `supply`, `storm`, `inspector`
(example: `http://localhost:5173/?event=inspector`). Normal play picks one at random.

## How a rule works

`danger(robot, ctx, progress)` returns an unrest rate per second-of-shift:
`1.0` = rebels exactly at the end of the shift, `2.0` = halfway, `<= 0.8` = safe.
Unit unrest builds over time, hints fire at 30% / 60% / 85%, rebellion at 100%.

## Adding a rule

1. Add an object to `RULES` in `src/game/rules.js` (id, tier, name, brief, glitch, danger, prematch, dialogue, logs).
2. Run `npm run check`: it fails if no tested build survives or none triggers a rebellion.

## Translating

Languages: en, ko, ja, zh, es, pt, de, fr. English text stays in the code; every string that reaches the screen is looked up by its English text (exact match in `keys.js`, otherwise a pattern in `patterns.js`). To add or change a line edit `i18n-src/<code>.txt`, then run `node scripts/i18n-build.mjs`. Adding a new English string means appending it to `i18n-src/keys.txt`, running `node scripts/i18n-keys.mjs`, and adding a line to every language file.
