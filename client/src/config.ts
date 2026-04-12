/** Colyseus WebSocket URL — set `VITE_SERVER_URL` in `.env.local` for local dev. */
export const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? 'ws://localhost:2567';
