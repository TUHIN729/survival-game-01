// Ember Isle — crafting: the recipes the HUD shows and the player can afford.
// The rules (costs, what each craft does) live in config.js; this file only answers
// "what can I make right now?" for the HUD and the crafting panel.
import { CRAFT } from './config.js';

export const ITEM_LABEL = {
  wood: 'Wood',
  stone: 'Stone',
  berries: 'Berries',
  fiber: 'Fiber',
};

export const ITEM_GLYPH = {
  wood: '🪵',
  stone: '🪨',
  berries: '🫐',
  fiber: '🌾',
};

/** Every recipe with its affordability against this inventory, for the HUD panel. */
export function craftList(inventory) {
  return Object.entries(CRAFT).map(([key, recipe]) => {
    const affordable = Object.entries(recipe.cost).every(([item, n]) => (inventory[item] ?? 0) >= n);
    return { key, ...recipe, affordable };
  });
}

/** One-line cost text, e.g. "4 Wood · 3 Stone". */
export function costText(recipe) {
  return Object.entries(recipe.cost).map(([item, n]) => `${n} ${ITEM_LABEL[item]}`).join(' · ');
}
