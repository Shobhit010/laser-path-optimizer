import { Point, Vector, Mirror, Obstacle, Target, RaySegment } from './types';

const MAX_REFLECTIONS = 10;
const BOUNDARY_WIDTH = 800;
const BOUNDARY_HEIGHT = 600;

export function calculateLaserPath(
  source: { x: number; y: number; angle: number },
  mirrors: Mirror[],
  obstacles: Obstacle[],
  target: Target
): RaySegment[] {
  const segments: RaySegment[] = [];
  let currentPos: Point = { x: source.x, y: source.y };
  let currentAngle = (source.angle * Math.PI) / 180;
  let currentDir: Vector = { x: Math.cos(currentAngle), y: Math.sin(currentAngle) };

  for (let i = 0; i < MAX_REFLECTIONS; i++) {
    let closestDist = Infinity;
    let closestPoint: Point | null = null;
    let hitType: RaySegment['hitType'] = 'boundary';
    let normal: Vector | null = null;

    // Boundary check
    const boundaryPoints = getBoundaryIntersections(currentPos, currentDir, BOUNDARY_WIDTH, BOUNDARY_HEIGHT);
    for (const p of boundaryPoints) {
      const d = dist(currentPos, p);
      if (d > 0.01 && d < closestDist) {
        closestDist = d;
        closestPoint = p;
        hitType = 'boundary';
      }
    }

    // Target check
    const targetHit = getCircleIntersection(currentPos, currentDir, target.x, target.y, target.radius);
    if (targetHit && targetHit.dist < closestDist) {
      closestDist = targetHit.dist;
      closestPoint = targetHit.point;
      hitType = 'target';
    }

    // Obstacle check
    for (const obs of obstacles) {
      const hit = getRectIntersection(currentPos, currentDir, obs);
      if (hit && hit.dist < closestDist) {
        closestDist = hit.dist;
        closestPoint = hit.point;
        hitType = 'obstacle';
      }
    }

    // Mirror check
    for (const mirror of mirrors) {
      const hit = getMirrorIntersection(currentPos, currentDir, mirror);
      if (hit && hit.dist < closestDist) {
        closestDist = hit.dist;
        closestPoint = hit.point;
        hitType = 'mirror';
        normal = hit.normal;
      }
    }

    if (closestPoint) {
      segments.push({ start: { ...currentPos }, end: { ...closestPoint }, hitType });
      
      if (hitType === 'mirror' && normal) {
        // Reflect
        const dot = currentDir.x * normal.x + currentDir.y * normal.y;
        currentDir = {
          x: currentDir.x - 2 * dot * normal.x,
          y: currentDir.y - 2 * dot * normal.y
        };
        currentPos = { ...closestPoint };
      } else {
        // Stop
        break;
      }
    } else {
      break;
    }
  }

  return segments;
}

function dist(p1: Point, p2: Point) {
  return Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
}

function getBoundaryIntersections(pos: Point, dir: Vector, w: number, h: number): Point[] {
  const points: Point[] = [];
  if (dir.x !== 0) {
    const tLeft = (0 - pos.x) / dir.x;
    if (tLeft > 0) points.push({ x: 0, y: pos.y + tLeft * dir.y });
    const tRight = (w - pos.x) / dir.x;
    if (tRight > 0) points.push({ x: w, y: pos.y + tRight * dir.y });
  }
  if (dir.y !== 0) {
    const tTop = (0 - pos.y) / dir.y;
    if (tTop > 0) points.push({ x: pos.x + tTop * dir.x, y: 0 });
    const tBottom = (h - pos.y) / dir.y;
    if (tBottom > 0) points.push({ x: pos.x + tBottom * dir.x, y: h });
  }
  return points.filter(p => p.x >= -0.1 && p.x <= w + 0.1 && p.y >= -0.1 && p.y <= h + 0.1);
}

function getCircleIntersection(pos: Point, dir: Vector, cx: number, cy: number, r: number) {
  const dx = pos.x - cx;
  const dy = pos.y - cy;
  const a = dir.x * dir.x + dir.y * dir.y;
  const b = 2 * (dir.x * dx + dir.y * dy);
  const c = dx * dx + dy * dy - r * r;
  const det = b * b - 4 * a * c;

  if (det < 0) return null;
  const t1 = (-b - Math.sqrt(det)) / (2 * a);
  if (t1 > 0.1) {
    return { dist: t1, point: { x: pos.x + t1 * dir.x, y: pos.y + t1 * dir.y } };
  }
  return null;
}

function getRectIntersection(pos: Point, dir: Vector, rect: Obstacle) {
  const lines = [
    { p1: { x: rect.x, y: rect.y }, p2: { x: rect.x + rect.width, y: rect.y } },
    { p1: { x: rect.x + rect.width, y: rect.y }, p2: { x: rect.x + rect.width, y: rect.y + rect.height } },
    { p1: { x: rect.x + rect.width, y: rect.y + rect.height }, p2: { x: rect.x, y: rect.y + rect.height } },
    { p1: { x: rect.x, y: rect.y + rect.height }, p2: { x: rect.x, y: rect.y } }
  ];

  let closest = null;
  for (const line of lines) {
    const hit = getLineIntersection(pos, dir, line.p1, line.p2);
    if (hit && (!closest || hit.dist < closest.dist)) {
      closest = hit;
    }
  }
  return closest;
}

function getMirrorIntersection(pos: Point, dir: Vector, mirror: Mirror) {
  const angle = (mirror.angle * Math.PI) / 180;
  const halfLen = mirror.length / 2;
  const p1 = {
    x: mirror.x - Math.cos(angle) * halfLen,
    y: mirror.y - Math.sin(angle) * halfLen
  };
  const p2 = {
    x: mirror.x + Math.cos(angle) * halfLen,
    y: mirror.y + Math.sin(angle) * halfLen
  };

  const hit = getLineIntersection(pos, dir, p1, p2);
  if (hit) {
    // Normal is perpendicular to mirror
    const normal = { x: -Math.sin(angle), y: Math.cos(angle) };
    // Ensure normal points against incoming ray
    if (dir.x * normal.x + dir.y * normal.y > 0) {
      normal.x *= -1;
      normal.y *= -1;
    }
    return { ...hit, normal };
  }
  return null;
}

function getLineIntersection(pos: Point, dir: Vector, p1: Point, p2: Point) {
  const x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y;
  const x3 = pos.x, y3 = pos.y, x4 = pos.x + dir.x, y4 = pos.y + dir.y;

  const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (den === 0) return null;

  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;

  if (t >= 0 && t <= 1 && u > 0.1) {
    return { dist: u, point: { x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1) } };
  }
  return null;
}
