import { Level } from './types';

export const LEVELS: Level[] = [
  {
    id: 1,
    name: "The First Reflection",
    source: { x: 100, y: 300, angle: 0 },
    target: { x: 700, y: 100, radius: 20 },
    obstacles: [],
    fixedMirrors: [],
    maxMirrors: 5,
    optimalMirrors: 1
  },
  {
    id: 2,
    name: "Zig-Zag",
    source: { x: 100, y: 100, angle: 0 },
    target: { x: 100, y: 500, radius: 20 },
    obstacles: [
      { id: 'obs1', x: 300, y: 0, width: 50, height: 400 },
      { id: 'obs2', x: 500, y: 200, width: 50, height: 400 }
    ],
    fixedMirrors: [],
    maxMirrors: 5,
    optimalMirrors: 3
  },
  {
    id: 3,
    name: "The Prism",
    source: { x: 400, y: 50, angle: 90 },
    target: { x: 400, y: 550, radius: 20 },
    obstacles: [
      { id: 'obs1', x: 350, y: 250, width: 100, height: 100 }
    ],
    fixedMirrors: [],
    maxMirrors: 6,
    optimalMirrors: 4
  }
];
