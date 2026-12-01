// Screenshot scene staging (maker tooling): ?scene=<name> sets up a real
// game state — time of day, inventory, builds, wolves — and the ordinary
// loop renders it. Nothing here draws anything itself; the screenshots
// are the game's own rendering of a staged moment.

import { CONFIG, RESOURCE_TYPES } from './config.js';

function setInventory(state, items) {
  for (const [item, n] of Object.entries(items)) state.inventory[item] = n;
}

function placePlayer(state, x, y, facing) {
  state.player.x = x;
  state.player.y = y;
  state.player.facing = facing;
}

function addStructure(state, kind, x, y) {
  state.world.structures.push({ kind, x, y });
}

function addWolf(state, x, y, hp) {
  state.wolves.push({
    x,
    y,
    hp: hp ?? CONFIG.WOLF_HP,
    maxHp: CONFIG.WOLF_HP,
    facing: Math.PI,
    moving: true,
    biteCooldown: 0,
    phase: x * 0.13 + y * 0.07,
    knockX: 0,
    knockY: 0,
  });
}

function findNode(state, type, nearX, nearY) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (n.type !== type) continue;
    const d = Math.hypot(n.x - nearX, n.y - nearY);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

const SCENES = {
  // Cover: mid-morning gathering — the survivor mid-swing at a pine, the
  // gather ring half done, a floater just popped, bag already holding
  // wood, stone and berries.
  gather(state) {
    const pine = findNode(state, 'pine', state.player.x, state.player.y);
    placePlayer(state, pine.x - 26, pine.y + 8, 0.2);
    pine.hp = RESOURCE_TYPES.pine.hp * 0.45;
    state.gatherTarget = pine;
    setInventory(state, { wood: 4, stone: 2, berry: 3 });
    state.phaseT = 16;
    state.floaters.push({ x: pine.x - 60, y: pine.y - 14, text: '+3 wood', t: 0.15 });
  },

  // Dusk: the day's work spent — campfire lit in front, a wall going up,
  // torch planted, the sky already going orange-dark. The survivor has
  // cleared the campsite, so nearby nodes are removed for a clean shot.
  build(state) {
    const p = state.player;
    placePlayer(state, p.x, p.y, Math.PI / 2);
    state.world.nodes = state.world.nodes.filter((n) => Math.hypot(n.x - p.x, n.y - p.y) > 105);
    addStructure(state, 'campfire', p.x + 6, p.y + 46);
    addStructure(state, 'wall', p.x - 52, p.y + 52);
    addStructure(state, 'wall', p.x + 58, p.y + 50);
    addStructure(state, 'torch', p.x - 34, p.y + 18);
    setInventory(state, { wood: 5, stone: 3, berry: 2, mushroom: 1 });
    state.phaseT = CONFIG.DAY_SECONDS - 5;
    state.message = 'Built: Campfire — warmth and light';
    state.messageT = 99;
  },

  // Night at the fire: darkness everywhere except the firelight, the
  // warmth ring drawn, the survivor mending inside it while a wolf
  // paces at the edge of the light.
  fire(state) {
    const p = state.player;
    placePlayer(state, p.x, p.y, -0.6);
    addStructure(state, 'campfire', p.x + 30, p.y + 26);
    addStructure(state, 'wall', p.x - 44, p.y + 44);
    addStructure(state, 'wall', p.x + 66, p.y + 40);
    addStructure(state, 'spikes', p.x + 30, p.y + 74);
    addStructure(state, 'torch', p.x - 58, p.y - 6);
    setInventory(state, { wood: 6, stone: 4, berry: 2, mushroom: 2, meat: 1 });
    state.phase = 'night';
    state.phaseT = 11;
    state.player.hp = 86;
    state.player.hunger = 64;
    addWolf(state, p.x + 205, p.y + 96);
    state.message = 'The fire holds them back';
    state.messageT = 99;
  },

  // Night attack: caught away from the fire with only a torch planted,
  // the pack closing in, one wolf already bloodied by a swing.
  wolves(state) {
    const p = state.player;
    placePlayer(state, p.x, p.y, 0.5);
    addStructure(state, 'torch', p.x - 66, p.y + 30);
    setInventory(state, { wood: 2, stone: 1, berry: 1, meat: 1 });
    state.phase = 'night';
    state.phaseT = 15;
    state.dayCount = 2;
    state.player.hp = 62;
    state.player.hunger = 35;
    state.player.swingT = 0.05;
    addWolf(state, p.x + 74, p.y + 30, 18);
    addWolf(state, p.x + 168, p.y - 42);
    addWolf(state, p.x - 150, p.y + 88);
    addWolf(state, p.x + 40, p.y - 128);
    state.message = 'The pack! Stay in the light!';
    state.messageT = 99;
  },
};

export function stageScreenshotScene(state, name) {
  const scene = SCENES[name];
  if (!scene) return;
  state.started = true;
  scene(state);
  const p = state.player;
  state.camera.x = Math.max(0, Math.min(CONFIG.WORLD_TILES_X * CONFIG.TILE - CONFIG.VIEW_W, p.x - CONFIG.VIEW_W / 2));
  state.camera.y = Math.max(0, Math.min(CONFIG.WORLD_TILES_Y * CONFIG.TILE - CONFIG.VIEW_H, p.y - CONFIG.VIEW_H / 2));
}
