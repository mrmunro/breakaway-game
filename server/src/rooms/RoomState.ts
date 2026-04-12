import { Schema, type } from '@colyseus/schema';

export class RoomState extends Schema {
  @type('string') phase = 'WAITING';
  @type('string') roomCode = '';
  @type('boolean') p2Present = false;
  @type('string') p2Name = '';
  @type('number') lives = 3;
  @type('number') phaseTimeRemaining = 0;
  @type('boolean') bonusActive = false;
  @type('number') goalsFor = 0;
  @type('number') goalsAgainst = 0;
  @type('number') score = 0;
  @type('boolean') p2FreeMovement = false;
}
