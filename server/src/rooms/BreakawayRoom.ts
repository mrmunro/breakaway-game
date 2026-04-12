import { Client, Room } from '@colyseus/core';
import { RoomState } from './RoomState';

export function generateShortCode(roomId: string): string {
  return roomId.slice(0, 4).toUpperCase();
}

export class BreakawayRoom extends Room<RoomState> {
  maxClients = 2;
  private p1Client: Client | null = null;

  onCreate(): void {
    this.setState(new RoomState());
    this.state.phase = 'WAITING';
    this.state.roomCode = generateShortCode(this.roomId);
    this.state.p2Present = false;
  }

  onJoin(client: Client, options?: { name?: string }): void {
    if (this.clients.length === 1) {
      this.p1Client = client;
      return;
    }
    this.state.p2Present = true;
    this.state.p2Name = String(options?.name ?? 'Player 2');
    this.broadcast('p2Joined', { name: this.state.p2Name });
  }

  onLeave(client: Client, _consented: boolean): void {
    if (client === this.p1Client) {
      this.broadcast('sessionTerminated');
      this.disconnect();
      return;
    }
    this.state.p2Present = false;
    this.state.p2Name = '';
    this.broadcast('p2Left');
  }
}
