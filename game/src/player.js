// Ember Isle — player: the survivor Ash. Movement, hunger, health, inventory,
// gathering, crafting and the axe swing live here; the world and wolves react to it.
import { PLAYER, CRAFT, WORLD } from './config.js';

export const CRAFT_OK = 0;
export const CRAFT_NO_RESOURCES = 1;
export const CRAFT_NO_ROOM = 2;

export class Player {
  constructor(world) {
    this.world = world;
    this.reset();
  }

  reset() {
    this.x = WORLD.islandCX;
    this.y = WORLD.islandCY + 40;
    this.vx = 0;
    this.vy = 0;
    this.facing = -Math.PI / 2; // facing north to start
    this.health = PLAYER.maxHealth;
    this.hunger = PLAYER.maxHunger;
    this.inventory = { wood: 0, stone: 0, berries: 0, fiber: 0 };
    this.hasTorch = false;
    this.torchLit = false;
    this.gatherTimer = 0;
    this.axeTimer = 0;
    this.axeSwing = 0; // animation progress 0..1 while swinging
    this.moveTarget = null; // { x, y } set by a mouse click
    this.hurtFlash = 0;
    this.dead = false;
  }

  nearFire() {
    for (const s of this.world.structures) {
      if (s.kind !== 'campfire' || !s.lit) continue;
      const d = Math.hypot(s.x - this.x, s.y - this.y);
      if (d < 170) return true;
    }
    return false;
  }

  insideShelter() {
    for (const s of this.world.structures) {
      if (s.kind !== 'shelter') continue;
      if (Math.abs(s.x - this.x) < 52 && Math.abs(s.y - this.y) < 42) return true;
    }
    return false;
  }

  canAfford(cost) {
    return Object.entries(cost).every(([item, n]) => (this.inventory[item] ?? 0) >= n);
  }

  /** Try to craft `key` ('campfire' | 'shelter' | 'torch' | 'meal'). */
  craft(key) {
    const recipe = CRAFT[key];
    if (!recipe) return CRAFT_NO_RESOURCES;
    if (!this.canAfford(recipe.cost)) return CRAFT_NO_RESOURCES;
    if (key === 'campfire' || key === 'shelter') {
      // Build beside the player, on land, not on top of another structure.
      const px = this.x + Math.cos(this.facing) * 56;
      const py = this.y + Math.sin(this.facing) * 56;
      if (!this.world.onLand(px, py)) return CRAFT_NO_ROOM;
      if (this.world.structures.some((s) => Math.hypot(s.x - px, s.y - py) < 70)) return CRAFT_NO_ROOM;
      for (const [item, n] of Object.entries(recipe.cost)) this.inventory[item] -= n;
      this.world.structures.push({ kind: key, x: px, y: py, lit: key === 'campfire' });
      this.world.log(key === 'campfire' ? 'Campfire built — its light holds the wolves back.' : 'Lean-to shelter built — a safe place to sleep.');
      return CRAFT_OK;
    }
    for (const [item, n] of Object.entries(recipe.cost)) this.inventory[item] -= n;
    if (key === 'torch') {
      this.hasTorch = true;
      this.torchLit = true;
      this.world.log('Torch lit — wolves keep their distance from its flame.');
    } else if (key === 'meal') {
      this.hunger = Math.min(PLAYER.maxHunger, this.hunger + 35);
      this.world.log('Cooked berry meal eaten — hunger restored.');
    }
    return CRAFT_OK;
  }

  eatBerry() {
    if (this.inventory.berries <= 0) return false;
    this.inventory.berries -= 1;
    this.hunger = Math.min(PLAYER.maxHunger, this.hunger + 12);
    this.world.addFloater(this.x, this.y - 30, '+12 hunger', '#a8e6a1');
    return true;
  }

  takeDamage(amount, cause) {
    if (this.dead) return;
    this.health -= amount;
    this.hurtFlash = 0.35;
    if (this.health <= 0) {
      this.health = 0;
      this.dead = true;
      this.world.log(`Ash did not survive ${cause}.`);
    }
  }

  /** One simulation step. `input` carries the held keys and the click target. */
  step(dt, input) {
    if (this.dead) return;
    this.gatherTimer = Math.max(0, this.gatherTimer - dt);
    this.axeTimer = Math.max(0, this.axeTimer - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.axeSwing > 0) this.axeSwing = Math.max(0, this.axeSwing - dt * 3.2);

    // Movement: keys win over a click target.
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (mx === 0 && my === 0 && this.moveTarget) {
      const dx = this.moveTarget.x - this.x;
      const dy = this.moveTarget.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) this.moveTarget = null;
      else { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len; my /= len;
      this.facing = Math.atan2(my, mx);
      const nx = this.x + mx * PLAYER.speed * dt;
      const ny = this.y + my * PLAYER.speed * dt;
      if (this.world.onLand(nx, this.y)) this.x = nx;
      if (this.world.onLand(this.x, ny)) this.y = ny;
    }

    // Hunger drains; starvation hurts. Fire and shelter heal when you are fed.
    this.hunger = Math.max(0, this.hunger - PLAYER.hungerPerSecond * dt);
    if (this.hunger <= 0) this.takeDamage(PLAYER.starveDamagePerSecond * dt, 'hunger');
    else if (this.nearFire() && this.hunger > 50) this.health = Math.min(PLAYER.maxHealth, this.health + PLAYER.firesideHealPerSecond * dt);
    else if (this.insideShelter() && this.hunger > 50) this.health = Math.min(PLAYER.maxHealth, this.health + PLAYER.shelterHealPerSecond * dt);

    // Gathering: the E key, or a click on a nearby resource.
    if (input.gather && this.gatherTimer <= 0) {
      this.gatherTimer = PLAYER.gatherCooldown;
      const got = this.world.gatherAt(this.x, this.y, PLAYER.gatherRange);
      if (got) {
        this.inventory[got.yield] += 1;
        this.axeSwing = 1;
      }
    }
    // Axe swing: Space, or a click on a wolf in range. Returns true when a swing starts.
    let swung = false;
    if (input.attack && this.axeTimer <= 0) {
      this.axeTimer = PLAYER.axeCooldown;
      this.axeSwing = 1;
      swung = true;
    }
    return swung;
  }
}
