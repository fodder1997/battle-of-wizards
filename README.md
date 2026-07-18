# Battle of Wizards

A browser-based remake of **Chaos: The Battle of Wizards** (Julian Gollop / Games Workshop, 1985) — 2-8 wizards battle with a random hand of spells drawn from a shifting Law/Chaos magic environment, on a tile-based arena.

- [chaos-battle-of-wizards-research.md](chaos-battle-of-wizards-research.md) — research on the original game: rules, full spell list, reception, lineage.
- [DESIGN.md](DESIGN.md) — architecture and design decisions for this remake.

## Quickstart

```bash
cd frontend
npm install
npm run build   # bundles to frontend/dist

cd ../backend
npm install
npm run dev      # http+ws server on :3300 (override with PORT=xxxx), also serves frontend/dist
```

Then open `http://localhost:3300` in a browser — join with a name, claim a seat, and (from another tab/device on the same network) join as a second player to see live lobby updates.

## Progress

Tracking the build order from [DESIGN.md](DESIGN.md#suggested-build-order):

- [x] **1. Backend lobby skeleton** — HTTP+WebSocket server, join/claim-seat/AI-fill/start-game flow, host permission checks. (`backend/`)
- [x] **2. Frontend skeleton** — connect, show lobby, claim seat, resize wizard count, fill seats with AI, start game. Vanilla TS + esbuild, no framework. (`frontend/`) Verified in a real browser with two simultaneous players.
- [x] **3. Turn engine** — selection → casting → movement/combat → next round, wired with a minimal 4-spell subset (Giant Rat, Goblin, Magic Bolt, Disbelieve). Hidden hands and per-viewer illusion/real filtering (opponents see illusions as real) both verified working live. Basic AI stub plays its own turns so AI seats don't block the game (the *smart* AI policy is still step 6). (`backend/src/game/`)
- [x] **4. Combat resolution** — single opposed-check model (matches the original's "combat probability" charts rather than HP pools): melee uses combat vs. defence, attack spells check the target's Magic Resistance instead. Win condition verified. *Undead immunity rule not yet modeled — no undead creatures in the minimal spell set yet.*
- [x] **5a. Creatures, attack spells, alignment spells** — all 32 creatures (real stats from the research doc's chart; "Giant" estimated, not in that source), 6 attack spells, and the 4 Law/Chaos alignment-shift spells, all wired using the engine's existing mechanics. Hands are now randomly dealt (9 spells + permanent Disbelieve) instead of a fixed minimal set. Undead-immunity combat rule added and verified (melee rejected against undead, attack spells still work). *Multi-attack spells (Decree/Dark Power ×3) resolve as a single hit for now — the "3 uses" mechanic isn't wired in yet.*
- [ ] **5b. Object spells & wizard buffs** — Magic Wood/Shadow Wood/Fire/Gooey Blob/Wall/Castle/Citadel (need a terrain-object board layer), Armour/Shield/Sword/Knife/Bow/Wings/Shadow Form (need a wizard stat-buff system), and Raise Dead/Subversion/Turmoil (need corpse tracking, ownership transfer, and Magic-Wood-only casting respectively). Deliberately scoped out of 5a — each needs new engine mechanics, not just data entry.
- [ ] **6. AI bot policy** — current AI is a non-blocking stub (random legal move); real heuristics still needed
- [ ] **7. Canvas rendering + HUD polish** — board currently renders as a plain DOM grid, not canvas
