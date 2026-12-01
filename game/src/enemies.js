// Ember Isle — enemies: the mist wolves. They prowl at night, circle the firelight,
// and lunge at the survivor — unless a torch or a campfire keeps them at bay.
import { WOLF, PLAYER } from './config.js';

export class Wolves {
  constructor(world, player, audio) {
    this.world = world;
    this.player = player;
    this.audio = audio;
  }

  /** Is this wolf kept back by firelight right now? */
  feared(wolf) {
    for (const s of this.world.structures) {
      if (s.kind === 'campfire' && s.lit && Math.hypot(s.x - wolf.x, s.y - wolf.y) < WOLF.fireFearRadius) return true;
    }
    if (this.player.hasTorch && this.player.torchLit) {
      if (Math.hypot(this.player.x - wolf.x, this.player.y - wolf.y) < WOLF.torchFearRadius) return true;
    }
    return false;
  }

  step(dt) {
    const p = this.player;
    for (const wolf of this.world.wolves) {
      wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
      const dx = p.x - wolf.x;
      const dy = p.y - wolf.y;
      const dist = Math.hypot(dx, dy) || 1;
      // A howl when the hunt begins, so the player hears danger before it arrives.
      if (!wolf.howled && dist < 520) {
        wolf.howled = true;
        this.audio?.howl();
      }
      if (p.dead) continue;
      const scared = this.feared(wolf);
      if (scared) {
        // Back away from the flame, circling wide.
        wolf.x -= (dx / dist) * WOLF.speed * 0.7 * dt;
        wolf.y -= (dy / dist) * WOLF.speed * 0.7 * dt;
        wolf.facing = Math.atan2(-dy, -dx);
      } else if (dist > WOLF.radius + PLAYER.radius + 4) {
        // Stalk: approach with a slight weave so they do not move in a straight line.
        const wobble = Math.sin(this.world.time * 1.7 + wolf.seed) * 0.45;
        const ang = Math.atan2(dy, dx) + wobble * 0.4;
        wolf.x += Math.cos(ang) * WOLF.speed * dt;
        wolf.y += Math.sin(ang) * WOLF.speed * dt;
        wolf.facing = ang;
      } else if (wolf.biteTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        p.takeDamage(WOLF.biteDamage, 'a wolf bite');
        this.audio?.hurt();
        this.world.addFloater(p.x, p.y - 34, `-${WOLF.biteDamage} HP`, '#ff7a6e');
        this.world.log('A wolf bit you! Get to the firelight — or swing your axe (Space).');
      }
    }
    // Remove wolves that fled the island or were slain.
    this.world.wolves = this.world.wolves.filter((w) => w.hp > 0);
  }

  /** The player's axe swing: hit every wolf inside the arc in front of the player. */
  axeHit() {
    const p = this.player;
    let hits = 0;
    for (const wolf of this.world.wolves) {
      const dx = wolf.x - p.x;
      const dy = wolf.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > PLAYER.axeRange) continue;
      let ang = Math.atan2(dy, dx) - p.facing;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) > PLAYER.axeArc) continue;
      wolf.hp -= PLAYER.axeDamage;
      // Knockback: the wolf is thrown away from the blow.
      wolf.x += (dx / (dist || 1)) * 46;
      wolf.y += (dy / (dist || 1)) * 46;
      hits += 1;
      this.world.addFloater(wolf.x, wolf.y - 24, `-${PLAYER.axeDamage}`, '#ffd27a');
    }
    if (hits > 0) {
      this.audio?.hit();
      if (this.world.wolves.some((w) => w.hp <= 0)) this.world.log('Wolf driven off — its hide is gone, but you are safe for now.');
    }
    return hits;
  }
}
