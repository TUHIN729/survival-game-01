// Ember Isle — configuration: every tunable number for the survival game lives here,
// so balancing the day length, hunger drain or wolf strength means editing one file.
export const VIEW = { width: 1280, height: 800 };

export const WORLD = {
  width: 1800,
  height: 1300,
  // The island is an ellipse in the middle of the water; outside it is sea.
  islandCX: 900,
  islandCY: 650,
  islandRX: 830,
  islandRY: 580,
};

export const TIME = {
  dayLengthSeconds: 150, // one full day/night cycle
  dayFraction: 0.62, // share of the cycle that is daylight
  startOfDay: 0.0, // cycle position at 06:00 on day 1
  daysToWin: 3, // survive this many dawns to win
};

export const PLAYER = {
  speed: 205, // px per second
  radius: 16,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains this fast; a full belly lasts about four minutes.
  hungerPerSecond: 0.42,
  starveDamagePerSecond: 2.2,
  // Standing by a lit campfire with food in your belly slowly heals.
  firesideHealPerSecond: 2.5,
  shelterHealPerSecond: 4.0,
  gatherRange: 58,
  gatherCooldown: 0.45,
  axeRange: 64,
  axeArc: 1.1, // radians either side of the facing direction
  axeDamage: 34,
  axeCooldown: 0.5,
};

export const RESOURCES = {
  tree: { yield: 'wood', hits: 3, label: 'Pine', color: '#2e6b34' },
  rock: { yield: 'stone', hits: 3, label: 'Stone', color: '#8a8f98' },
  bush: { yield: 'berries', hits: 3, label: 'Berry bush', color: '#7a2e4d' },
  grass: { yield: 'fiber', hits: 2, label: 'Tall grass', color: '#9aa84f' },
};

export const CRAFT = {
  campfire: { name: 'Campfire', key: '1', cost: { wood: 4, stone: 3 }, lightRadius: 170, desc: 'Firelight holds wolves back. Heals you nearby.' },
  shelter: { name: 'Lean-to shelter', key: '2', cost: { wood: 8, fiber: 4 }, desc: 'Sleep safe: wolves will not enter, and you heal fast.' },
  torch: { name: 'Torch', key: '3', cost: { wood: 2, fiber: 1 }, desc: 'Carry light with you. Wolves keep their distance.' },
  meal: { name: 'Cooked berry meal', key: '4', cost: { berries: 3 }, desc: 'Eat to restore 35 hunger. Needs no fire.' },
};

export const WOLF = {
  speed: 132,
  radius: 15,
  biteDamage: 12,
  biteCooldown: 1.1,
  // Wolves will not step inside a campfire's light unless the player is far from any fire.
  fireFearRadius: 150,
  torchFearRadius: 110,
  // How many prowl each night (night 1, 2, 3...).
  countForNight: (night) => Math.min(2 + night, 5),
  despawnAtDawn: true,
};

export const WEATHER = {
  // A rain or fog spell starts about this often per minute, and lasts this long.
  rainChancePerMinute: 0.45,
  rainDurationSeconds: 25,
  fogChancePerMinute: 0.35,
  fogDurationSeconds: 30,
};

export const COLORS = {
  seaDeep: '#17394f',
  seaShallow: '#2a6d8a',
  sand: '#d9c08a',
  grassA: '#5d8a4a',
  grassB: '#527d42',
  grassC: '#6b9a52',
  nightOverlay: 'rgba(8, 14, 44, 0.62)',
  duskOverlay: 'rgba(64, 32, 64, 0.28)',
  dawnOverlay: 'rgba(255, 170, 90, 0.10)',
};

/** Deterministic random number generator (mulberry32) so a seed always builds the same island. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
