// Ember Isle — main: the game loop, screen state and the wiring between the player,
// the world, the wolves, the input and the renderer. Loaded from index.html.
import { VIEW, TIME, PLAYER } from './config.js';
import { World, EVENT_DAWN, EVENT_NIGHTFALL, EVENT_GAMEOVER, EVENT_WIN } from './world.js';
import { Player, CRAFT_OK, CRAFT_NO_ROOM } from './player.js';
import { Wolves } from './enemies.js';
import { Renderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN, SCREEN_PAUSE } from './render.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';

export class Game {
  constructor(canvas, seed) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.audio = new AudioEngine();
    this.world = new World(seed ?? 7);
    this.player = new Player(this.world);
    this.wolves = new Wolves(this.world, this.player, this.audio);
    this.input = new Input(canvas, (action) => this.onAction(action));
    this.screen = SCREEN_TITLE;
    this.last = performance.now();
    this.paused = false;
    this.shotMode = null; // '?shot=...' staging: screenshots render one fixed frame
    this.world.log('Day 1 — gather wood, stone and berries before dark.');
  }

  onAction(action) {
    this.audio.ensure();
    if (action === 'start') {
      if (this.screen === SCREEN_TITLE) { this.screen = SCREEN_PLAY; this.audio.dawn(); }
      return;
    }
    if (action === 'restart') {
      this.world.reset();
      this.player.reset();
      this.screen = SCREEN_PLAY;
      this.world.log('Day 1 — gather wood, stone and berries before dark.');
      return;
    }
    if (action === 'mute') {
      const muted = this.audio.toggleMute();
      this.world.log(muted ? 'Sound muted (M to unmute).' : 'Sound on.');
      return;
    }
    if (action === 'pause') {
      if (this.screen === SCREEN_PLAY) this.screen = SCREEN_PAUSE;
      else if (this.screen === SCREEN_PAUSE) this.screen = SCREEN_PLAY;
      return;
    }
    if (action === 'click') {
      if (this.screen === SCREEN_TITLE) { this.screen = SCREEN_PLAY; this.audio.dawn(); return; }
      if (this.screen !== SCREEN_PLAY) return;
      // A click is a move target, unless it lands on something usable nearby.
      const click = this.input.click;
      if (click) {
        this.player.moveTarget = { x: click.x, y: click.y };
        const res = this.world.nearestResource(this.player.x, this.player.y, PLAYER.gatherRange);
        if (res && Math.hypot(res.x - click.x, res.y - click.y) < 60) this.input.gather = true;
        const wolf = this.world.wolves.find((w) => Math.hypot(w.x - click.x, w.y - click.y) < 40);
        if (wolf && Math.hypot(wolf.x - this.player.x, wolf.y - this.player.y) < PLAYER.axeRange + 30) {
          this.player.facing = Math.atan2(wolf.y - this.player.y, wolf.x - this.player.x);
          this.input.attack = true;
        }
      }
      return;
    }
    if (this.screen !== SCREEN_PLAY) return;
    if (action === 'eat') {
      if (this.player.eatBerry()) this.audio.eat();
      else { this.audio.denied(); this.world.log('No berries to eat — gather from a berry bush (E).'); }
      return;
    }
    if (action.startsWith('craft:')) {
      const key = action.slice('craft:'.length);
      const result = this.player.craft(key);
      if (result === CRAFT_OK) this.audio.craft();
      else if (result === CRAFT_NO_ROOM) { this.audio.denied(); this.world.log('No room to build there — step onto open ground.'); }
      else { this.audio.denied(); this.world.log('Not enough resources — check the crafting panel.'); }
    }
  }

  step(dt) {
    if (this.screen !== SCREEN_PLAY) return;
    const input = this.input.snapshot();
    const swung = this.player.step(dt, input);
    if (swung) {
      // The axe swing landed this frame: resolve it against the wolves.
      this.wolves.axeHit();
    }
    this.wolves.step(dt);
    const event = this.world.step(dt);
    if (event & EVENT_NIGHTFALL) this.audio.night();
    if (event & EVENT_DAWN) this.audio.dawn();
    if (event & EVENT_WIN) this.screen = SCREEN_WIN;
    if (this.player.dead) this.screen = SCREEN_OVER;
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.step(dt);
    this.input.camera = this.renderer.camera;
    this.renderer.draw(this);
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => {
      this.last = t;
      this.frame(t);
    });
  }
}

// Boot: read ?shot= and ?seed= so screenshots stage a real, deterministic game state.
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const game = new Game(canvas, seed);
const shot = params.get('shot');
if (shot) {
  // Screenshot mode: stage the named scene with the game's own rules, draw one frame,
  // and stop — the headless browser captures exactly this frame.
  game.shotMode = shot;
  game.screen = stageShot(shot, game);
  game.renderer.draw(game);
  window.__emberIsleShotReady = true;
} else {
  game.start();
}
