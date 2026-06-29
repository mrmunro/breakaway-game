/**
 * Level content model — composes the geometric {@link RinkModel} with the *content* a level
 * places on it: enemy spawn anchors and escalating waves. This is the layer that turns "a rink"
 * into "a level you play", and it is where the screenshot's pressure lives — wave size, spawn
 * cadence, and multiball (puck) count are the dials that make it fast and overwhelming.
 *
 * All positions are flat rink-space pixels (the same space as bounds/corners/goals). The
 * perspective look is a *rendering* projection applied later; nothing here depends on it, so
 * spawns/waves are authored top-down and projected for display.
 *
 * Pure data + pure derivations (no Phaser), so it is serializable and unit-testable. A future
 * editor tab will edit a `LevelModel`; the runtime wave system will consume it to spawn skaters.
 */
import {
  defaultRink,
  deserializeRink,
  type RinkModel,
} from './rinkModel';
import { cloneTrackDef, defaultTracks, isTrackDef, type TrackDef } from './trackModel';

/** Bump when the shape of {@link LevelModel} changes; `deserializeLevel` validates against it. */
export const LEVEL_MODEL_SCHEMA_VERSION = 1;

/** A formation hint passed to the opposition AI when a wave's skaters are placed. */
export type FormationKind = 'umbrella' | 'swarm';

/** An enemy entry anchor in flat rink-space. */
export interface SpawnPoint {
  id: string;
  x: number;
  y: number;
}

/** One wave of pressure against the player's net. */
export interface WaveDef {
  id: string;
  /** How many opposition skaters this wave brings. */
  enemyCount: number;
  /** Live pucks during this wave — the multiball / pinball dial. */
  puckCount: number;
  /** Milliseconds between successive skater entries (smaller = more overwhelming). */
  spawnIntervalMs: number;
  /** Formation the AI should adopt for this wave. */
  formation: FormationKind;
}

/** A playable level: geometry + the content placed on it. */
export interface LevelModel {
  schemaVersion: number;
  name: string;
  rink: RinkModel;
  /** Enemy entry anchors (far/opposition end), round-robined as a wave spawns. */
  enemySpawns: SpawnPoint[];
  waves: WaveDef[];
  /** Player rail layouts (the STIGA tracks the player's skaters ride). */
  tracks: TrackDef[];
}

/**
 * Evenly spaced spawn anchors across the opposition (top) end of a rink, inset from the corners
 * and dropped just inside the ice past the net mouth. Derived from the rink so they stay sensible
 * if the rink is reshaped.
 */
export function topEndSpawnRow(rink: RinkModel, count: number): SpawnPoint[] {
  const { left, right, top } = rink.bounds;
  const inset = rink.cornerRadius; // keep clear of the rounded corners
  const y = top + 70; // just inside the ice, past the opposition net mouth
  const usable = right - left - inset * 2;
  const points: SpawnPoint[] = [];
  for (let i = 0; i < count; i++) {
    // Spread across the usable width; single point sits at centre.
    const frac = count === 1 ? 0.5 : i / (count - 1);
    points.push({ id: `spawn_${i + 1}`, x: left + inset + usable * frac, y });
  }
  return points;
}

/** The default playable level: the production rink, a far-end spawn row, and an escalating ramp. */
export const defaultLevel: LevelModel = {
  schemaVersion: LEVEL_MODEL_SCHEMA_VERSION,
  name: 'Breakaway — Wave Defence',
  rink: defaultRink,
  enemySpawns: topEndSpawnRow(defaultRink, 5),
  waves: [
    { id: 'wave_1', enemyCount: 4, puckCount: 1, spawnIntervalMs: 900, formation: 'umbrella' },
    { id: 'wave_2', enemyCount: 6, puckCount: 2, spawnIntervalMs: 700, formation: 'umbrella' },
    { id: 'wave_3', enemyCount: 9, puckCount: 3, spawnIntervalMs: 500, formation: 'swarm' },
  ],
  tracks: defaultTracks,
};

/** Total opposition skaters across all waves. */
export function totalEnemies(level: LevelModel): number {
  return level.waves.reduce((sum, w) => sum + w.enemyCount, 0);
}

/** The most pucks live at once across the level (peak multiball). */
export function peakPuckCount(level: LevelModel): number {
  return level.waves.reduce((max, w) => Math.max(max, w.puckCount), 0);
}

/** Round-robin a spawn anchor for the nth skater of a wave. */
export function spawnForIndex(level: LevelModel, index: number): SpawnPoint {
  if (level.enemySpawns.length === 0) {
    throw new Error('Level has no enemy spawn points');
  }
  return level.enemySpawns[index % level.enemySpawns.length]!;
}

/** Serialize a level to JSON (what the level builder will save). */
export function serializeLevel(level: LevelModel): string {
  return JSON.stringify(level);
}

function isSpawnPoint(v: unknown): v is SpawnPoint {
  const s = v as Partial<SpawnPoint>;
  return !!s && typeof s.id === 'string' && typeof s.x === 'number' && typeof s.y === 'number';
}

function isWaveDef(v: unknown): v is WaveDef {
  const w = v as Partial<WaveDef>;
  return (
    !!w &&
    typeof w.id === 'string' &&
    typeof w.enemyCount === 'number' &&
    typeof w.puckCount === 'number' &&
    typeof w.spawnIntervalMs === 'number' &&
    (w.formation === 'umbrella' || w.formation === 'swarm')
  );
}

/**
 * Parse a level from JSON, validating the schema version and required fields (the embedded rink
 * is validated by {@link deserializeRink}). Throws on malformed input so the editor surfaces load
 * failures rather than running on a half-formed level.
 */
export function deserializeLevel(json: string): LevelModel {
  const raw = JSON.parse(json) as Partial<LevelModel>;
  if (raw.schemaVersion !== LEVEL_MODEL_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported level schemaVersion ${raw.schemaVersion ?? '(missing)'}; expected ${LEVEL_MODEL_SCHEMA_VERSION}`,
    );
  }
  if (typeof raw.name !== 'string' || !raw.rink) {
    throw new Error('Malformed level: missing name or rink');
  }
  const rink = deserializeRink(JSON.stringify(raw.rink));
  if (!Array.isArray(raw.enemySpawns) || !raw.enemySpawns.every(isSpawnPoint)) {
    throw new Error('Malformed level: enemySpawns must be SpawnPoint[]');
  }
  if (!Array.isArray(raw.waves) || raw.waves.length === 0 || !raw.waves.every(isWaveDef)) {
    throw new Error('Malformed level: waves must be a non-empty WaveDef[]');
  }
  if (!Array.isArray(raw.tracks) || !raw.tracks.every(isTrackDef)) {
    throw new Error('Malformed level: tracks must be a TrackDef[]');
  }
  return {
    schemaVersion: raw.schemaVersion,
    name: raw.name,
    rink,
    enemySpawns: raw.enemySpawns.map((s) => ({ id: s.id, x: s.x, y: s.y })),
    waves: raw.waves.map((w) => ({
      id: w.id,
      enemyCount: w.enemyCount,
      puckCount: w.puckCount,
      spawnIntervalMs: w.spawnIntervalMs,
      formation: w.formation,
    })),
    tracks: raw.tracks.map(cloneTrackDef),
  };
}
