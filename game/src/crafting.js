// Inventory and crafting: what the survivor carries, what the recipes
// cost, and placing a build in the world at the survivor's feet.

import { RECIPES } from './config.js';

export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0 };
}

export function addItem(state, item, count) {
  state.inventory[item] = (state.inventory[item] || 0) + count;
}

export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] || 0) >= n);
}

export function costText(cost) {
  return Object.entries(cost)
    .map(([item, n]) => `${n} ${item}`)
    .join(' + ');
}

// Build a recipe in front of the player. Returns the placed structure, or
// null when the cost cannot be paid or the spot is blocked.
export function craft(state, recipeId) {
  const recipe = RECIPES[recipeId];
  if (!recipe || !canAfford(state.inventory, recipe.cost)) return null;
  const p = state.player;
  const spot = {
    kind: recipe.place,
    x: p.x + Math.cos(p.facing) * 30,
    y: p.y + Math.sin(p.facing) * 30 + 6,
  };
  for (const s of state.world.structures) {
    if (Math.hypot(s.x - spot.x, s.y - spot.y) < 24) return null;
  }
  for (const [item, n] of Object.entries(recipe.cost)) state.inventory[item] -= n;
  state.world.structures.push(spot);
  return spot;
}
