import { describe, it, expect } from 'vitest';
import {
  LEVEL_MODEL_SCHEMA_VERSION,
  defaultLevel,
  deserializeLevel,
  peakPuckCount,
  serializeLevel,
  spawnForIndex,
  topEndSpawnRow,
  totalEnemies,
} from './levelModel';
import { defaultRink } from './rinkModel';
import { defaultTracks } from './trackModel';

describe('levelModel', () => {
  it('embeds the default rink as its geometry', () => {
    expect(defaultLevel.rink).toEqual(defaultRink);
  });

  it('embeds the default player tracks', () => {
    expect(defaultLevel.tracks).toEqual(defaultTracks);
  });

  it('rejects a malformed track list', () => {
    const bad = JSON.stringify({ ...defaultLevel, tracks: [{ id: 'x', start: { x: 0 }, segments: [] }] });
    expect(() => deserializeLevel(bad)).toThrow(/tracks/);
  });

  it('round-trips through JSON unchanged', () => {
    expect(deserializeLevel(serializeLevel(defaultLevel))).toEqual(defaultLevel);
  });

  it('rejects an unsupported schema version', () => {
    const bad = JSON.stringify({ ...defaultLevel, schemaVersion: LEVEL_MODEL_SCHEMA_VERSION + 1 });
    expect(() => deserializeLevel(bad)).toThrow(/schemaVersion/);
  });

  it('rejects a malformed wave list', () => {
    const bad = JSON.stringify({ ...defaultLevel, waves: [] });
    expect(() => deserializeLevel(bad)).toThrow(/waves/);
  });

  it('validates the embedded rink (bad rink rejected)', () => {
    const bad = JSON.stringify({ ...defaultLevel, rink: { schemaVersion: 1, bounds: { left: 0 } } });
    expect(() => deserializeLevel(bad)).toThrow(/rink|Malformed/);
  });

  it('sums enemies and reports peak multiball across waves', () => {
    expect(totalEnemies(defaultLevel)).toBe(4 + 6 + 9);
    expect(peakPuckCount(defaultLevel)).toBe(3);
  });

  it('ramps difficulty: waves are non-decreasing in enemies and pucks, tightening cadence', () => {
    for (let i = 1; i < defaultLevel.waves.length; i++) {
      const prev = defaultLevel.waves[i - 1]!;
      const cur = defaultLevel.waves[i]!;
      expect(cur.enemyCount).toBeGreaterThanOrEqual(prev.enemyCount);
      expect(cur.puckCount).toBeGreaterThanOrEqual(prev.puckCount);
      expect(cur.spawnIntervalMs).toBeLessThanOrEqual(prev.spawnIntervalMs);
    }
  });

  it('round-robins spawn anchors per skater index', () => {
    const n = defaultLevel.enemySpawns.length;
    expect(spawnForIndex(defaultLevel, 0)).toBe(defaultLevel.enemySpawns[0]);
    expect(spawnForIndex(defaultLevel, n)).toBe(defaultLevel.enemySpawns[0]);
    expect(spawnForIndex(defaultLevel, n + 1)).toBe(defaultLevel.enemySpawns[1]);
  });

  it('places spawns inside the rink, near the opposition (top) end, clear of corners', () => {
    const { left, right, top, bottom } = defaultRink.bounds;
    for (const s of defaultLevel.enemySpawns) {
      expect(s.x).toBeGreaterThanOrEqual(left + defaultRink.cornerRadius);
      expect(s.x).toBeLessThanOrEqual(right - defaultRink.cornerRadius);
      expect(s.y).toBeGreaterThan(top);
      expect(s.y).toBeLessThan((top + bottom) / 2); // in the opposition half
    }
  });

  it('topEndSpawnRow centres a single point and spans the usable width for many', () => {
    const one = topEndSpawnRow(defaultRink, 1);
    expect(one).toHaveLength(1);
    expect(one[0]!.x).toBeCloseTo((defaultRink.bounds.left + defaultRink.bounds.right) / 2, 5);

    const row = topEndSpawnRow(defaultRink, 5);
    expect(row[0]!.x).toBeCloseTo(defaultRink.bounds.left + defaultRink.cornerRadius, 5);
    expect(row[row.length - 1]!.x).toBeCloseTo(defaultRink.bounds.right - defaultRink.cornerRadius, 5);
  });
});
