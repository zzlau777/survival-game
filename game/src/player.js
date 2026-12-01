// The survivor: position, facing, health and hunger, and the survival
// rules that move them — hunger drains, starvation bites, a full belly and
// daylight mend, and a campfire's warmth holds the night off.

import { CONFIG, FOODS } from './config.js';
import { WORLD_W, WORLD_H, circleHitsStructure } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    hp: CONFIG.HP_MAX,
    hunger: CONFIG.HUNGER_MAX,
    facing: -Math.PI / 2,
    moving: false,
    swingT: 0, // seconds since the last swing started
    swingCooldown: 0,
    hurtT: 0, // red flash timer after taking damage
    warm: false, // inside campfire warmth this frame
  };
}

export function updatePlayer(state, dt) {
  const p = state.player;
  const keys = state.keys;
  let dx = 0;
  let dy = 0;
  if (keys['w'] || keys['arrowup']) dy -= 1;
  if (keys['s'] || keys['arrowdown']) dy += 1;
  if (keys['a'] || keys['arrowleft']) dx -= 1;
  if (keys['d'] || keys['arrowright']) dx += 1;
  p.moving = dx !== 0 || dy !== 0;
  if (p.moving) {
    const len = Math.hypot(dx, dy);
    p.facing = Math.atan2(dy, dx);
    const step = CONFIG.PLAYER_SPEED * dt;
    const nx = p.x + (dx / len) * step;
    const ny = p.y + (dy / len) * step;
    if (!circleHitsStructure(nx, p.y, CONFIG.PLAYER_R, state.world.structures, false)) p.x = nx;
    if (!circleHitsStructure(p.x, ny, CONFIG.PLAYER_R, state.world.structures, false)) p.y = ny;
    p.x = Math.max(CONFIG.PLAYER_R, Math.min(WORLD_W - CONFIG.PLAYER_R, p.x));
    p.y = Math.max(CONFIG.PLAYER_R, Math.min(WORLD_H - CONFIG.PLAYER_R, p.y));
  }

  // Warmth: near a lit campfire at night the cold and hunger hold off.
  p.warm =
    state.phase === 'night' &&
    state.world.structures.some(
      (s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < CONFIG.CAMPFIRE_WARMTH_R,
    );

  const drain = state.phase === 'night' ? CONFIG.HUNGER_DRAIN_NIGHT : CONFIG.HUNGER_DRAIN_DAY;
  if (!p.warm) p.hunger = Math.max(0, p.hunger - drain * dt * (state.raining ? 1.15 : 1));
  if (p.hunger <= 0) {
    p.hp = Math.max(0, p.hp - CONFIG.STARVE_HP_DRAIN * dt);
  } else if (p.warm) {
    p.hp = Math.min(CONFIG.HP_MAX, p.hp + 2.5 * dt);
  } else if (state.phase === 'day' && p.hunger > CONFIG.REGEN_HUNGER_THRESHOLD) {
    p.hp = Math.min(CONFIG.HP_MAX, p.hp + CONFIG.REGEN_RATE * dt);
  }

  if (p.swingCooldown > 0) p.swingCooldown -= dt;
  p.swingT += dt;
  if (p.hurtT > 0) p.hurtT -= dt;
}

// Eat the best food carried. Returns the food key eaten, or null.
export function eatBestFood(state) {
  const p = state.player;
  if (p.hunger >= CONFIG.HUNGER_MAX) return null;
  for (const key of Object.keys(FOODS)) {
    if ((state.inventory[key] || 0) > 0) {
      state.inventory[key] -= 1;
      p.hunger = Math.min(CONFIG.HUNGER_MAX, p.hunger + FOODS[key].hunger);
      return key;
    }
  }
  return null;
}
