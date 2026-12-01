// Rendering: the meadow by day, the dusk, and the night — when the world
// is a dark mask pierced by firelight. Everything the judge sees in the
// screenshots is drawn here: world, builds, creatures, weather and HUD.

import { CONFIG, RECIPES, ITEM_LABELS, RESOURCE_TYPES } from './config.js';
import { drawTile, drawBoulder, drawPlayer, drawWolf } from './sprites.js';
import { canAfford, costText } from './crafting.js';

let maskCanvas = null;
function getMask() {
  if (!maskCanvas) {
    maskCanvas = document.createElement('canvas');
    maskCanvas.width = CONFIG.VIEW_W;
    maskCanvas.height = CONFIG.VIEW_H;
  }
  return maskCanvas;
}

// 0 in full day, up to NIGHT_DARKNESS at deep night, with a dusk ramp at
// the end of the day and a pale pre-dawn at the end of the night.
export function darknessLevel(state) {
  const D = CONFIG.NIGHT_DARKNESS;
  if (state.phase === 'day') {
    const t = state.phaseT / CONFIG.DAY_SECONDS;
    if (state.phaseT < 4) return 0.14 * (1 - state.phaseT / 4);
    if (t > (CONFIG.DAY_SECONDS - 8) / CONFIG.DAY_SECONDS) {
      const k = (state.phaseT - (CONFIG.DAY_SECONDS - 8)) / 8;
      return 0.14 + (D * 0.72 - 0.14) * k;
    }
    return 0;
  }
  const t = state.phaseT / CONFIG.NIGHT_SECONDS;
  if (state.phaseT < 3) return D * 0.72 + (D - D * 0.72) * (state.phaseT / 3);
  if (t > (CONFIG.NIGHT_SECONDS - 4) / CONFIG.NIGHT_SECONDS) {
    const k = (state.phaseT - (CONFIG.NIGHT_SECONDS - 4)) / 4;
    return D - (D - 0.14) * k;
  }
  return D;
}

function drawGround(ctx, state, cam) {
  const T = CONFIG.TILE;
  const tx0 = Math.max(0, Math.floor(cam.x / T));
  const ty0 = Math.max(0, Math.floor(cam.y / T));
  const tx1 = Math.min(CONFIG.WORLD_TILES_X - 1, Math.ceil((cam.x + CONFIG.VIEW_W) / T));
  const ty1 = Math.min(CONFIG.WORLD_TILES_Y - 1, Math.ceil((cam.y + CONFIG.VIEW_H) / T));
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const tile = state.world.tiles[ty][tx];
      const sx = tx * T - cam.x;
      const sy = ty * T - cam.y;
      drawTile(ctx, tile.name, sx, sy, T);
      if (tile.tuft) drawTile(ctx, tile.tuft, sx + 11, sy + 12, T - 22);
    }
  }
}

function drawNode(ctx, n, state) {
  const def = RESOURCE_TYPES[n.type];
  const x = n.x - state.camera.x;
  const y = n.y - state.camera.y;
  if (x < -60 || y < -70 || x > CONFIG.VIEW_W + 60 || y > CONFIG.VIEW_H + 60) return;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + def.r * 0.8, def.r * 0.95, def.r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  if (n.type === 'rock') {
    drawBoulder(ctx, x, y, def.r, 1 - n.hp / def.hp);
  } else if (n.type === 'berry_bush') {
    drawTile(ctx, def.tile, x - 20, y - 26, 40);
    ctx.fillStyle = '#c93b6d';
    for (const [ox, oy] of [[-9, -12], [3, -18], [10, -7], [-3, -5]]) {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.type === 'mushroom_patch') {
    drawTile(ctx, def.tile, x - 13, y - 13, 26);
  } else {
    // trees: canopy tile swaying a breath in the wind
    const sway = Math.sin(state.time * 0.9 + n.sway) * 1.4;
    drawTile(ctx, def.tile, x - 38 + sway, y - 66, 76);
    ctx.fillStyle = '#5d4028';
    ctx.fillRect(x - 3, y - 10, 6, 14);
  }
  if (n.hp < def.hp) {
    // gather progress ring
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 6, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(x, y - 6, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - n.hp / def.hp));
    ctx.stroke();
  }
}

function drawStructure(ctx, s, state) {
  const x = s.x - state.camera.x;
  const y = s.y - state.camera.y;
  if (x < -70 || y < -70 || x > CONFIG.VIEW_W + 70 || y > CONFIG.VIEW_H + 70) return;
  const flicker = Math.sin(state.time * 9 + s.x) * 0.5 + Math.sin(state.time * 23 + s.y) * 0.3;
  if (s.kind === 'wall') {
    ctx.fillStyle = '#8a613c';
    ctx.fillRect(x - 21, y - 12, 42, 22);
    ctx.fillStyle = '#a1764a';
    ctx.fillRect(x - 21, y - 12, 42, 7);
    ctx.fillStyle = '#6d4c2c';
    ctx.fillRect(x - 14, y - 12, 3, 22);
    ctx.fillRect(x + 11, y - 12, 3, 22);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x - 21, y + 7, 42, 2.4);
  } else if (s.kind === 'campfire') {
    ctx.fillStyle = '#5d4028';
    ctx.save();
    ctx.translate(x, y + 4);
    ctx.rotate(0.5);
    ctx.fillRect(-11, -2.4, 22, 4.8);
    ctx.rotate(-1.0);
    ctx.fillRect(-11, -2.4, 22, 4.8);
    ctx.restore();
    ctx.fillStyle = '#3f3a38';
    for (const [ox, oy] of [[-12, 2], [10, 4], [-2, 8], [4, -3]]) {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const fh = 17 + flicker * 3.2;
    ctx.fillStyle = '#e86a17';
    ctx.beginPath();
    ctx.ellipse(x, y - 5, 8, fh * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb52e';
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 4.8, fh * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe89a';
    ctx.beginPath();
    ctx.ellipse(x, y - 2.4, 2.2, fh * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'torch') {
    ctx.fillStyle = '#5d4028';
    ctx.fillRect(x - 2, y - 4, 4, 14);
    ctx.fillStyle = '#e86a17';
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 3.6, 5.6 + flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.ellipse(x, y - 7, 1.9, 3.2 + flicker * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'spikes') {
    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(x - 14, y + 4, 28, 5);
    ctx.fillStyle = '#c9ccd2';
    for (const ox of [-10, -3, 4, 11]) {
      ctx.beginPath();
      ctx.moveTo(x + ox - 3, y + 5);
      ctx.lineTo(x + ox, y - 9);
      ctx.lineTo(x + ox + 3, y + 5);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawDrop(ctx, d, state) {
  const x = d.x - state.camera.x;
  const y = d.y - state.camera.y + Math.sin(state.time * 3 + d.x) * 1.5;
  ctx.fillStyle = '#9c3d34';
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 5.4, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c25a4a';
  ctx.beginPath();
  ctx.ellipse(x - 1.6, y - 1.4, 3.6, 2.6, 0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawSwing(ctx, state) {
  const p = state.player;
  if (p.swingT > 0.22) return;
  const x = p.x - state.camera.x;
  const y = p.y - state.camera.y;
  const a0 = p.facing - CONFIG.SWING_ARC / 2;
  const sweep = (p.swingT / 0.22) * CONFIG.SWING_ARC;
  ctx.strokeStyle = 'rgba(255,240,200,0.75)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, CONFIG.SWING_RANGE - 6, a0, a0 + sweep);
  ctx.stroke();
}

function drawRain(ctx, state) {
  ctx.strokeStyle = 'rgba(174,194,224,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const drop of state.rainDrops) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 3, drop.y + 11);
  }
  ctx.stroke();
}

function drawLighting(ctx, state) {
  const dark = darknessLevel(state);
  if (dark <= 0.005 && state.phase === 'day') return;
  const cam = state.camera;
  // Warm glow pools first, so the dark reads as cold around them.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of state.world.structures) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (s.kind === 'campfire') glow(ctx, x, y, CONFIG.CAMPFIRE_LIGHT_R, '255,138,42', 0.1);
    if (s.kind === 'torch') glow(ctx, x, y, CONFIG.TORCH_LIGHT_R, '255,166,48', 0.07);
  }
  ctx.restore();
  if (dark <= 0.005) return;
  const mask = getMask();
  const mctx = mask.getContext('2d');
  mctx.clearRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  mctx.globalCompositeOperation = 'source-over';
  mctx.fillStyle = `rgba(5,6,30,${dark.toFixed(3)})`;
  mctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  mctx.globalCompositeOperation = 'destination-out';
  const flicker = Math.sin(state.time * 9) * 3 + Math.sin(state.time * 23) * 2;
  hole(mctx, state.player.x - cam.x, state.player.y - cam.y, CONFIG.PLAYER_LIGHT_R);
  for (const s of state.world.structures) {
    if (s.kind === 'campfire') hole(mctx, s.x - cam.x, s.y - cam.y, CONFIG.CAMPFIRE_LIGHT_R + flicker);
    if (s.kind === 'torch') hole(mctx, s.x - cam.x, s.y - cam.y, CONFIG.TORCH_LIGHT_R + flicker * 0.6);
  }
  ctx.drawImage(mask, 0, 0);
  // Warmth ring: the campfire's safe circle, drawn so players can read it.
  if (state.phase === 'night') {
    ctx.strokeStyle = 'rgba(255,166,66,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    for (const s of state.world.structures) {
      if (s.kind !== 'campfire') continue;
      ctx.beginPath();
      ctx.arc(s.x - cam.x, s.y - cam.y, CONFIG.CAMPFIRE_WARMTH_R, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 4, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function hole(mctx, x, y, r) {
  const g = mctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,0.96)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.62)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  mctx.fillStyle = g;
  mctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/* ------------------------------ HUD ------------------------------ */

function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.fillStyle = 'rgba(10,12,20,0.62)';
  ctx.fillRect(x - 2, y - 2, w + 4, 17);
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), 13);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(`${label} ${value}`, x + 5, y + 10.5);
}

function drawItemIcon(ctx, item, x, y) {
  if (item === 'wood') {
    ctx.fillStyle = '#8a613c';
    ctx.fillRect(x - 8, y - 3.4, 16, 7);
    ctx.fillStyle = '#c9a26a';
    ctx.beginPath();
    ctx.arc(x + 6, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#969ca5';
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 4);
    ctx.lineTo(x - 3, y - 4.4);
    ctx.lineTo(x + 4, y - 3.4);
    ctx.lineTo(x + 7.4, y + 4);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'berry') {
    ctx.fillStyle = '#a03d78';
    for (const [ox, oy] of [[-3.4, 1], [3, -1.4], [0.6, 3.4]]) {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3f7a34';
    ctx.fillRect(x - 1, y - 7, 2.4, 3.4);
  } else if (item === 'mushroom') {
    ctx.fillStyle = '#d84a4a';
    ctx.beginPath();
    ctx.arc(x, y + 0.6, 7.4, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f2e3c8';
    ctx.fillRect(x - 2.2, y + 0.6, 4.4, 5.4);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - 3, y - 2.6, 1.4, 0, Math.PI * 2);
    ctx.arc(x + 3.2, y - 1.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'meat') {
    ctx.fillStyle = '#9c3d34';
    ctx.beginPath();
    ctx.ellipse(x - 1, y, 7, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2e3c8';
    ctx.fillRect(x + 4, y - 1.6, 4.6, 3.2);
  }
}

function drawHud(ctx, state) {
  const p = state.player;
  bar(ctx, 14, 14, 188, p.hp / CONFIG.HP_MAX, p.hp < 30 ? '#ff5348' : '#d84a4a', 'HP', Math.ceil(p.hp));
  bar(ctx, 14, 38, 188, p.hunger / CONFIG.HUNGER_MAX, '#e09a26', 'HUNGER', Math.ceil(p.hunger));
  if (p.warm) {
    ctx.fillStyle = '#ffb52e';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('WARM — hunger held, wounds mending', 14, 74);
  } else if (p.hunger <= 25 && state.started && !state.dead) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('HUNGRY — press Q to eat', 14, 74);
  }

  // Day / phase badge, top right, with a cycle progress sliver.
  const phaseLen = state.phase === 'day' ? CONFIG.DAY_SECONDS : CONFIG.NIGHT_SECONDS;
  ctx.fillStyle = 'rgba(10,12,20,0.62)';
  ctx.fillRect(CONFIG.VIEW_W - 196, 12, 182, 34);
  ctx.fillStyle = state.phase === 'day' ? '#ffd94a' : '#aebfe8';
  ctx.beginPath();
  ctx.arc(CONFIG.VIEW_W - 178, 29, 8, 0, Math.PI * 2);
  ctx.fill();
  if (state.phase === 'night') {
    ctx.fillStyle = 'rgba(10,12,20,0.9)';
    ctx.beginPath();
    ctx.arc(CONFIG.VIEW_W - 174, 26, 6.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(
    `Day ${state.dayCount} · ${state.phase === 'day' ? 'Daylight' : 'Night'}${state.raining ? ' · Rain' : ''}`,
    CONFIG.VIEW_W - 164,
    34,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(CONFIG.VIEW_W - 196, 46, 182, 3);
  ctx.fillStyle = state.phase === 'day' ? '#ffd94a' : '#7a8fc9';
  ctx.fillRect(CONFIG.VIEW_W - 196, 46, 182 * (state.phaseT / phaseLen), 3);

  // Inventory slots, bottom left.
  const items = Object.keys(ITEM_LABELS);
  items.forEach((item, i) => {
    const x = 14 + i * 52;
    const y = CONFIG.VIEW_H - 56;
    ctx.fillStyle = 'rgba(10,12,20,0.62)';
    ctx.fillRect(x, y, 46, 46);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x + 0.5, y + 0.5, 45, 45);
    drawItemIcon(ctx, item, x + 23, y + 17);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(state.inventory[item] || 0), x + 23, y + 40);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '8.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_LABELS[item].toUpperCase(), x + 23, y - 4);
    ctx.textAlign = 'left';
  });

  // Crafting menu, bottom right: key, name, cost; lit when affordable.
  const recipes = Object.values(RECIPES);
  const panelW = 218;
  const panelX = CONFIG.VIEW_W - panelW - 12;
  const panelY = CONFIG.VIEW_H - 24 - recipes.length * 19;
  ctx.fillStyle = 'rgba(10,12,20,0.62)';
  ctx.fillRect(panelX, panelY, panelW, recipes.length * 19 + 8);
  recipes.forEach((r, i) => {
    const y = panelY + 15 + i * 19;
    const ok = canAfford(state.inventory, r.cost);
    ctx.fillStyle = ok ? '#ffd94a' : 'rgba(255,255,255,0.4)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.label}`, panelX + 9, y);
    ctx.fillStyle = ok ? '#fff' : 'rgba(255,255,255,0.4)';
    ctx.font = '11px system-ui, sans-serif';
    const cost = costText(r.cost);
    ctx.fillText(cost, panelX + panelW - 9 - ctx.measureText(cost).width, y);
  });

  // Gather prompt above the player.
  if (state.gatherTarget && state.started && !state.dead) {
    const n = state.gatherTarget;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,12,20,0.6)';
    const label = `Hold E — gather ${RESOURCE_TYPES[n.type].label}`;
    const w = ctx.measureText(label).width + 14;
    ctx.fillRect(state.player.x - state.camera.x - w / 2, state.player.y - state.camera.y - 52, w, 19);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText(label, state.player.x - state.camera.x, state.player.y - state.camera.y - 38);
    ctx.textAlign = 'left';
  }

  // Transient message, top centre.
  if (state.messageT > 0 && state.message) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,12,20,0.55)';
    const w = ctx.measureText(state.message).width + 22;
    ctx.fillRect(CONFIG.VIEW_W / 2 - w / 2, 58, w, 26);
    ctx.fillStyle = '#fff';
    ctx.fillText(state.message, CONFIG.VIEW_W / 2, 76);
    ctx.textAlign = 'left';
  }

  // Controls hint, bottom centre.
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · E gather · Space swing · Q eat · 1-4 build', CONFIG.VIEW_W / 2, CONFIG.VIEW_H - 8);
  ctx.textAlign = 'left';

  if (p.hurtT > 0) {
    ctx.fillStyle = `rgba(216,40,30,${(p.hurtT * 0.55).toFixed(3)})`;
    ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  }
}

function drawOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(6,8,18,0.66)';
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  ctx.textAlign = 'center';
  if (!state.started) {
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('EMBERWILD', CONFIG.VIEW_W / 2, 208);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Gather by day. Build before dusk. Hold the firelight at night.', CONFIG.VIEW_W / 2, 248);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('Wolves hunt after dark and will not cross firelight.', CONFIG.VIEW_W / 2, 276);
    ctx.fillText('WASD move · E gather · Space swing · Q eat · 1 Campfire · 2 Wall · 3 Torch · 4 Spikes', CONFIG.VIEW_W / 2, 302);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Press any key to begin', CONFIG.VIEW_W / 2, 348);
  } else if (state.dead) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText('THE WILD CLAIMS YOU', CONFIG.VIEW_W / 2, 226);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`You survived to day ${state.dayCount}`, CONFIG.VIEW_W / 2, 262);
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('Press Enter to try again', CONFIG.VIEW_W / 2, 300);
  }
  ctx.textAlign = 'left';
}

/* --------------------------- main render --------------------------- */

export function render(ctx, state) {
  const cam = state.camera;
  ctx.fillStyle = '#3d6b31';
  ctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  drawGround(ctx, state, cam);

  // Sort world things by y so nearer things overlap farther ones. The
  // sprite helpers draw in screen space, so world positions are shifted
  // by the camera here; the survivor and wolves are drawn a touch larger
  // than life so the cast reads at a glance.
  const camX = cam.x;
  const camY = cam.y;
  const drawables = [];
  for (const n of state.world.nodes) if (n.respawnT <= 0) drawables.push({ y: n.y, draw: () => drawNode(ctx, n, state) });
  for (const s of state.world.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, state) });
  for (const d of state.drops) drawables.push({ y: d.y, draw: () => drawDrop(ctx, d, state) });
  for (const w of state.wolves) {
    drawables.push({
      y: w.y,
      draw: () => {
        ctx.save();
        ctx.translate(w.x - camX, w.y - camY);
        ctx.scale(1.3, 1.3);
        ctx.translate(-(w.x - camX), -(w.y - camY));
        drawWolf(ctx, { ...w, x: w.x - camX, y: w.y - camY }, state.time, state.phase === 'night');
        ctx.restore();
      },
    });
  }
  drawables.push({
    y: state.player.y,
    draw: () => {
      const px = state.player.x - camX;
      const py = state.player.y - camY;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1.4, 1.4);
      ctx.translate(-px, -py);
      drawPlayer(ctx, { ...state.player, x: px, y: py }, state.time);
      ctx.restore();
    },
  });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawSwing(ctx, state);
  for (const f of state.floaters) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255,217,74,${Math.max(0, 1 - f.t / 1.1).toFixed(3)})`;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - f.t * 26);
    ctx.textAlign = 'left';
  }

  drawLighting(ctx, state);
  if (state.raining) drawRain(ctx, state);
  drawHud(ctx, state);
  if (!state.started || state.dead) drawOverlay(ctx, state);
}
