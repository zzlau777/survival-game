// Sprite loading and creature/structure drawing. Ground and foliage come
// from the Kenney "Tiny Town" tiles (CC0) under game/assets/; the boulder,
// the survivor and the wolves are drawn in code so the cast is original.

const TILE_NAMES = [
  'tile_0000.png', 'tile_0001.png', 'tile_0002.png', // grass variants
  'tile_0040.png', 'tile_0041.png', 'tile_0042.png', // dirt variants
  'tile_0004.png', 'tile_0016.png', 'tile_0027.png', // pine / oak / autumn
  'tile_0005.png', // bush base
  'tile_0029.png', // mushrooms
  'tile_0017.png', 'tile_0018.png', 'tile_0009.png', // grass tufts, dry grass
];

const images = new Map();
let loaded = false;

export function loadSprites(onReady) {
  let pending = TILE_NAMES.length;
  for (const name of TILE_NAMES) {
    const img = new Image();
    img.onload = () => {
      pending -= 1;
      if (pending === 0) {
        loaded = true;
        onReady();
      }
    };
    img.onerror = () => {
      pending -= 1;
      if (pending === 0) {
        loaded = true;
        onReady();
      }
    };
    img.src = 'assets/' + name;
    images.set(name, img);
  }
}

export function spritesReady() {
  return loaded;
}

export function drawTile(ctx, name, x, y, size) {
  const img = images.get(name);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, size, size);
  }
}

// A grey boulder with a lighter cap and a dark crack — the tileset has no
// rock, so this one is drawn from shapes like the creatures.
export function drawBoulder(ctx, x, y, r, crackFrac) {
  ctx.fillStyle = '#787d85';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.25, r * 1.05, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#969ca5';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.25, y - r * 0.1, r * 0.55, r * 0.42, -0.4, 0, Math.PI * 2);
  ctx.fill();
  if (crackFrac > 0) {
    ctx.strokeStyle = 'rgba(30,30,36,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, y - r * 0.5);
    ctx.lineTo(x - r * 0.05, y);
    ctx.lineTo(x + r * 0.2, y + r * 0.45);
    ctx.stroke();
  }
}

// The survivor: a hooded figure in a rust-red cloak. `facing` is an angle;
// the hood point and the satchel swing toward it so movement reads at once.
export function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(time * 11) * 1.6 : Math.sin(time * 2.2) * 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 11, 10, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // cloak
  ctx.fillStyle = '#a83c32';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 12 + bob);
  ctx.lineTo(p.x - 9, p.y + 10 + bob);
  ctx.quadraticCurveTo(p.x, p.y + 14 + bob, p.x + 9, p.y + 10 + bob);
  ctx.closePath();
  ctx.fill();
  // hood
  ctx.fillStyle = '#c9503f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 8 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // face, offset toward facing
  const fx = Math.cos(p.facing) * 2.4;
  const fy = Math.sin(p.facing) * 1.6;
  ctx.fillStyle = '#f0c08a';
  ctx.beginPath();
  ctx.arc(p.x + fx, p.y - 7 + bob + fy, 4.1, 0, Math.PI * 2);
  ctx.fill();
  // satchel
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(p.x - Math.cos(p.facing) * 6 - 3, p.y + 2 + bob, 6, 5);
}

// A wolf: slate body, pointed ears, brush tail, and eyes that catch the
// light at night. `lunge` stretches the body when it snaps at the player.
export function drawWolf(ctx, w, time, isNight) {
  const dir = Math.cos(w.facing) >= 0 ? 1 : -1;
  const run = w.moving ? Math.sin(time * 13 + w.phase) * 2.2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 10, 13, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.scale(dir, 1);
  // tail
  ctx.strokeStyle = '#565d68';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-13, -2);
  ctx.quadraticCurveTo(-20, -6 + run * 0.4, -22, -1);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#454b55';
  ctx.lineWidth = 3.4;
  for (const lx of [-8, -3, 6, 11]) {
    ctx.beginPath();
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx + (lx % 2 === 0 ? run : -run) * 0.7, 11);
    ctx.stroke();
  }
  // body
  ctx.fillStyle = '#626a76';
  ctx.beginPath();
  ctx.ellipse(0, 0, 14.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78818e';
  ctx.beginPath();
  ctx.ellipse(1, -2.4, 11, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = '#68707c';
  ctx.beginPath();
  ctx.arc(14.5, -3.5, 6, 0, Math.PI * 2);
  ctx.fill();
  // snout
  ctx.fillStyle = '#59606a';
  ctx.beginPath();
  ctx.moveTo(18, -5.5);
  ctx.lineTo(23.5, -2.6);
  ctx.lineTo(18, -0.6);
  ctx.closePath();
  ctx.fill();
  // ears
  ctx.fillStyle = '#525963';
  for (const ex of [11.5, 16.5]) {
    ctx.beginPath();
    ctx.moveTo(ex - 2, -8);
    ctx.lineTo(ex + 0.6, -12.6);
    ctx.lineTo(ex + 2.6, -7.6);
    ctx.closePath();
    ctx.fill();
  }
  // eye — amber, glows at night
  ctx.fillStyle = isNight ? '#ffb52e' : '#2b2b30';
  ctx.beginPath();
  ctx.arc(16.4, -4.4, isNight ? 1.7 : 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(w.x - 13, w.y - 22, 26, 4);
    ctx.fillStyle = '#d84a4a';
    ctx.fillRect(w.x - 13, w.y - 22, 26 * Math.max(0, w.hp / w.maxHp), 4);
  }
}
