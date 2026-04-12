# Breakaway — Multiplayer & Session Management
# Use this file when implementing Colyseus server logic, room lifecycle, or P2 join/leave handling.
# Also load: ARCHITECTURE.md (schema, physics authority)

## Server Setup
```typescript
class BreakawayRoom extends Room {
  maxClients = 2; // Colyseus enforces this — third client auto-rejected

  onCreate(options: any) {
    this.setState(new RoomState());
    this.state.phase     = 'WAITING';
    this.state.roomCode  = generateShortCode(this.roomId);
    this.state.p2Present = false;
  }
}

function generateShortCode(roomId: string): string {
  return roomId.slice(0, 4).toUpperCase(); // e.g. "A3KF"
}
```

## Room Lifecycle
```
TitleScene loads → room created (WAITING state)
Player 1 shoots Start net → room transitions to IN_PROGRESS
lives = 0 or Phase 3 timer expires → GAME_OVER
```

Room is created on TitleScene load — not game start. Room code is available to share immediately.

## Colyseus Room State Schema
```typescript
class RoomState extends Schema {
  @type('string')  phase:              string  = 'WAITING';  // WAITING | IN_PROGRESS | GAME_OVER
  @type('string')  roomCode:           string  = '';
  @type('boolean') p2Present:          boolean = false;
  @type('string')  p2Name:             string  = '';
  @type('number')  lives:              number  = 3;          // shared pool
  @type('number')  phaseTimeRemaining: number  = 0;
  @type('boolean') bonusActive:        boolean = false;
  @type('number')  goalsFor:           number  = 0;          // goals scored by Player 1's team
  @type('number')  goalsAgainst:       number  = 0;          // goals scored by opposition (Phase 1 + 3)
  @type('number')  score:              number  = 0;          // running total — drives HUD score flash
  @type('boolean') p2FreeMovement:     boolean = false;      // true during Breakaway if P2 present
  // + puck positions + velocities, player positions (server-authoritative)
}
```

## Player 2 Joining
Player 2 enters 4-character room code on title screen. `matchMakeById` locates the room.

On join (server `onJoin` handler):
1. `state.p2Present = true`
2. Broadcast `p2Joined` event
3. Client: `tracksHumanControlled = true`
4. Player 1 loses flipper control (transfers to Player 2)
5. Title screen: show Player 2's name + "✓ Ready"

Player 2 can join **at any point** — before game start or mid-game. No pause. Track control is a single flag change (`tracksHumanControlled`).

## Player 2 Leaving or Disconnecting
On leave/disconnect (server `onLeave` handler — P2 client):
1. `state.p2Present = false`
2. Broadcast `p2Left` event
3. Client: `tracksHumanControlled = false`
4. Player 1 regains flipper control
5. Game continues without interruption

**Breakaway edge case:** If P2 disconnects during a Breakaway sequence (where both players have free movement), P2's character becomes a game-controlled NPC for the remainder of the Breakaway, then reverts to track control when Breakaway ends.

```typescript
onLeave(client: Client, consented: boolean) {
  if (client === this.p1Client) {
    this.broadcast('sessionTerminated');
    this.disconnect();
  } else {
    // P2 graceful handoff
    this.state.p2Present = false;
    this.broadcast('p2Left');
  }
}
```

## Player 1 Disconnecting or Leaving
1. Server broadcasts `sessionTerminated` to all clients
2. Server calls `this.disconnect()` — room closes
3. All clients return to title screen
4. New room created fresh when Player 1 loads title screen again

No host migration. Player 1 is always the session owner and score authority.

## Puck Sync (Server-Authoritative)
- Server runs Arcade Physics for all pucks.
- Broadcasts puck position + velocity at **20 hz** (50 ms intervals).
- Clients interpolate between updates.
- **Reconciliation:** client interpolated position vs server position:
  - Difference > 8 px: snap immediately to server position
  - Difference ≤ 8 px: lerp over next 3 frames

```typescript
// Client-side puck reconciliation (runs on each server state update)
function reconcilePuck(serverPos: Vec2, clientPos: Vec2, puckBody: Body): void {
  const delta = Phaser.Math.Distance.Between(serverPos.x, serverPos.y, clientPos.x, clientPos.y);
  if (delta > RECONCILE_SNAP_THRESHOLD) {
    puckBody.reset(serverPos.x, serverPos.y);
  } else {
    // lerp — store lerpTarget, advance each frame over RECONCILE_LERP_FRAMES
  }
}
```

## Lives System
- `lives: number` in Colyseus schema — decremented server-side.
- Decremented on any opposition goal in Phase 1 or Phase 3.
- `lives === 0`: server broadcasts `GAME_OVER`.
- `STARTING_LIVES = 3` — tunable constant, not hardcoded.

## Events Reference
| Event | Direction | Trigger |
|---|---|---|
| `p2Joined` | Server → clients | P2 connects |
| `p2Left` | Server → clients | P2 disconnects/leaves |
| `sessionTerminated` | Server → clients | P1 leaves or portal activated |
| `LIFE_LOST` | Server → clients | Opposition scores — `goalsAgainst++`, `lives--` |
| `GOAL_SCORED` | Server → clients | Player 1's team scores — `goalsFor++`; triggers goals scoreboard update |
| `SCORE_UPDATE` | Server → clients | Any score change — drives score flash HUD; payload: `{ total: number }` |
| `GAME_OVER` | Server → clients | Lives = 0 |
| `PHASE_END` | Server → clients | Phase 3 timer expires |
| `WAVE_COMPLETE` | Server → clients | Wave end condition met |
| `BREAKAWAY_START` | Server → clients | Breakaway triggered — P2 switches to free movement if present |
| `BREAKAWAY_END` | Server → clients | Breakaway sequence over — tracks reform, P2 returns to track control |
