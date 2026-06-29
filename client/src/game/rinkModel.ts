/**
 * Serializable rink model — the first brick of the level-data layer (step 2).
 *
 * Today the rink lives as scattered constants in `constants.ts`. This module captures the
 * rink as a single plain-data object: a rounded rectangle defined by its inner ice extents,
 * a corner radius, and a board thickness. Everything geometric (corner arcs, and later the
 * straight board bands and goal placement) DERIVES from this, so authoring a rink becomes
 * editing a handful of numbers — which is exactly what the level builder will write to JSON.
 *
 * Pure data + pure derivations only (no Phaser), so it is unit-testable and shareable with
 * the server later if multiplayer ever needs an authoritative rink. A future `LevelModel`
 * will embed a `RinkModel` alongside spawn points and wave definitions.
 *
 * Coordinates are world pixels, origin top-left, matching the live game.
 */
import {
  BOARD_THICKNESS,
  CORNER_RADIUS,
  WALL_BOTTOM_INNER_Y,
  WALL_LEFT_INNER_X,
  WALL_RIGHT_INNER_X,
  WALL_TOP_INNER_Y,
} from '../constants';

/** Bump when the shape of {@link RinkModel} changes; `deserializeRink` validates against it. */
export const RINK_MODEL_SCHEMA_VERSION = 1;

/** Inner ice extents (world px). The playable surface the boards enclose. */
export interface RinkBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A rink as plain, serializable data. */
export interface RinkModel {
  schemaVersion: number;
  bounds: RinkBounds;
  /** Quarter-arc radius applied to all four rounded corners (world px). */
  cornerRadius: number;
  /** Board band thickness drawn outside the inner extents (world px). */
  boardThickness: number;
}

/** The current production rink, reconstructed from existing constants (behaviour-preserving). */
export const defaultRink: RinkModel = {
  schemaVersion: RINK_MODEL_SCHEMA_VERSION,
  bounds: {
    left: WALL_LEFT_INNER_X,
    right: WALL_RIGHT_INNER_X,
    top: WALL_TOP_INNER_Y,
    bottom: WALL_BOTTOM_INNER_Y,
  },
  cornerRadius: CORNER_RADIUS,
  boardThickness: BOARD_THICKNESS,
};

/** One corner's arc centre, the sign of the quadrant it governs, and its radius. */
export interface CornerSpec {
  cx: number;
  cy: number;
  /** Body is in this corner's zone when sx*(x-cx) >= 0 && sy*(y-cy) >= 0. */
  sx: 1 | -1;
  sy: 1 | -1;
  radius: number;
}

/**
 * Derive the four corner arcs (TL, TR, BL, BR) from a rink model. Each centre sits one
 * corner-radius inside the respective inner edges, so the arc meets the straight walls exactly.
 */
export function cornerSpecsFromModel(m: RinkModel): [CornerSpec, CornerSpec, CornerSpec, CornerSpec] {
  const { left, right, top, bottom } = m.bounds;
  const r = m.cornerRadius;
  return [
    { cx: left + r, cy: top + r, sx: -1, sy: -1, radius: r }, // TL
    { cx: right - r, cy: top + r, sx: 1, sy: -1, radius: r }, // TR
    { cx: left + r, cy: bottom - r, sx: -1, sy: 1, radius: r }, // BL
    { cx: right - r, cy: bottom - r, sx: 1, sy: 1, radius: r }, // BR
  ];
}

/** Serialize a rink model to JSON (what the level builder will save). */
export function serializeRink(m: RinkModel): string {
  return JSON.stringify(m);
}

/**
 * Parse a rink model from JSON, validating the schema version and required fields.
 * Throws on malformed input so the editor surfaces load failures rather than silently
 * running on a half-formed rink.
 */
export function deserializeRink(json: string): RinkModel {
  const raw = JSON.parse(json) as Partial<RinkModel>;
  if (raw.schemaVersion !== RINK_MODEL_SCHEMA_VERSION) {
    throw new Error(
      `Unsupported rink schemaVersion ${raw.schemaVersion ?? '(missing)'}; expected ${RINK_MODEL_SCHEMA_VERSION}`,
    );
  }
  const b = raw.bounds;
  if (
    !b ||
    typeof b.left !== 'number' ||
    typeof b.right !== 'number' ||
    typeof b.top !== 'number' ||
    typeof b.bottom !== 'number' ||
    typeof raw.cornerRadius !== 'number' ||
    typeof raw.boardThickness !== 'number'
  ) {
    throw new Error('Malformed rink model: missing or non-numeric geometry fields');
  }
  return {
    schemaVersion: raw.schemaVersion,
    bounds: { left: b.left, right: b.right, top: b.top, bottom: b.bottom },
    cornerRadius: raw.cornerRadius,
    boardThickness: raw.boardThickness,
  };
}
