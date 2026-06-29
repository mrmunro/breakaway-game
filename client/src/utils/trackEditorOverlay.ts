/**
 * Dev-only track editor: draggable control-point handles on the canvas for the player rails.
 *
 * Renders each rail as a sampled polyline plus a draggable dot per editable point (anchors in cyan,
 * bezier control points in pink, with a tether to their anchors). Dragging a dot writes the edited
 * layout to `activeTracks`; GameScene rebuilds the paths and re-seats the skaters in response, and
 * this overlay redraws via its own subscription. This handle system is the reusable foundation for
 * placing spawns / bumpers / props later.
 *
 * Built only under import.meta.env.DEV; returns a dispose function for scene shutdown.
 */
import * as Phaser from 'phaser';
import {
  getActiveTracks,
  setActiveTracks,
  subscribeActiveTracks,
} from '../game/activeTracks';
import { listTrackHandles, moveTrackHandle, type TrackHandleRef } from '../game/trackModel';
import { pathFromTrackDef } from '../game/phase1Tracks';

const DEPTH_RAIL = 470;
const DEPTH_HANDLE = 471;
const HANDLE_RADIUS = 6;
const ANCHOR_COLOR = 0x46e0ff;
const CONTROL_COLOR = 0xff5ca8;
const RAIL_COLOR = 0x9b8cff;
const TETHER_COLOR = 0xff5ca8;

export function initTrackEditorOverlay(scene: Phaser.Scene): () => void {
  if (!import.meta.env.DEV) return () => {};

  const rail = scene.add.graphics().setDepth(DEPTH_RAIL);
  let dots: Phaser.GameObjects.Arc[] = [];

  const drawRails = (): void => {
    rail.clear();
    for (const track of getActiveTracks()) {
      const path = pathFromTrackDef(track);
      const pts = path.getPoints(48);
      rail.lineStyle(2, RAIL_COLOR, 0.9);
      rail.beginPath();
      pts.forEach((p, i) => (i === 0 ? rail.moveTo(p.x, p.y) : rail.lineTo(p.x, p.y)));
      rail.strokePath();

      // Tether each quadratic control point to its anchors so the bend is legible.
      let prev = track.start;
      rail.lineStyle(1, TETHER_COLOR, 0.5);
      for (const seg of track.segments) {
        if (seg.type === 'quadraticBezier') {
          rail.lineBetween(prev.x, prev.y, seg.control.x, seg.control.y);
          rail.lineBetween(seg.to.x, seg.to.y, seg.control.x, seg.control.y);
        }
        prev = seg.to;
      }
    }
  };

  const buildHandles = (): void => {
    dots.forEach((d) => d.destroy());
    dots = listTrackHandles(getActiveTracks()).map((h) => {
      const color = h.role === 'control' ? CONTROL_COLOR : ANCHOR_COLOR;
      const dot = scene.add.circle(h.point.x, h.point.y, HANDLE_RADIUS, color, 1).setDepth(DEPTH_HANDLE);
      dot.setStrokeStyle(2, 0x0b0814, 1);
      dot.setData('ref', h.ref);
      dot.setInteractive(new Phaser.Geom.Circle(0, 0, HANDLE_RADIUS + 4), Phaser.Geom.Circle.Contains);
      scene.input.setDraggable(dot);
      dot.on('drag', (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
        const ref = dot.getData('ref') as TrackHandleRef;
        setActiveTracks(moveTrackHandle(getActiveTracks(), ref, { x: dragX, y: dragY }));
      });
      return dot;
    });
  };

  const repositionHandles = (): void => {
    const handles = listTrackHandles(getActiveTracks());
    handles.forEach((h, i) => dots[i]?.setPosition(h.point.x, h.point.y));
  };

  drawRails();
  buildHandles();
  const unsubscribe = subscribeActiveTracks(() => {
    drawRails();
    repositionHandles();
  });

  return () => {
    unsubscribe();
    dots.forEach((d) => d.destroy());
    rail.destroy();
  };
}
