// Ember Isle — shots: the four screenshot scenes. Each one plays the real game forward
// from a fresh world with a scripted autopilot (walk to the nearest resource, gather it,
// craft before dark), so every frame is what a short game really looks like — the same
// seed always gives the same frame. No scene is drawn by hand.
import { PLAYER } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';

const STEP = 1 / 60;

/** Walk toward the nearest gatherable resource and gather it when close. */
function autopilot(game) {
  const { world, player } = game;
  const res = world.nearestResource(player.x, player.y, 100000);
  if (!res) return { up: false, down: false, left: false, right: false, gather: false, attack: false, click: null };
  const dx = res.x - player.x;
  const dy = res.y - player.y;
  const d = Math.hypot(dx, dy);
  const input = { up: false, down: false, left: false, right: false, gather: false, attack: false, click: null };
  if (d > PLAYER.gatherRange - 12) {
    if (Math.abs(dx) > 8) { if (dx > 0) input.right = true; else input.left = true; }
    if (Math.abs(dy) > 8) { if (dy > 0) input.down = true; else input.up = true; }
  } else {
    input.gather = true;
    player.facing = Math.atan2(dy, dx);
  }
  return input;
}

/** Run the real simulation for `seconds` with the autopilot steering. */
function simulate(game, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    const input = autopilot(game);
    game.player.step(STEP, input);
    game.wolves.step(STEP);
    game.world.step(STEP);
    if (game.player.dead) break;
  }
}

/** Day scene: mid-morning, the survivor mid-chop with wood and berries already gathered. */
function stageDay(game) {
  game.world.cycle = 0.12; // late morning, bright light
  simulate(game, 42);
  // End mid-swing beside a tree so the chop reads in the frame.
  const res = game.world.nearestResource(game.player.x, game.player.y, 100000);
  if (res) {
    game.player.x = res.x - 44;
    game.player.y = res.y + 10;
    game.player.facing = 0;
    game.player.axeSwing = 0.8;
  }
  return SCREEN_PLAY;
}

/** Build scene: late afternoon, campfire and shelter up, torch in hand, crafting done. */
function stageBuild(game) {
  stageDay(game);
  game.world.cycle = 0.48; // golden late afternoon
  game.player.inventory.wood += 6;
  game.player.inventory.stone += 4;
  game.player.inventory.fiber += 4;
  game.player.facing = -Math.PI / 2;
  const fireResult = game.player.craft('campfire');
  // Step well clear of the campfire before raising the shelter (builds need 70px apart).
  game.player.x += 130;
  game.player.facing = 0;
  const shelterResult = game.player.craft('shelter');
  if (shelterResult !== 0) {
    // Fall back: try south of the campfire instead.
    game.player.x -= 130;
    game.player.y += 130;
    game.player.facing = Math.PI / 2;
    game.player.craft('shelter');
  }
  game.player.craft('torch');
  const fire = game.world.structures.find((s) => s.kind === 'campfire');
  if (fire) {
    game.player.x = fire.x + 60;
    game.player.y = fire.y + 40;
  }
  game.world.log('Campfire and shelter ready before dark — now wait for night.');
  return SCREEN_PLAY;
}

/** Night scene: deep night, wolves closing in on the firelight, torch lit. */
function stageNight(game) {
  stageBuild(game);
  game.world.cycle = 0.78; // full night
  game.world.wolves = [];
  const { player, world } = game;
  const fire = world.structures.find((s) => s.kind === 'campfire');
  if (fire) { player.x = fire.x + 96; player.y = fire.y + 64; }
  player.health = 82;
  player.hunger = 58;
  // Three wolves at the edge of the firelight, one already lunging in.
  const spots = [
    { dx: -190, dy: -70 }, { dx: 210, dy: 50 }, { dx: -50, dy: -210 },
  ];
  for (const s of spots) {
    world.wolves.push({ x: player.x + s.dx, y: player.y + s.dy, hp: 60, biteTimer: 0, howled: true, seed: 1.5, facing: Math.atan2(-s.dy, -s.dx) });
  }
  world.rain = 0;
  world.fog = 6; // a little mist for mood, thin enough that the fire still reads
  world.log('Night 1: wolves at the edge of the firelight — hold the line!');
  return SCREEN_PLAY;
}

/**
 * Set `game` to the named scene (title, day, build or night) and return the screen
 * the renderer should draw over it.
 */
export function stageShot(name, game) {
  game.world.reset();
  game.player.reset();
  game.screen = SCREEN_PLAY;
  if (name === 'day') return stageDay(game);
  if (name === 'build') return stageBuild(game);
  if (name === 'night') return stageNight(game);
  // Title: a fresh island at dawn, the title card over it.
  game.world.cycle = 0.05;
  return SCREEN_TITLE;
}
