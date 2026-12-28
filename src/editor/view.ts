import type { Point } from "../sim/track/spline";

/** Which part of the world the editor shows. */
export interface View {
  x: number; // the place in the middle of the screen, in metres
  z: number;
  scale: number; // pixels per metre
}

export interface Screen {
  x: number; // pixels from the left
  y: number; // pixels from the top
}

export interface Size {
  width: number;
  height: number;
}

// With +X to the right, +Z has to point down the screen, just like y does.
// Drawing it upwards would show a mirror image of the track.
export function toScreen(point: Point, view: View, size: Size): Screen {
  return {
    x: size.width / 2 + (point.x - view.x) * view.scale,
    y: size.height / 2 + (point.z - view.z) * view.scale,
  };
}

/** The same sum backwards. */
export function toWorld(screen: Screen, view: View, size: Size): Point {
  return {
    x: view.x + (screen.x - size.width / 2) / view.scale,
    z: view.z + (screen.y - size.height / 2) / view.scale,
  };
}

/** Zooms in or out, keeping the place under the mouse where it is. */
export function zoomAt(
  mouse: Screen,
  factor: number,
  view: View,
  size: Size,
): View {
  const scale = Math.min(Math.max(view.scale * factor, 0.05), 20);
  const before = toWorld(mouse, view, size);
  const after = toWorld(mouse, { ...view, scale }, size);
  return {
    x: view.x + before.x - after.x,
    z: view.z + before.z - after.z,
    scale,
  };
}

/** A view that fits all the points, with some space around them. */
export function fitView(points: Point[], size: Size, margin: number): View {
  const xs = points.map(({ x }) => x);
  const zs = points.map(({ z }) => z);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minZ, maxZ] = [Math.min(...zs), Math.max(...zs)];
  const roomX = Math.max(size.width - 2 * margin, 1);
  const roomY = Math.max(size.height - 2 * margin, 1);
  return {
    x: (minX + maxX) / 2,
    z: (minZ + maxZ) / 2,
    scale: Math.min(roomX / (maxX - minX || 1), roomY / (maxZ - minZ || 1)),
  };
}

/** The number of the point under the mouse, or -1 if none is close enough. */
export function pointAt(
  mouse: Screen,
  points: Point[],
  view: View,
  size: Size,
  reach: number, // pixels, so that it feels the same at any zoom
): number {
  let nearest = -1;
  let smallest = reach;
  points.forEach((point, i) => {
    const { x, y } = toScreen(point, view, size);
    const gap = Math.hypot(x - mouse.x, y - mouse.y);
    if (gap <= smallest) {
      smallest = gap;
      nearest = i;
    }
  });
  return nearest;
}
