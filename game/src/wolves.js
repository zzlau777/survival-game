// The wolf pack: Emberwild's night threat. Wolves slip in from the dark
// at nightfall, run the survivor down, and snap when close — but they will
// not cross firelight. A campfire's glow, a torch, or a ring of walls and
// spikes is the difference between a scare and a death.

import { CONFIG } from './config.js';
import { WORLD_W, WORLD_H, circleHitsStructure } from './world.js';
import { mulberry32 } from './random.js';

export function spawnNightPack(state) {
  const count = Math.min(CONFIG.WOLF_SPAWN_CAP, CONFIG.WOLF_SPAWN_BASE + state.dayCount - 1);
  const rand = mulberry32(CONFIG.SEED + state.dayCount * 7919);
  const pack = [];
  for (let i = 0; i < count; i++) {
    // Enter from a world edge, far from the player, and converge.
    const edge = Math.floor(rand() * 4);
    let x = 30 + rand() * (WORLD_W - 60);
    let y = 30 + rand() * (WORLD_H - 60);
    if (edge === 0) y = 34;
    if (edge === 1) y = WORLD_H - 34;
    if (edge === 2) x = 34;
    if (edge === 3) x = WORLD_W - 34;
    if (Math.hypot(x - state.player.x, y - state.player.y) < 340) {
      x = WORLD_W - x;
      y = WORLD_H - y;
    }
    pack.push({
      x,
      y,
      hp: CONFIG.WOLF_HP,
      maxHp: CONFIG.WOLF_HP,
      facing: 0,
      moving: false,
      biteCooldown: 0,
      phase: rand() * 6.28,
      knockX: 0,
      knockY: 0,
    });
  }
  return pack;
}

// Distance from a point to the nearest light's safe edge; negative means
// the point is inside the light. Wolves stop at the edge.
function lightEdgeDistance(state, x, y) {
  let best = Infinity;
  const p = state.player;
  best = Math.min(best, Math.hypot(x - p.x, y - p.y) - CONFIG.PLAYER_LIGHT_R);
  for (const s of state.world.structures) {
    if (s.kind === 'campfire') best = Math.min(best, Math.hypot(x - s.x, y - s.y) - CONFIG.CAMPFIRE_LIGHT_R);
    if (s.kind === 'torch') best = Math.min(best, Math.hypot(x - s.x, y - s.y) - CONFIG.TORCH_LIGHT_R);
  }
  return best;
}

export function updateWolves(state, dt, events) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    const toPlayer = Math.hypot(p.x - w.x, p.y - w.y);
    w.facing = Math.atan2(p.y - w.y, p.x - w.x);

    // Spike traps punish anything that stands on them.
    for (const s of state.world.structures) {
      if (s.kind === 'spikes' && Math.hypot(s.x - w.x, s.y - w.y) < 17) {
        w.hp -= CONFIG.SPIKE_DAMAGE * dt;
        events.push({ type: 'wolf-hurt' });
      }
    }

    // Movement: chase, but hold at the edge of firelight unless the
    // survivor is right there in the open with them.
    const edgeDist = lightEdgeDistance(state, w.x, w.y);
    const heldByLight = edgeDist < CONFIG.WOLF_LIGHT_FEAR && toPlayer > 44;
    w.moving = false;
    if (!heldByLight && toPlayer > 24) {
      const step = CONFIG.WOLF_SPEED * dt;
      let nx = w.x + Math.cos(w.facing) * step + w.knockX * dt;
      let ny = w.y + Math.sin(w.facing) * step + w.knockY * dt;
      if (!circleHitsStructure(nx, w.y, CONFIG.WOLF_R, state.world.structures, true)) w.x = nx;
      if (!circleHitsStructure(w.x, ny, CONFIG.WOLF_R, state.world.structures, true)) w.y = ny;
      w.moving = true;
    } else {
      w.x += w.knockX * dt;
      w.y += w.knockY * dt;
    }
    w.knockX *= Math.pow(0.001, dt);
    w.knockY *= Math.pow(0.001, dt);
    w.x = Math.max(16, Math.min(WORLD_W - 16, w.x));
    w.y = Math.max(16, Math.min(WORLD_H - 16, w.y));

    // Bite.
    if (toPlayer <= 27 && w.biteCooldown <= 0) {
      w.biteCooldown = CONFIG.WOLF_BITE_COOLDOWN;
      p.hp = Math.max(0, p.hp - CONFIG.WOLF_BITE_DAMAGE);
      p.hurtT = 0.35;
      events.push({ type: 'player-bitten' });
    }
  }
  // Deaths: a slain wolf leaves meat where it fell.
  for (let i = state.wolves.length - 1; i >= 0; i--) {
    if (state.wolves[i].hp <= 0) {
      state.drops.push({ item: 'meat', x: state.wolves[i].x, y: state.wolves[i].y });
      state.wolves.splice(i, 1);
      events.push({ type: 'wolf-slain' });
    }
  }
}

// The player's swing: an arc in the facing direction. Hits knock wolves
// back hard enough to buy breathing room.
export function swingHitsWolves(state) {
  const p = state.player;
  let hit = 0;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > CONFIG.SWING_RANGE + CONFIG.WOLF_R) continue;
    let diff = Math.atan2(w.y - p.y, w.x - p.x) - p.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > CONFIG.SWING_ARC / 2) continue;
    w.hp -= CONFIG.SWING_DAMAGE;
    w.knockX += Math.cos(p.facing) * CONFIG.SWING_KNOCKBACK;
    w.knockY += Math.sin(p.facing) * CONFIG.SWING_KNOCKBACK;
    hit += 1;
  }
  return hit;
}
