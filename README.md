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
- [x] **5b. Wizard buffs, static objects, and special-mechanic misc spells** — Magic Armour/Shield/Sword/Knife/Bow/Wings/Shadow Form (stat buffs, mutual exclusions, Shadow Form clears on attack, magic weapons let a wizard harm undead), Wall/Magic Wood/Magic Castle/Dark Citadel (terrain objects: Wall blocks everyone, Castle/Citadel shelter their owner from all attacks and expire after 15 rounds, Magic Wood has a per-round chance to grant a bonus spell), and Raise Dead/Subversion/Turmoil (corpse tracking + reanimation as forced-undead, resistance-based ownership transfer, board-scramble castable only from a Magic Wood). Shadow Wood is modeled as a move=0 creature rather than a new entity type, reusing the existing creature/attack machinery for free. All mechanics verified with 10 deterministic direct-engine tests plus live two-player browser sessions. *Magic Fire and Gooey Blob (the two spells needing a round-boundary "spreading hazard" tick) are deliberately deferred to their own follow-up — see below.*
- [x] **5c. Spreading hazard objects** — Magic Fire and Gooey Blob, each modeled as one `ObjectState` per burning/gooey tile. Round-boundary tick (`applyHazardContactEffects`/`spreadHazards` in `engine.ts`): Magic Fire kills any enemy creature/wizard standing on it; Gooey Blob kills enemy wizards outright but only traps enemy creatures (`movesLeft` forced to 0 in `startMovementPhase`, re-derived every phase start so a creature automatically frees itself once the blob tile is gone — "resumes once uncovered" per the manual). Each hazard tile independently rolls to spread onto one random adjacent *empty* tile per round and expires after a set lifespan (`HAZARD_SPREAD_CHANCE`/`HAZARD_LIFESPAN_ROUNDS` in `spells.ts` — estimates, no source gives exact numbers). Unlike Wall, hazard tiles don't block movement — units are only ever caught by walking onto one themselves, checked next tick. Verified with a 16-assertion deterministic direct-engine script plus live two-player browser casts of both spells (correct glyph/tint/legend, no console errors).
- [ ] **6. AI bot policy** — current AI is a non-blocking stub (random legal move); real heuristics still needed
- [x] **7. Canvas rendering + HUD polish** — board now renders on a single `<canvas>`: checkerboard tiles, wizards as colored circles (a white ring marks your own), creatures as circles (living) or squares (undead) in the owner's color, your own illusions rendered with a dashed stroke (opponents still see them as solid/real — the bluff stays hidden), objects as tinted squares with glyphs, corpses as a "†" marker, and an active-seat/selection highlight. HUD polish: a diverging Law/Chaos alignment bar (blue/red, validated for CVD-safety and contrast via the dataviz skill's palette validator) replacing plain numbers, a styled phase/round banner, and a board-symbol legend. Verified with no console/page errors across live two-player browser sessions covering casting, illusions, and movement.

## Next steps

All 7 original build-order steps, plus 5c, are done. One thing remains before the ruleset is fully faithful to the original:

1. **Step 6 — real AI policy**: the current AI (`autoSubmitOneAi`/`autoPlayWhileAi` in `engine.ts`) just picks the first castable spell with a legal target and never moves during the movement phase. A real policy would prioritize attacking when in range, moving toward enemies otherwise, and picking spells more deliberately (see DESIGN.md's original "AI bot policy" section for the intended shape).

Smaller loose threads, lower priority: Decree/Dark Power's "3 attacks per cast" isn't wired (resolves as one hit); the 15×10 board size is still an unconfirmed best-effort guess; a couple of creature stats (Manticore's defence/magic-resistance, and "Giant" entirely) are estimates rather than transcribed — see `chaos-battle-of-wizards-research.md` and `spells.ts`'s comments for specifics.
