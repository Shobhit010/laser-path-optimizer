export interface Point {
  x: number;
  y: number;
}

export interface Vector {
  x: number;
  y: number;
}

export interface Mirror {
  id: string;
  x: number;
  y: number;
  angle: number; // in degrees
  length: number;
  isFixed?: boolean;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Target {
  x: number;
  y: number;
  radius: number;
}

export interface Source {
  x: number;
  y: number;
  angle: number; // in degrees
}

export interface Level {
  id: number;
  name: string;
  source: Source;
  target: Target;
  obstacles: Obstacle[];
  fixedMirrors: Mirror[];
  maxMirrors: number;
  optimalMirrors: number;
}

export interface RaySegment {
  start: Point;
  end: Point;
  hitType: 'none' | 'mirror' | 'obstacle' | 'target' | 'boundary';
}
