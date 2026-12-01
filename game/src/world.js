// Ember Isle — world: the island, its gatherable resources, built structures and the
// day/night clock. Nothing here draws anything; render.js does the drawing.
import { WORLD, TIME, RESOURCES, WOLF, WEATHER, makeRng } from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

export const EVENT_NONE = 0;
export const EVENT_DAWN = 1;
export const EVENT_NIGHTFALL = 2;
export const EVENT_GAMEOVER = 4;
export const EVENT_WIN = 8;

function onIsland(x, y) {
  const dx = (x - WORLD.islandCX) / WORLD.islandRX;
  const dy = (y - WORLD.islandCY) / WORLD.islandRY;
  return dx * dx + dy * dy < 0.86;
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.reset();
  }

  reset() {
    const rng = makeRng(this.seed);
    this.day = 1;
    this.cycle = TIME.startOfDay; // 0..1 across one day/night cycle
    this.wasDay = true;
    // A pond in the south-west quarter, drawn by the renderer, that blocks movement.
    this.pond = { x: 430, y: 980, rx: 150, ry: 95 };
    const inPond = (x, y) => {
      const dx = (x - this.pond.x) / (this.pond.rx + 40);
      const dy = (y - this.pond.y) / (this.pond.ry + 40);
      return dx * dx + dy * dy < 1;
    };
    const scatterOnLand = (count, margin) => {
      const spots = [];
      let guard = 0;
      while (spots.length < count && guard < count * 40) {
        guard += 1;
        const x = margin + rng() * (WORLD.width - margin * 2);
        const y = margin + rng() * (WORLD.height - margin * 2);
        if (!onIsland(x, y) || inPond(x, y)) continue;
        if (spots.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < 62 * 62)) continue;
        spots.push({ x, y });
      }
      return spots;
    };
    this.resources = [];
    for (const spot of scatterOnLand(46, 90)) this.resources.push({ kind: KIND_TREE, ...spot, hits: RESOURCES.tree.hits, maxHits: RESOURCES.tree.hits, sway: rng() * Math.PI * 2 });
    for (const spot of scatterOnLand(26, 90)) this.resources.push({ kind: KIND_ROCK, ...spot, hits: RESOURCES.rock.hits, maxHits: RESOURCES.rock.hits, sway: rng() * Math.PI * 2 });
    for (const spot of scatterOnLand(22, 90)) this.resources.push({ kind: KIND_BUSH, ...spot, hits: RESOURCES.bush.hits, maxHits: RESOURCES.bush.hits, sway: rng() * Math.PI * 2 });
    for (const spot of scatterOnLand(30, 90)) this.resources.push({ kind: KIND_GRASS, ...spot, hits: RESOURCES.grass.hits, maxHits: RESOURCES.grass.hits, sway: rng() * Math.PI * 2 });
    this.structures = []; // { kind: 'campfire' | 'shelter', x, y, lit }
    this.wolves = [];
    this.rain = 0; // seconds of rain left
    this.fog = 0; // seconds of fog left
    this.weatherTimer = 20; // seconds until the next weather roll
    this.floaters = []; // floating "+1 Wood" texts: { x, y, text, life, color }
    this.messages = []; // log lines shown in the HUD
    this.time = 0;
  }

  /** 0 = noon-bright .. 1 = pitch night. Also tells whether it is day. */
  lightLevel() {
    const dayEnd = TIME.dayFraction;
    const c = this.cycle;
    if (c < dayEnd * 0.8) return 0;
    if (c < dayEnd) return (c - dayEnd * 0.8) / (dayEnd * 0.2) * 0.55; // dusk deepens
    if (c < dayEnd + 0.08) return 0.55 + ((c - dayEnd) / 0.08) * 0.45; // night falls fast
    if (c < 0.96) return 1;
    return 1 - ((c - 0.96) / 0.04) * 0.9; // dawn breaks
  }

  isDay() { return this.cycle < TIME.dayFraction; }

  /** Clock text for the HUD, e.g. "Day 2 · 21:40". */
  clockText() {
    const minutes = Math.floor(this.cycle * 24 * 60);
    const hour = (6 + Math.floor(minutes / 60)) % 24;
    const min = minutes % 60;
    return `Day ${this.day} · ${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, life: 1.1, color });
  }

  log(text) {
    this.messages.unshift(text);
    if (this.messages.length > 4) this.messages.length = 4;
  }

  nearestResource(x, y, range) {
    let best = null;
    let bestD = range * range;
    for (const r of this.resources) {
      if (r.hits <= 0) continue;
      const d = (r.x - x) ** 2 + (r.y - y) ** 2;
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  /** Gather one hit from the nearest resource; returns what was gained or null. */
  gatherAt(x, y, range) {
    const r = this.nearestResource(x, y, range);
    if (!r) return null;
    r.hits -= 1;
    const res = RESOURCES[r.kind];
    this.addFloater(r.x, r.y - 24, `+1 ${res.yield}`, '#ffe9a8');
    if (r.hits <= 0) this.log(`${res.label} cleared — it will not grow back today.`);
    return { kind: r.kind, yield: res.yield, x: r.x, y: r.y, depleted: r.hits <= 0 };
  }

  inPond(x, y) {
    const dx = (x - this.pond.x) / this.pond.rx;
    const dy = (y - this.pond.y) / this.pond.ry;
    return dx * dx + dy * dy < 1;
  }

  onLand(x, y) {
    return onIsland(x, y) && !this.inPond(x, y);
  }

  spawnWolves() {
    const count = WOLF.countForNight(this.day);
    const rng = this.rng;
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * Math.PI * 2;
      const x = WORLD.islandCX + Math.cos(angle) * (WORLD.islandRX - 60);
      const y = WORLD.islandCY + Math.sin(angle) * (WORLD.islandRY - 60);
      this.wolves.push({ x, y, hp: 60, biteTimer: 0, howled: false, seed: rng() * 10 });
    }
    this.log(`Night ${this.day}: ${count} wolves prowl the mist. Stay by the fire!`);
  }

  step(dt) {
    this.time += dt;
    const prevCycle = this.cycle;
    this.cycle += dt / TIME.dayLengthSeconds;
    let event = EVENT_NONE;
    if (this.cycle >= 1) {
      this.cycle -= 1;
      this.day += 1;
      event |= EVENT_DAWN;
      this.log(`Dawn of day ${this.day}. The wolves melt back into the mist.`);
      if (this.day > TIME.daysToWin) event |= EVENT_WIN;
      // Fresh growth each morning: a few resources regrow.
      for (const r of this.resources) if (r.hits <= 0 && this.rng() < 0.5) r.hits = r.maxHits;
    }
    const wasDay = prevCycle < TIME.dayFraction;
    const isDay = this.cycle < TIME.dayFraction;
    if (wasDay && !isDay) {
      event |= EVENT_NIGHTFALL;
      this.spawnWolves();
    }
    if (!wasDay && isDay && WOLF.despawnAtDawn) this.wolves = [];
    // Weather rolls.
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 18 + this.rng() * 22;
      const roll = this.rng();
      if (roll < WEATHER.rainChancePerMinute * 0.5) { this.rain = WEATHER.rainDurationSeconds; this.log('Rain sweeps in off the sea.'); }
      else if (roll < WEATHER.rainChancePerMinute * 0.5 + WEATHER.fogChancePerMinute * 0.5) { this.fog = WEATHER.fogDurationSeconds; this.log('Thick fog rolls over the island.'); }
    }
    if (this.rain > 0) this.rain -= dt;
    if (this.fog > 0) this.fog -= dt;
    for (const f of this.floaters) { f.life -= dt; f.y -= 22 * dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    return event;
  }
}
