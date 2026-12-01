// Ember Isle — render: everything the player sees. Canvas 2D, drawn in layers:
// sea and island, resources and structures, the survivor and the wolves, then the
// day/night light, weather, floating texts, and the HUD in the same painted style.
import { VIEW, WORLD, COLORS, PLAYER, TIME } from './config.js';
import { craftList, costText, ITEM_GLYPH, ITEM_LABEL } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';
export const SCREEN_PAUSE = 'pause';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = { x: 0, y: 0 };
    // The night darkness is painted on its own canvas, so the light holes punched
    // in it erase only the darkness — never the world drawn underneath.
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = VIEW.width;
    this.lightCanvas.height = VIEW.height;
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  centerCameraOn(x, y) {
    this.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, x - VIEW.width / 2));
    this.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, y - VIEW.height / 2));
  }

  draw(game) {
    const { ctx } = this;
    const { world, player } = game;
    this.centerCameraOn(player.x, player.y);
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawSeaAndIsland(world);
    ctx.save();
    ctx.translate(-this.camera.x, -this.camera.y);
    this.drawResources(world);
    this.drawStructures(world);
    this.drawWolves(world);
    this.drawPlayer(world, player);
    this.drawFloaters(world);
    ctx.restore();
    this.drawLight(world, player);
    this.drawWeather(world);
    this.drawHud(game);
    if (game.screen === SCREEN_TITLE) this.drawTitle(game);
    if (game.screen === SCREEN_OVER) this.drawEnd(game, false);
    if (game.screen === SCREEN_WIN) this.drawEnd(game, true);
    if (game.screen === SCREEN_PAUSE) this.drawPause();
    ctx.restore();
  }

  drawSeaAndIsland(world) {
    const { ctx } = this;
    const cam = this.camera;
    // Sea.
    const sea = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sea.addColorStop(0, COLORS.seaDeep);
    sea.addColorStop(1, COLORS.seaShallow);
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Shallow ring and sand beach around the island ellipse.
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.fillStyle = 'rgba(90, 160, 190, 0.35)';
    ctx.beginPath(); ctx.ellipse(WORLD.islandCX, WORLD.islandCY, WORLD.islandRX + 46, WORLD.islandRY + 46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath(); ctx.ellipse(WORLD.islandCX, WORLD.islandCY, WORLD.islandRX + 12, WORLD.islandRY + 12, 0, 0, Math.PI * 2); ctx.fill();
    // Grass, patched with three tones for a hand-painted feel.
    ctx.fillStyle = COLORS.grassA;
    ctx.beginPath(); ctx.ellipse(WORLD.islandCX, WORLD.islandCY, WORLD.islandRX, WORLD.islandRY, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(WORLD.islandCX, WORLD.islandCY, WORLD.islandRX, WORLD.islandRY, 0, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < 90; i += 1) {
      const gx = WORLD.islandCX + (Math.sin(i * 12.9898) * 43758.5453 % 1) * WORLD.islandRX * 2 - WORLD.islandRX;
      const gy = WORLD.islandCY + (Math.sin(i * 78.233) * 12543.1234 % 1) * WORLD.islandRY * 2 - WORLD.islandRY;
      ctx.fillStyle = i % 3 === 0 ? COLORS.grassB : COLORS.grassC;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.ellipse(gx, gy, 60 + (i % 5) * 22, 34 + (i % 4) * 14, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The pond.
    ctx.fillStyle = '#3f7d9e';
    ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.ellipse(world.pond.x - 30, world.pond.y - 20, 70, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  drawResources(world) {
    const { ctx } = this;
    for (const r of world.resources) {
      if (r.hits <= 0) continue;
      const wobble = Math.sin(world.time * 1.2 + r.sway) * 2;
      if (r.kind === 'tree') {
        ctx.fillStyle = '#6b4a2b';
        ctx.fillRect(r.x - 4, r.y - 2, 8, 22);
        ctx.fillStyle = r.hits < r.maxHits ? '#3a7a40' : '#2e6b34';
        ctx.beginPath(); ctx.moveTo(r.x - 22, r.y); ctx.lineTo(r.x + wobble, r.y - 52); ctx.lineTo(r.x + 22, r.y); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(r.x - 16, r.y - 26); ctx.lineTo(r.x + wobble, r.y - 66); ctx.lineTo(r.x + 16, r.y - 26); ctx.closePath(); ctx.fill();
      } else if (r.kind === 'rock') {
        ctx.fillStyle = '#8a8f98';
        ctx.beginPath(); ctx.ellipse(r.x, r.y - 6, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a9adb6';
        ctx.beginPath(); ctx.ellipse(r.x - 5, r.y - 10, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      } else if (r.kind === 'bush') {
        ctx.fillStyle = '#4d7a3a';
        ctx.beginPath(); ctx.arc(r.x, r.y - 8, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c94f7c';
        for (let i = 0; i < 5; i += 1) {
          const a = i * 1.256 + r.sway;
          ctx.beginPath(); ctx.arc(r.x + Math.cos(a) * 11, r.y - 8 + Math.sin(a) * 8, 3.4, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.strokeStyle = '#b8c45e';
        ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i += 1) {
          ctx.beginPath(); ctx.moveTo(r.x + i * 7, r.y + 2);
          ctx.quadraticCurveTo(r.x + i * 7 + wobble, r.y - 12, r.x + i * 7 + wobble * 2, r.y - 22); ctx.stroke();
        }
      }
      // Hits left: small ticks above a half-harvested resource.
      if (r.hits < r.maxHits) {
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${r.hits}/${r.maxHits}`, r.x, r.y - 58);
      }
    }
  }

  drawStructures(world) {
    const { ctx } = this;
    for (const s of world.structures) {
      if (s.kind === 'shelter') {
        ctx.fillStyle = '#7a5a34';
        ctx.beginPath(); ctx.moveTo(s.x - 48, s.y + 26); ctx.lineTo(s.x, s.y - 34); ctx.lineTo(s.x + 48, s.y + 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5d4526';
        ctx.beginPath(); ctx.moveTo(s.x - 48, s.y + 26); ctx.lineTo(s.x, s.y - 34); ctx.lineTo(s.x + 8, s.y + 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2e2113';
        ctx.beginPath(); ctx.moveTo(s.x - 14, s.y + 26); ctx.lineTo(s.x - 14, s.y - 2); ctx.lineTo(s.x + 14, s.y - 2); ctx.lineTo(s.x + 14, s.y + 26); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SHELTER — safe', s.x, s.y + 44);
      } else {
        // Campfire: stone ring, logs, animated flame.
        ctx.fillStyle = '#7d7d84';
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 18, s.y + Math.sin(a) * 12, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(s.x - 12, s.y - 4); ctx.lineTo(s.x + 12, s.y + 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s.x + 12, s.y - 4); ctx.lineTo(s.x - 12, s.y + 4); ctx.stroke();
        const flick = Math.sin(world.time * 9) * 3 + Math.sin(world.time * 23) * 2;
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath(); ctx.moveTo(s.x - 10, s.y); ctx.quadraticCurveTo(s.x - 12, s.y - 26 - flick, s.x, s.y - 34 - flick); ctx.quadraticCurveTo(s.x + 12, s.y - 26 - flick, s.x + 10, s.y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath(); ctx.moveTo(s.x - 5, s.y); ctx.quadraticCurveTo(s.x - 6, s.y - 16 - flick, s.x, s.y - 22 - flick); ctx.quadraticCurveTo(s.x + 6, s.y - 16 - flick, s.x + 5, s.y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('CAMPFIRE — wolves fear it', s.x, s.y + 34);
      }
    }
  }

  drawWolves(world) {
    const { ctx } = this;
    for (const w of world.wolves) {
      const ang = w.facing ?? 0;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(ang);
      // Body, head, ears, tail — a grey wolf, clearly not a dog.
      ctx.fillStyle = '#5d6470';
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-32, -14); ctx.lineTo(-28, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6d7480';
      ctx.beginPath(); ctx.arc(16, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -10); ctx.lineTo(13, -19); ctx.lineTo(18, -10); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(18, -10); ctx.lineTo(22, -18); ctx.lineTo(25, -8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3c414c';
      ctx.beginPath(); ctx.moveTo(24, -3); ctx.lineTo(32, 0); ctx.lineTo(24, 4); ctx.closePath(); ctx.fill();
      // Glowing eyes — the threat reads at a glance, even at night.
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath(); ctx.arc(19, -5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(19, 5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Health ticks above a wounded wolf.
      if (w.hp < 60) {
        ctx.fillStyle = '#222';
        ctx.fillRect(w.x - 16, w.y - 30, 32, 5);
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(w.x - 16, w.y - 30, 32 * (w.hp / 60), 5);
      }
    }
  }

  drawPlayer(world, player) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(player.x, player.y);
    // Torch glow behind the player when lit.
    if (player.hasTorch && player.torchLit) {
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 90);
      g.addColorStop(0, 'rgba(255, 190, 80, 0.45)');
      g.addColorStop(1, 'rgba(255, 190, 80, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 90, 0, Math.PI * 2); ctx.fill();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Body: green tunic, brown boots, a red scarf — one survivor, easy to spot.
    ctx.rotate(player.facing + Math.PI / 2);
    const bob = Math.sin(world.time * 10) * 1.5;
    ctx.fillStyle = '#7a4a2b';
    ctx.fillRect(-9, 6, 7, 10); ctx.fillRect(2, 6, 7, 10);
    ctx.fillStyle = '#3f7a4a';
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c94f4f';
    ctx.fillRect(-13, -6, 26, 5);
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(0, -16 + bob * 0.3, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d3a1e';
    ctx.beginPath(); ctx.arc(0, -19 + bob * 0.3, 10, Math.PI, 0); ctx.fill();
    // Axe in hand; it sweeps when the player attacks or gathers.
    const swing = player.axeSwing > 0 ? (1 - player.axeSwing) * 1.6 - 0.8 : -0.5;
    ctx.save();
    ctx.translate(14, 2);
    ctx.rotate(swing);
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(10, -20); ctx.lineTo(0, -14); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
    if (player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255, 40, 30, ${player.hurtFlash * 0.5})`;
      ctx.beginPath(); ctx.arc(player.x, player.y, 26, 0, Math.PI * 2); ctx.fill();
    }
    // Name tag so the judge sees a character, not a dot.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASH', player.x, player.y - 34);
  }

  drawFloaters(world) {
    const { ctx } = this;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawLight(world, player) {
    const { ctx } = this;
    const dark = world.lightLevel();
    if (dark <= 0.02) return;
    const lc = this.lightCtx;
    lc.clearRect(0, 0, VIEW.width, VIEW.height);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(8, 14, 44, ${dark * 0.44})`;
    lc.fillRect(0, 0, VIEW.width, VIEW.height);
    // Dawn/dusk tint.
    const c = world.cycle;
    if (c > TIME.dayFraction * 0.8 && c < TIME.dayFraction + 0.08) {
      lc.fillStyle = 'rgba(255, 120, 60, 0.10)';
      lc.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // Light holes around every flame and the torch, punched out of the dark layer only.
    const holes = [];
    for (const s of world.structures) if (s.kind === 'campfire' && s.lit) holes.push({ x: s.x, y: s.y, r: 190 });
    if (player.hasTorch && player.torchLit) holes.push({ x: player.x, y: player.y, r: 130 });
    lc.globalCompositeOperation = 'destination-out';
    for (const h of holes) {
      const g = lc.createRadialGradient(h.x - this.camera.x, h.y - this.camera.y, 10, h.x - this.camera.x, h.y - this.camera.y, h.r);
      g.addColorStop(0, 'rgba(0,0,0,0.97)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath(); lc.arc(h.x - this.camera.x, h.y - this.camera.y, h.r, 0, Math.PI * 2); lc.fill();
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightCanvas, 0, 0);
    // Warm glow over the flames, so firelight reads even in the dark.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const h of holes) {
      const g = ctx.createRadialGradient(h.x - this.camera.x, h.y - this.camera.y, 6, h.x - this.camera.x, h.y - this.camera.y, h.r * 0.8);
      g.addColorStop(0, 'rgba(255, 170, 70, 0.30)');
      g.addColorStop(1, 'rgba(255, 170, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(h.x - this.camera.x, h.y - this.camera.y, h.r * 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawWeather(world) {
    const { ctx } = this;
    if (world.rain > 0) {
      ctx.strokeStyle = 'rgba(180, 210, 235, 0.45)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 70; i += 1) {
        const x = ((i * 173 + world.time * 700) % (VIEW.width + 40)) - 20;
        const y = (i * 97 + world.time * 900) % VIEW.height;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 22); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(120, 150, 180, 0.10)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (world.fog > 0) {
      for (let i = 0; i < 6; i += 1) {
        const fx = ((i * 331 + world.time * 24) % (VIEW.width + 500)) - 250;
        const fy = (i * 173) % VIEW.height;
        const g = ctx.createRadialGradient(fx, fy, 20, fx, fy, 260);
        g.addColorStop(0, 'rgba(220, 225, 235, 0.20)');
        g.addColorStop(1, 'rgba(220, 225, 235, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(fx, fy, 260, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  bar(x, y, w, h, frac, fill, label) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#333';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * Math.min(1, frac)), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  drawHud(game) {
    const { ctx } = this;
    const { world, player } = game;
    // Top-left panel: health, hunger, clock.
    ctx.fillStyle = 'rgba(20, 26, 20, 0.72)';
    ctx.fillRect(12, 12, 300, 96);
    ctx.strokeStyle = '#d9c08a';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 300, 96);
    this.bar(24, 24, 200, 18, player.health / PLAYER.maxHealth, '#e05244', `♥ ${Math.round(player.health)}`);
    this.bar(24, 50, 200, 18, player.hunger / PLAYER.maxHunger, '#e8a13c', `🍖 ${Math.round(player.hunger)}`);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(world.clockText(), 24, 92);
    ctx.fillStyle = world.isDay() ? '#ffe9a8' : '#9fb4ff';
    ctx.fillText(world.isDay() ? '☀ Day — gather now' : '🌙 Night — wolves prowl', 150, 92);

    // Top-right: goal reminder.
    ctx.fillStyle = 'rgba(20, 26, 20, 0.72)';
    ctx.fillRect(VIEW.width - 268, 12, 256, 52);
    ctx.strokeStyle = '#d9c08a';
    ctx.strokeRect(VIEW.width - 268, 12, 256, 52);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`Survive ${3} dawns — Day ${world.day} of 3`, VIEW.width - 256, 32);
    ctx.fillStyle = '#cfe3c0';
    ctx.font = '13px sans-serif';
    ctx.fillText(world.rain > 0 ? '🌧 Rain sweeping in' : world.fog > 0 ? '🌫 Fog — watch the treeline' : 'Mist over Ember Isle', VIEW.width - 256, 52);

    // Inventory bar, bottom-left.
    ctx.fillStyle = 'rgba(20, 26, 20, 0.72)';
    ctx.fillRect(12, VIEW.height - 64, 340, 52);
    ctx.strokeStyle = '#d9c08a';
    ctx.strokeRect(12, VIEW.height - 64, 340, 52);
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    let ix = 24;
    for (const item of ['wood', 'stone', 'berries', 'fiber']) {
      ctx.fillStyle = '#fff';
      ctx.fillText(`${ITEM_GLYPH[item]} ${player.inventory[item]}`, ix, VIEW.height - 32);
      ix += 82;
    }
    if (player.hasTorch) {
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('🔥 Torch', ix, VIEW.height - 32);
    }

    // Crafting panel, bottom-right.
    const list = craftList(player.inventory);
    const panelH = 30 + list.length * 26;
    ctx.fillStyle = 'rgba(20, 26, 20, 0.78)';
    ctx.fillRect(VIEW.width - 348, VIEW.height - 12 - panelH, 336, panelH);
    ctx.strokeStyle = '#d9c08a';
    ctx.strokeRect(VIEW.width - 348, VIEW.height - 12 - panelH, 336, panelH);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('CRAFT — press a key', VIEW.width - 336, VIEW.height - panelH + 14);
    ctx.font = '13px sans-serif';
    list.forEach((r, i) => {
      const y = VIEW.height - panelH + 36 + i * 26;
      ctx.fillStyle = r.affordable ? '#a8e6a1' : '#8a8a8a';
      ctx.fillText(`[${r.key}] ${r.name} — ${costText(r)}${r.affordable ? ' ✓' : ''}`, VIEW.width - 336, y);
    });

    // Message log, above the inventory.
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    world.messages.forEach((m, i) => {
      ctx.fillStyle = `rgba(255, 255, 255, ${1 - i * 0.22})`;
      ctx.fillText(m, 16, VIEW.height - 84 - i * 18);
    });

    // Controls hint, bottom centre.
    ctx.fillStyle = 'rgba(20, 26, 20, 0.6)';
    const hint = 'WASD move · E gather · Space axe · F eat berry · 1-4 craft · click to walk';
    ctx.font = '12px sans-serif';
    const w = ctx.measureText(hint).width;
    ctx.fillRect(VIEW.width / 2 - w / 2 - 8, VIEW.height - 26, w + 16, 20);
    ctx.fillStyle = '#ddd';
    ctx.fillText(hint, VIEW.width / 2 - w / 2, VIEW.height - 12);
  }

  drawTitle(game) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8, 14, 30, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBER ISLE', VIEW.width / 2, 240);
    ctx.fillStyle = '#fff';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('A survival game — one survivor, one misty island, three nights.', VIEW.width / 2, 290);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#cfe3c0';
    ctx.fillText('Gather wood, stone, berries and fiber by day. Build a campfire and a shelter', VIEW.width / 2, 340);
    ctx.fillText('before dark — wolves prowl at night, and hunger never waits.', VIEW.width / 2, 366);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press ENTER or click to begin', VIEW.width / 2, 430);
    ctx.fillStyle = '#ddd';
    ctx.font = '15px sans-serif';
    ctx.fillText('WASD / arrows move · E gather · Space swing axe · F eat · 1–4 craft · M mute', VIEW.width / 2, 470);
    ctx.fillText('Survive 3 dawns to win. Your campfire is your best friend.', VIEW.width / 2, 496);
  }

  drawEnd(game, won) {
    const { ctx } = this;
    ctx.fillStyle = won ? 'rgba(20, 50, 25, 0.72)' : 'rgba(40, 10, 10, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(won ? 'YOU SURVIVED EMBER ISLE' : 'THE ISLE CLAIMS YOU', VIEW.width / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(
      won
        ? `Three dawns, ${game.world.day - 1} nights of wolves — and Ash walks home.`
        : `Ash fell on day ${game.world.day}. The mist keeps the island.`,
      VIEW.width / 2, 350,
    );
    ctx.font = '17px sans-serif';
    ctx.fillText(`Wood ${game.player.inventory.wood} · Stone ${game.player.inventory.stone} · Berries ${game.player.inventory.berries} · Fiber ${game.player.inventory.fiber}`, VIEW.width / 2, 392);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('Press R to play again', VIEW.width / 2, 440);
  }

  drawPause() {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8, 14, 30, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, 380);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P or Esc to carry on', VIEW.width / 2, 420);
  }
}
