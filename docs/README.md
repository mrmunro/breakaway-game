# Breakaway — Spec Files Index

The full reference spec is: `../Architectural Strategies for AI-Augmented Multipla....md`
These files are focused context slices for vibe-coding sessions. Load only what you need per session.

## How to Use with Cursor
Each session: open `.cursorrules` (auto-injected) + `ARCHITECTURE.md` + the one or two files relevant to what you're building.
Do NOT load all files at once — defeats the purpose.

## Files

| File | When to load |
|---|---|
| `.cursorrules` | Always (auto-injected by Cursor) |
| `ARCHITECTURE.md` | Every session — invariants, coordinate system, FSM, physics authority, scaling |
| `CONSTANTS.md` | When writing any code that uses numbers — source of truth for all tunable values |
| `rink.md` | Building GameScene, placing goals/blue lines, goal structure, goalpost collision scoring |
| `controls.md` | Implementing input, movement, shooting, checking, touch controls |
| `phase1.md` | Phase 1 enemy AI, wave sequence, checking, Breakaway trigger, goalpost scoring |
| `phase2.md` | Phase 2 enemy AI, Office Hours, Power Play, goalpost scoring |
| `phase3.md` | Phase 3 zone switching, timer, combined AI, bonus mutual exclusion |
| `multiplayer.md` | Colyseus server, room lifecycle, P2 join/leave, puck sync |
| `ui.md` | TitleScene, end screen, portal system (Vibeverse) |
| `juice.md` | Particles, audio, bullet-time, performance mitigations, pool limits |

## Suggested Session Pairings

| Task | Load these files |
|---|---|
| Scaffold project + walking skeleton | `ARCHITECTURE.md` + `CONSTANTS.md` + `controls.md` + `multiplayer.md` + `ui.md` |
| Build GameScene rink + goals | `ARCHITECTURE.md` + `rink.md` + `CONSTANTS.md` |
| Player movement + shooting | `ARCHITECTURE.md` + `controls.md` + `CONSTANTS.md` |
| Phase 1 enemies + waves | `ARCHITECTURE.md` + `phase1.md` + `rink.md` + `CONSTANTS.md` |
| Breakaway sequence | `ARCHITECTURE.md` + `phase1.md` + `phase2.md` + `rink.md` |
| Phase 2 + Office Hours | `ARCHITECTURE.md` + `phase2.md` + `rink.md` + `CONSTANTS.md` |
| Phase 3 full ice | `ARCHITECTURE.md` + `phase3.md` + `phase1.md` + `phase2.md` + `rink.md` |
| Multiplayer room + P2 join | `ARCHITECTURE.md` + `multiplayer.md` |
| Title screen + portal | `ARCHITECTURE.md` + `ui.md` + `multiplayer.md` + `rink.md` |
| Juice + performance | `ARCHITECTURE.md` + `juice.md` + `CONSTANTS.md` |
| Touch controls | `controls.md` + `CONSTANTS.md` |

## Open Items (resolve before implementing)
- [x] Rink/canvas dimensions — see `rink.md` and `CONSTANTS.md`
- [x] Screen scaling strategy — `Phaser.Scale.FIT`, fixed 480×854, see `rink.md`
- [x] Phase 1 track layout — 2 tracks defined in `rink.md`: Track 1 (right, straight, x=352), Track 2 (left, curved, x=128→175)
- [x] Phase 2 track layout — 3 tracks in `rink.md`: Track 3 (left winger/Office Hours, curves behind goal to x=240,y=12), Track 4 (centre forward, straight to crease), Track 5 (right winger, slight curve to x=330,y=12)
- [x] Phase 3 track layout — 4 tracks (1, 2, 3, 5) defined in `rink.md`; Track 4 removed, Player 1 is centre forward; `activeEnemyMode` clamp table in `rink.md` and `CONSTANTS.md`
- [x] Phase 2 / Phase 3 DEFEND formations — 3 defined in `phase2.md`: Collapsing Box, 2 Lines, Zones (also used in Phase 3 DEFEND mode)
- [x] `BREAKAWAY_BURST_SPEED` = 800, `FLIPPER_SPEED` = 400, `PORTAL_ENTRY_SPEED` = 200 — see `CONSTANTS.md`
- [x] Scoring table — complete; see `CONSTANTS.md` Scoring & Multiplier System section
- [x] Penalty Kill — confirmed in; opposition centre removed, 4-player Collapsing Box; see `phase2.md`
- [x] Netminder — lateral-only, tracks puck X with lerp lag; present Phase 2 + 3; see `phase2.md` and `CONSTANTS.md`
- [x] Opposition counts — 5 outfield all phases; + 1 netminder in Phase 2 + 3
- [x] Opposition speeds — sprint model in `CONSTANTS.md`; see `phase1.md`, `phase2.md`
- [x] Phase 3 opposition AI — possession-based; DEFEND until puck won, then advance to attacking; see `phase3.md`
- [x] Zone clear trigger — puck exits canvas (y > 854); see `phase2.md`
- [x] Project scaffold — Vite latest stable, Colyseus v0.15, Node LTS, env var for server; see `ARCHITECTURE.md`
- [x] Placeholder assets — coloured rectangles; no art needed to start; see `ARCHITECTURE.md`
- [x] HUD score flash display — flashes at blue line (Phase 1/2) or centre line (Phase 3); see `ui.md`
- [x] Goals scoreboard — always-visible top-centre tally; see `ui.md`
- [x] Shoot-to-start — no Start Game button; Player 1 shoots a net to start/portal/return; see `ui.md`
