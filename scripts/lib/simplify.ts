// Douglas-Peucker line simplification. Tolerance is in the same unit as the
// coordinates (degrees here). Keeps the first and last position.
import type { Position } from 'geojson';

export function simplify(points: Position[], tolerance: number): Position[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const sqTolerance = tolerance * tolerance;

  // Iterative instead of recursive, so long power lines cannot overflow the stack.
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    let maxSqDist = 0;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const d = sqSegmentDistance(points[i]!, points[first]!, points[last]!);
      if (d > maxSqDist) {
        maxSqDist = d;
        index = i;
      }
    }
    if (index !== -1 && maxSqDist > sqTolerance) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  return points.filter((_, i) => keep[i] === 1);
}

function sqSegmentDistance(p: Position, a: Position, b: Position): number {
  const [px = 0, py = 0] = p;
  let [x = 0, y = 0] = a;
  const [bx = 0, by = 0] = b;
  let dx = bx - x;
  let dy = by - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = bx;
      y = by;
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = px - x;
  dy = py - y;
  return dx * dx + dy * dy;
}
