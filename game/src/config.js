// Emberwild — tuning constants. Every balance number lives in this file so
// the rest of the code reads as rules, not magic numbers.

export const CONFIG = {
  VIEW_W: 960,
  VIEW_H: 540,
  TILE: 48, // world pixels per ground tile (16px art scaled x3)
  WORLD_TILES_X: 50,
  WORLD_TILES_Y: 38,

  DAY_SECONDS: 45,
  NIGHT_SECONDS: 30,

  PLAYER_SPEED: 152,
  PLAYER_R: 11,
  HP_MAX: 100,
  HUNGER_MAX: 100,
  HUNGER_DRAIN_DAY: 0.55,
  HUNGER_DRAIN_NIGHT: 1.0,
  STARVE_HP_DRAIN: 2.5,
  REGEN_HUNGER_THRESHOLD: 70, // eat well and daylight heals you slowly
  REGEN_RATE: 1.2,

  GATHER_RANGE: 34,
  GATHER_RATE: 2.4, // node hit-points removed per second while holding E

  CAMPFIRE_WARMTH_R: 118, // hunger pauses and HP regens inside, at night
  CAMPFIRE_LIGHT_R: 138,
  TORCH_LIGHT_R: 92,
  PLAYER_LIGHT_R: 72,
  WOLF_LIGHT_FEAR: 26, // wolves stop this far outside a light's edge

  WOLF_SPEED: 97,
  WOLF_R: 13,
  WOLF_HP: 30,
  WOLF_BITE_DAMAGE: 8,
  WOLF_BITE_COOLDOWN: 1.1,
  WOLF_SPAWN_BASE: 2, // night 1 pack size; +1 per extra day, capped
  WOLF_SPAWN_CAP: 6,

  SWING_DAMAGE: 12,
  SWING_RANGE: 46,
  SWING_ARC: 1.9, // radians of swing arc in front of the player
  SWING_COOLDOWN: 0.45,
  SWING_KNOCKBACK: 130,

  SPIKE_DAMAGE: 9, // per second a wolf stands on a spike trap
  NIGHT_DARKNESS: 0.8,
  SEED: 20261201,
  RAIN_CHANCE: 0.35, // per day
};

// Food values: hunger restored when eaten with Q (best food first).
export const FOODS = {
  meat: { label: 'Wolf meat', hunger: 45 },
  mushroom: { label: 'Mushroom', hunger: 20 },
  berry: { label: 'Berry', hunger: 25 },
};

// Gatherable world nodes. hp is gather-seconds of work; yields drop on
// depletion; respawn is seconds until the node returns (0 = gone for good).
export const RESOURCE_TYPES = {
  pine: { label: 'Pine tree', hp: 3, yields: { wood: 3 }, respawn: 0, tile: 'tile_0004.png', r: 17 },
  oak: { label: 'Oak tree', hp: 3, yields: { wood: 3 }, respawn: 0, tile: 'tile_0016.png', r: 17 },
  autumn: { label: 'Autumn tree', hp: 3, yields: { wood: 2, berry: 1 }, respawn: 0, tile: 'tile_0027.png', r: 17 },
  rock: { label: 'Boulder', hp: 4, yields: { stone: 2 }, respawn: 0, tile: null, r: 15 },
  berry_bush: { label: 'Berry bush', hp: 1, yields: { berry: 2 }, respawn: 25, tile: 'tile_0005.png', r: 13 },
  mushroom_patch: { label: 'Mushrooms', hp: 1, yields: { mushroom: 2 }, respawn: 30, tile: 'tile_0029.png', r: 11 },
};

// Crafting recipes, built with the number keys and placed at the player's
// feet. The campfire and spikes are the answers to the night: warmth and
// light hold the wolves, spikes punish the ones that push in.
export const RECIPES = {
  campfire: { label: 'Campfire', key: '1', cost: { wood: 3, stone: 2 }, place: 'campfire' },
  wall: { label: 'Wooden wall', key: '2', cost: { wood: 2 }, place: 'wall' },
  torch: { label: 'Torch', key: '3', cost: { wood: 1, stone: 1 }, place: 'torch' },
  spikes: { label: 'Spike trap', key: '4', cost: { wood: 1, stone: 2 }, place: 'spikes' },
};

export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Berry',
  mushroom: 'Mushroom',
  meat: 'Meat',
};
