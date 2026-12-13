# Moonline Night Fishing · 霓虹夜钓

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/tensuns888/makefun-moonlit-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/tensuns888/makefun-moonlit-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A calm-but-tense original fishing game under a full moon: cast a glowing neon
line into the moonpath, watch fish shadows gather, strike on the bite, then
feather the tension to land something legendary.

![Moonline Night Fishing](screenshots/3-leap.jpg)

## How to play

Open `game/index.html` in any modern browser — it runs fully offline
(`file://` works, no network, no external assets).

| Action | Input |
| --- | --- |
| Charge & cast | **Hold** mouse / `Space`, release to cast (dotted arc previews the landing spot) |
| Hook | Click / `Space` the moment the **!** pops |
| Reel | **Hold** mouse / `Space`; keep the tension needle inside the moving green sweet zone |
| Catch log | `L` or the Log button |
| Night shop | `B` or the Shop button |
| Pause / restart / mute / help | `P` / `R` / `M` / `H` |

- Too much tension for too long **snaps the line**; too much slack lets the
  fish **shake the hook**. Fish fight back with sudden pulls.
- 18 species across common / rare / epic / legendary (English + Chinese names),
  each with its own colors, markings (bands, speckles, scales, whiskers),
  size, weight, value and fight strength — from crucian carp and grass carp
  to rainbow trout, silver arowana and the phantom paddlefish.
- Landed fish go into your basket and catch log. **Sell All** in the shop
  turns them into coins; spend coins on better **bait** (faster bites, rarer
  fish) and **rods** (wider sweet zone, faster, more forgiving reeling).
- Tonight's goal: land **10 fish** — then keep going for the Moon Koi 月影锦鲤
  and the Aurora Eel 极光鳗.
- All sound is synthesized live with WebAudio (cast whoosh, splashes, bite
  alert, reel clicks, catch jingle). `M` mutes.

## Screenshots

Staged scenes are rendered by the real game code via URL parameters —
append to `game/index.html`:

- `?shot=cast` — line arcing out, bobber mid-flight, ripples waiting
- `?shot=hook` — taut neon line, hooked sturgeon, tension bar mid-fight
- `?shot=leap` — legendary Moon Koi airborne with splash and catch card
- `?shot=log` — catch log + night shop panels with a full basket

## Tech

Vanilla HTML/CSS/JS, one `<canvas>` (1280×800, scales to fit), zero
dependencies, zero external resources. `window.__game` exposes state and
actions (`cast`, `forceBite`, `hook`, `setReel`, `step`, `snapshot`, …)
for automated playthrough testing.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 tensuns888.
