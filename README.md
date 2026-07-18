# Battle of Wizards

A browser-based remake of **Chaos: The Battle of Wizards** (Julian Gollop / Games Workshop, 1985) — 2-8 wizards battle with a random hand of spells drawn from a shifting Law/Chaos magic environment, on a tile-based arena.

- [chaos-battle-of-wizards-research.md](chaos-battle-of-wizards-research.md) — research on the original game: rules, full spell list, reception, lineage.
- [DESIGN.md](DESIGN.md) — architecture and design decisions for this remake.

## Quickstart (backend)

```bash
cd backend
npm install
npm run dev   # http+ws server on :3300 (override with PORT=xxxx)
```

There's no frontend yet — see progress below.

## Progress

Tracking the build order from [DESIGN.md](DESIGN.md#suggested-build-order):

- [x] **1. Backend lobby skeleton** — HTTP+WebSocket server, join/claim-seat/AI-fill/start-game flow, host permission checks. (`backend/`)
- [ ] **2. Frontend skeleton** — connect, show lobby, claim seat, start game button
- [ ] **3. Turn engine** — selection → casting → movement/combat → next round, minimal spell subset, no AI yet
- [ ] **4. Combat resolution** — attack rating vs. defence + undead rule
- [ ] **5. Full spell table** — all ~32 creatures + object/attack/wizard/misc spells wired in
- [ ] **6. AI bot policy** — fills empty seats
- [ ] **7. Canvas rendering + HUD polish**
