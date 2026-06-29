import { describe, it, expect } from 'vitest';
import {
  RINK_MODEL_SCHEMA_VERSION,
  cornerSpecsFromModel,
  defaultRink,
  deserializeRink,
  serializeRink,
} from './rinkModel';
import {
  CORNER_BL_X,
  CORNER_BL_Y,
  CORNER_BR_X,
  CORNER_BR_Y,
  CORNER_RADIUS,
  CORNER_TL_X,
  CORNER_TL_Y,
  CORNER_TR_X,
  CORNER_TR_Y,
} from '../constants';

describe('rinkModel', () => {
  it('derives corner centres identical to the legacy constants (behaviour-preserving)', () => {
    const [tl, tr, bl, br] = cornerSpecsFromModel(defaultRink);
    expect(tl).toMatchObject({ cx: CORNER_TL_X, cy: CORNER_TL_Y, sx: -1, sy: -1, radius: CORNER_RADIUS });
    expect(tr).toMatchObject({ cx: CORNER_TR_X, cy: CORNER_TR_Y, sx: 1, sy: -1, radius: CORNER_RADIUS });
    expect(bl).toMatchObject({ cx: CORNER_BL_X, cy: CORNER_BL_Y, sx: -1, sy: 1, radius: CORNER_RADIUS });
    expect(br).toMatchObject({ cx: CORNER_BR_X, cy: CORNER_BR_Y, sx: 1, sy: 1, radius: CORNER_RADIUS });
  });

  it('round-trips through JSON unchanged', () => {
    const restored = deserializeRink(serializeRink(defaultRink));
    expect(restored).toEqual(defaultRink);
  });

  it('derives identical corners after a JSON round-trip', () => {
    const restored = deserializeRink(serializeRink(defaultRink));
    expect(cornerSpecsFromModel(restored)).toEqual(cornerSpecsFromModel(defaultRink));
  });

  it('rejects an unsupported schema version', () => {
    const bad = JSON.stringify({ ...defaultRink, schemaVersion: RINK_MODEL_SCHEMA_VERSION + 1 });
    expect(() => deserializeRink(bad)).toThrow(/schemaVersion/);
  });

  it('rejects malformed geometry', () => {
    const bad = JSON.stringify({ schemaVersion: RINK_MODEL_SCHEMA_VERSION, bounds: { left: 0 } });
    expect(() => deserializeRink(bad)).toThrow(/Malformed/);
  });

  it('reshaping the model moves the corners (proves corners are data-driven)', () => {
    const wider = { ...defaultRink, cornerRadius: defaultRink.cornerRadius + 40 };
    const [tl] = cornerSpecsFromModel(wider);
    expect(tl.cx).toBe(defaultRink.bounds.left + wider.cornerRadius);
    expect(tl.radius).toBe(defaultRink.cornerRadius + 40);
  });
});
