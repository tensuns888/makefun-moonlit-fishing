# Build transcript — Moonlit Fishing

Date: 2026-12-13 (Asia/Shanghai)
Bounty: best-fishing-game-20261213-1200 (Make the best fishing game)

## Request
Build a fishing game, create a public repo, upload the work, and submit it to the bounty, stopping at the Phantom wallet signature step for the owner to sign.

## Design decisions
- Theme: moonlit lake, dock fisher, canvas-drawn scene (moon, stars, hills, waves, swimming fish, ripples). No external assets, so the game is fully self-contained.
- Core loop in three beats: (1) hold to charge and release to cast with projectile physics; (2) wait for the bobber bite signal and press inside a shrinking reaction window; (3) reel in while holding/releasing to keep line tension inside a green zone.
- Six species with weighted rarity: crucian carp 10, carp 25, bass 45, koi 90, moonlight eel 160, golden arowana 300. Rarer fish pull harder during the reel phase.
- 90-second round, combo bonus (+10 per consecutive catch), combo resets on escape or early strike, end screen with score/caught/best combo, restart via Space/click/button/R.
- Controls: Space, mouse, and touch share one press/release path; HUD shows score, caught, combo, timer, cast power, tension and reel progress.

## Implementation
- Single root main.ts (Node) embeds the complete HTML/CSS/JS game and, when run, writes game/index.html plus dossier.json to MAKEFUN_OUTPUT_DIR (or ./output).
- MIT LICENSE and README created with the repository.
- Game state machine: idle -> flying -> waiting -> reeling -> idle, plus over. Tension is driven by hold/release plus a sinusoidal fish pull scaled by rarity; progress advances only inside the green tension band and regresses at extremes.

## Submission
- Public repository: tensuns888/makefun-moonlit-fishing, created after the bounty start.
- Entry submitted via the bounty Submit dialog with this transcript and makefun-run.json; wallet signature left to the owner in Phantom.
