// Emberwild — game state, the day/night cycle, gathering, combat glue and
// the main loop. The world is safe-ish by day: gather wood, stone and
// food, and spend them on fire and walls before the light goes. At night
// the pack comes, hunger bites twice as fast, and only firelight, walls
// and spikes stand between the survivor and the dark.

import { CONFIG, RESOURCE_TYPES, FOODS } from './config.js';
import { generateWorld, WORLD_W, WORLD_H } from './world.js';
import { createPlayer, updatePlayer, eatBestFood } from './player.js';
import { spawnNightPack, updateWolves, swingHitsWolves } from './wolves.js';
import { createInventory, addItem, craft } from './crafting.js';
import { loadSprites, spritesReady } from './sprites.js';
import { render } from './render.js';
import { sfx } from './audio.js';
import { stageScreenshotScene } from './screenshot-scenes.js';

export function createState() {
  const world = generateWorld(CONFIG.SEED);
  return {
    time: 0,
    phase: 'day',
    phaseT: 0,
    dayCount: 1,
    raining: false,
    rainDrops: [],
    world,
    player: createPlayer(WORLD_W / 2, WORLD_H / 2),
    inventory: createInventory(),
    wolves: [],
    drops: [],
    floaters: [],
    keys: Object.create(null),
    camera: { x: 0, y: 0 },
    message: '',
    messageT: 0,
    gatherTarget: null,
    gatherTickT: 0,
    started: false,
    dead: false,
  };
}

function say(state, msg) {
  state.message = msg;
  state.messageT = 3.2;
}

function addFloater(state, x, y, text) {
  state.floaters.push({ x, y, text, t: 0 });
}

function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestD = CONFIG.GATHER_RANGE;
  for (const n of state.world.nodes) {
    if (n.respawnT > 0) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

function gatherStep(state, dt) {
  const node = state.gatherTarget;
  if (!node) return;
  state.gatherTickT -= dt;
  if (state.gatherTickT <= 0) {
    state.gatherTickT = 0.28;
    sfx.gatherTick();
  }
  node.hp -= CONFIG.GATHER_RATE * dt;
  if (node.hp > 0) return;
  const def = RESOURCE_TYPES[node.type];
  for (const [item, n] of Object.entries(def.yields)) {
    addItem(state, item, n);
    addFloater(state, node.x, node.y - 18, `+${n} ${item}`);
  }
  sfx.pickup();
  if (def.respawn > 0) {
    node.respawnT = def.respawn;
    node.hp = def.hp;
  } else {
    state.world.nodes.splice(state.world.nodes.indexOf(node), 1);
  }
  state.gatherTarget = null;
}

function pickupDrops(state) {
  const p = state.player;
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const d = state.drops[i];
    if (Math.hypot(d.x - p.x, d.y - p.y) < 24) {
      addItem(state, d.item, 1);
      addFloater(state, p.x, p.y - 20, `+1 ${d.item}`);
      sfx.pickup();
      state.drops.splice(i, 1);
    }
  }
}

function advancePhase(state) {
  state.phaseT = 0;
  if (state.phase === 'day') {
    state.phase = 'night';
    state.wolves = spawnNightPack(state);
    say(state, 'Night falls — the pack is hunting. Stay by the fire.');
    sfx.nightfall();
  } else {
    state.phase = 'day';
    state.dayCount += 1;
    state.wolves = [];
    state.raining = Math.random() < CONFIG.RAIN_CHANCE;
    say(state, state.raining ? `Day ${state.dayCount} — rain rolls in.` : `Day ${state.dayCount} — you made it through the night.`);
  }
}

export function update(state, dt) {
  if (!state.started || state.dead) return;
  state.time += dt;
  const events = [];

  state.phaseT += dt;
  const phaseLen = state.phase === 'day' ? CONFIG.DAY_SECONDS : CONFIG.NIGHT_SECONDS;
  if (state.phaseT >= phaseLen) advancePhase(state);

  updatePlayer(state, dt);
  state.gatherTarget = nearestNode(state);
  if (state.keys['e']) gatherStep(state, dt);
  if (state.wolves.length > 0) updateWolves(state, dt, events);
  pickupDrops(state);

  for (const e of events) {
    if (e.type === 'player-bitten') sfx.bitten();
    if (e.type === 'wolf-slain') sfx.wolfSlain();
  }

  for (const n of state.world.nodes) if (n.respawnT > 0) n.respawnT -= dt;
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    state.floaters[i].t += dt;
    if (state.floaters[i].t > 1.1) state.floaters.splice(i, 1);
  }
  if (state.messageT > 0) state.messageT -= dt;

  // Rain streaks recycle through the view.
  if (state.raining) {
    if (state.rainDrops.length < 90) {
      state.rainDrops.push({ x: Math.random() * CONFIG.VIEW_W, y: -12, speed: 520 + Math.random() * 160 });
    }
    for (const drop of state.rainDrops) {
      drop.y += drop.speed * dt;
      drop.x -= 60 * dt;
      if (drop.y > CONFIG.VIEW_H) {
        drop.y = -12;
        drop.x = Math.random() * (CONFIG.VIEW_W + 60);
      }
    }
  } else {
    state.rainDrops.length = 0;
  }

  // Camera follows, clamped to the world.
  const p = state.player;
  state.camera.x = Math.max(0, Math.min(WORLD_W - CONFIG.VIEW_W, p.x - CONFIG.VIEW_W / 2));
  state.camera.y = Math.max(0, Math.min(WORLD_H - CONFIG.VIEW_H, p.y - CONFIG.VIEW_H / 2));

  if (p.hp <= 0 && !state.dead) {
    state.dead = true;
    say(state, '');
  }
}

function trySwing(state) {
  const p = state.player;
  if (p.swingCooldown > 0) return;
  p.swingCooldown = CONFIG.SWING_COOLDOWN;
  p.swingT = 0;
  if (swingHitsWolves(state) > 0) sfx.swingHit();
}

function tryEat(state) {
  const eaten = eatBestFood(state);
  if (eaten) {
    say(state, `Ate ${FOODS[eaten].label} (+${FOODS[eaten].hunger} hunger)`);
    sfx.eat();
  } else if (state.player.hunger >= CONFIG.HUNGER_MAX) {
    say(state, 'Too full to eat.');
  } else {
    say(state, 'Nothing to eat — gather berries, mushrooms, or hunt.');
  }
}

function tryCraft(state, recipeId) {
  const built = craft(state, recipeId);
  if (built) {
    say(state, `Built: ${built.kind === 'campfire' ? 'Campfire — warmth and light' : built.kind}`);
    sfx.craft();
  } else {
    say(state, 'Cannot build that here — missing materials or no room.');
  }
}

export function bindInput(state, target) {
  const recipeByKey = { 1: 'campfire', 2: 'wall', 3: 'torch', 4: 'spikes' };
  target.addEventListener('keydown', (e) => {
    const k = String(e.key).toLowerCase();
    if (!state.started) {
      state.started = true;
      sfx.unlock();
    }
    if (state.dead) {
      if (k === 'enter') Object.assign(state, createState(), { started: true });
      return;
    }
    state.keys[k] = true;
    if (k === ' ') {
      trySwing(state);
      e.preventDefault();
    }
    if (k === 'q') tryEat(state);
    if (recipeByKey[k]) tryCraft(state, recipeByKey[k]);
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  });
  target.addEventListener('keyup', (e) => {
    state.keys[String(e.key).toLowerCase()] = false;
  });
  target.addEventListener('mousedown', () => {
    if (!state.started) {
      state.started = true;
      sfx.unlock();
    }
  });
}

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const state = createState();
  bindInput(state, window);
  const params = new URLSearchParams(window.location.search);
  if (params.has('scene')) stageScreenshotScene(state, params.get('scene'));
  window.Emberwild = { state, update, createState };
  let last = null;
  function frame(ts) {
    if (last === null) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    if (spritesReady()) {
      update(state, dt);
      render(ctx, state);
    }
    window.requestAnimationFrame(frame);
  }
  loadSprites(() => {});
  window.requestAnimationFrame(frame);
}

const canvas = document.getElementById('game');
if (canvas) startGame(canvas);
