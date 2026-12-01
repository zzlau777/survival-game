// World generation: a seeded meadow of grass and dirt tiles, groves of
// pines and oaks, berry bushes, mushroom patches and boulders, spread far
// enough apart that gathering means walking. Structures the player builds
// live here too, because walls are part of the world's collision.

import { CONFIG, RESOURCE_TYPES } from './config.js';
import { mulberry32, randRange, randPick } from './random.js';

const GRASS_TILES = ['tile_0000.png', 'tile_0001.png', 'tile_0002.png'];
const DIRT_TILES = ['tile_0040.png', 'tile_0041.png', 'tile_0042.png'];
const TUFT_TILES = ['tile_0017.png', 'tile_0018.png', 'tile_0009.png'];

export const WORLD_W = CONFIG.WORLD_TILES_X * CONFIG.TILE;
export const WORLD_H = CONFIG.WORLD_TILES_Y * CONFIG.TILE;

export function generateWorld(seed) {
  const rand = mulberry32(seed);
  const tiles = [];
  for (let ty = 0; ty < CONFIG.WORLD_TILES_Y; ty++) {
    const row = [];
    for (let tx = 0; tx < CONFIG.WORLD_TILES_X; tx++) {
      // Dirt gathers in blotches: a coarse noise cell decides the patch.
      const blotch = Math.sin(tx * 0.32 + seed * 0.001) + Math.cos(ty * 0.41 - tx * 0.13);
      const isDirt = blotch > 1.25 && rand() > 0.35;
      row.push({
        name: isDirt ? randPick(rand, DIRT_TILES) : randPick(rand, GRASS_TILES),
        tuft: !isDirt && rand() < 0.09 ? randPick(rand, TUFT_TILES) : null,
      });
    }
    tiles.push(row);
  }

  const nodes = [];
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  function scatter(type, count, minGap) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 60) {
      guard += 1;
      const x = randRange(rand, 50, WORLD_W - 50);
      const y = randRange(rand, 50, WORLD_H - 50);
      if (Math.hypot(x - cx, y - cy) < 90) continue; // keep spawn clear
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < minGap)) continue;
      nodes.push({ type, x, y, hp: RESOURCE_TYPES[type].hp, respawnT: 0, sway: rand() * 6.28 });
      placed += 1;
    }
  }
  scatter('pine', 34, 64);
  scatter('oak', 26, 64);
  scatter('autumn', 14, 70);
  scatter('rock', 26, 58);
  scatter('berry_bush', 22, 52);
  scatter('mushroom_patch', 16, 52);

  return { tiles, nodes, structures: [] };
}

// Structures are axis-aligned blocks (walls block movement; a campfire is
// small enough to stand beside). Returns the rect a structure occupies.
export function structureRect(s) {
  if (s.kind === 'wall') return { x: s.x - 20, y: s.y - 9, w: 40, h: 18 };
  if (s.kind === 'campfire') return { x: s.x - 11, y: s.y - 8, w: 22, h: 16 };
  if (s.kind === 'torch') return { x: s.x - 4, y: s.y - 4, w: 8, h: 8 };
  return { x: s.x - 14, y: s.y - 10, w: 28, h: 20 }; // spikes: walkable, hurts wolves
}

export function circleHitsStructure(x, y, r, structures, onlyBlocking) {
  for (const s of structures) {
    if (s.kind === 'spikes') continue;
    if (onlyBlocking && s.kind === 'torch') continue;
    const rect = structureRect(s);
    const nx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(y, rect.y + rect.h));
    if (Math.hypot(x - nx, y - ny) < r) return s;
  }
  return null;
}
