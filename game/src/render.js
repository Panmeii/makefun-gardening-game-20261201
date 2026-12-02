// Sunnypatch Valley — everything the player sees, painted on one canvas:
// the sky and beds, the crops at each of their four stages, the watering can in
// the gardener's hand, and the panels around the garden: the seed shop, the
// harvest basket, the season calendar, the quota bar and the day's log line.
import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, FIELD, FONT, GRID, LAYOUT, PALETTE,
  SEASONS, SEASON_QUOTAS, TOOLS, TOOL_NAMES, WEATHERS,
} from './config.js';
import { cropInSeason, plotRect, sellPrice } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const SHOP = { x: 10, y: 88, w: LAYOUT.sideBar - 4, itemH: 62 };
const BASKET = { x: 10, y: 502, w: LAYOUT.sideBar - 4, h: 128 };
const TOOLBAR = { y: LAYOUT.toolBar, h: 124 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour, weight = '600', align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Where each shop row and tool button sits, so clicks can find them too. */
export function shopRowRect(index) {
  return { x: SHOP.x + 6, y: SHOP.y + 30 + index * SHOP.itemH, w: SHOP.w - 12, h: SHOP.itemH - 6 };
}
export function toolRect(index) {
  return { x: 248 + index * 150, y: TOOLBAR.y + 10, w: 140, h: 56 };
}
export function endDayRect() {
  return { x: 1090, y: TOOLBAR.y + 10, w: 150, h: 56 };
}
export function seedButtonRect(index) {
  return shopRowRect(index);
}

function drawSky(ctx, seasonIndex, weather) {
  const season = SEASONS[seasonIndex];
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, season.sky);
  grad.addColorStop(0.55, '#eaf7d8');
  grad.addColorStop(1, '#cfe8a8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun, and a cloud or two that drift with the weather.
  ctx.fillStyle = weather === 'rainy' ? '#f5d76e' : '#ffd93b';
  ctx.beginPath();
  ctx.arc(1180, 46, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[180, 34, 1], [520, 26, 0.7], [880, 40, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (weather === 'rainy') {
    ctx.strokeStyle = 'rgba(90,140,200,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const x = 60 + i * 88;
      ctx.beginPath();
      ctx.moveTo(x, 60);
      ctx.lineTo(x - 6, 74);
      ctx.stroke();
    }
  }
  // The lawn the beds sit on.
  ctx.fillStyle = season.grass;
  roundRect(ctx, GRID.x - 14, GRID.y - 14, GRID.w + 28, GRID.h + 28, 16);
  ctx.fill();
}

/** One crop at one of its four stages, drawn from simple shapes. */
function drawCrop(ctx, type, stage, cx, baseY, size) {
  const crop = CROPS[type];
  ctx.lineWidth = 2;
  if (stage === 0) {
    // A sprout: two small leaves on a stem.
    ctx.strokeStyle = '#2f7d3a';
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY - size * 0.45);
    ctx.stroke();
    ctx.fillStyle = '#7ed957';
    ctx.beginPath();
    ctx.ellipse(cx - size * 0.16, baseY - size * 0.42, size * 0.18, size * 0.1, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + size * 0.16, baseY - size * 0.42, size * 0.18, size * 0.1, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Leaves every stage from here on; the fruit is what tells crops apart.
  ctx.fillStyle = '#3f9e4d';
  for (const [dx, dy, r] of [[-0.22, -0.28, 0.2], [0.22, -0.3, 0.2], [0, -0.42, 0.24]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * size, baseY + dy * size, r * size, r * size * 0.7, dx, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#2f7d3a';
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx, baseY - size * 0.5);
  ctx.stroke();
  if (stage === 1) return;
  if (stage === 2) {
    // Buds: small pale dots where the fruit will be.
    ctx.fillStyle = '#fff3b0';
    for (const [dx, dy] of [[-0.18, -0.34], [0.18, -0.36], [0, -0.5]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * size, baseY + dy * size, size * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Ripe: each crop's own fruit, drawn big enough to read at a glance.
  ctx.fillStyle = crop.fruit;
  if (type === 'sunflower') {
    ctx.beginPath();
    ctx.arc(cx, baseY - size * 0.52, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(cx, baseY - size * 0.52, size * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'pumpkin') {
    ctx.beginPath();
    ctx.ellipse(cx, baseY - size * 0.32, size * 0.34, size * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c96a12';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - size * 0.56);
    ctx.lineTo(cx, baseY - size * 0.62);
    ctx.stroke();
  } else if (type === 'carrot') {
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.16, baseY - size * 0.3);
    ctx.lineTo(cx + size * 0.16, baseY - size * 0.3);
    ctx.lineTo(cx, baseY - size * 0.02);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'lettuce') {
    ctx.beginPath();
    ctx.arc(cx, baseY - size * 0.3, size * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8e063';
    ctx.beginPath();
    ctx.arc(cx - size * 0.08, baseY - size * 0.36, size * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'strawberry') {
    for (const [dx, dy] of [[-0.16, -0.34], [0.16, -0.36], [0, -0.5]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * size, baseY + dy * size - size * 0.1);
      ctx.arc(cx + dx * size, baseY + dy * size, size * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Tomato (and the default round fruit).
    for (const [dx, dy] of [[-0.16, -0.32], [0.16, -0.34], [0, -0.48]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * size, baseY + dy * size, size * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWeed(ctx, cx, baseY, size) {
  ctx.strokeStyle = '#2f7d3a';
  ctx.lineWidth = 3;
  for (const dx of [-0.2, -0.07, 0.07, 0.2]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * size, baseY);
    ctx.quadraticCurveTo(cx + dx * size * 1.6, baseY - size * 0.3, cx + dx * size * 1.4, baseY - size * 0.5);
    ctx.stroke();
  }
}

function drawPest(ctx, cx, baseY, size) {
  ctx.fillStyle = '#5b3a8c';
  ctx.beginPath();
  ctx.ellipse(cx + size * 0.2, baseY - size * 0.08, size * 0.12, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b3a8c';
  ctx.lineWidth = 1.5;
  for (const dy of [-0.06, 0, 0.06]) {
    ctx.beginPath();
    ctx.moveTo(cx + size * 0.2, baseY + dy * size - size * 0.08);
    ctx.lineTo(cx + size * 0.32, baseY + dy * size - size * 0.14);
    ctx.stroke();
  }
}

/** The watering can, drawn at the pointer when the can is the active tool. */
function drawWateringCan(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3a86d8';
  ctx.strokeStyle = '#2a5f9e';
  ctx.lineWidth = 2;
  // Body.
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(14, -8);
  ctx.lineTo(10, 14);
  ctx.lineTo(-12, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spout, tipped down toward the soil.
  ctx.beginPath();
  ctx.moveTo(12, -2);
  ctx.lineTo(30, 6);
  ctx.lineTo(28, 12);
  ctx.lineTo(10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Handle.
  ctx.beginPath();
  ctx.arc(-14, 2, 9, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  // Droplets falling from the spout.
  ctx.fillStyle = '#7ec8f7';
  for (const [dx, dy] of [[34, 16], [40, 24], [30, 28]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTopBar(ctx, state, best) {
  panel(ctx, 8, 8, FIELD.width - 16, 62);
  text(ctx, '🌻 Sunnypatch Valley', 22, 46, 24, PALETTE.ink, '800');
  // The season calendar: four season chips, then the ten days of this season.
  const season = SEASONS[state.season];
  let cx = 330;
  for (let i = 0; i < 4; i += 1) {
    const s = SEASONS[i];
    ctx.fillStyle = i === state.season ? '#ffe9a8' : '#f3ead2';
    ctx.strokeStyle = i === state.season ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = i === state.season ? 3 : 1.5;
    roundRect(ctx, cx, 20, 62, 38, 8);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${s.icon} ${s.short}`, cx + 31, 44, 13, PALETTE.ink, '700', 'center');
    cx += 68;
  }
  text(ctx, `${season.name} · Day ${state.day}/${DAYS_PER_SEASON}`, 616, 34, 14, PALETTE.muted, '700');
  for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
    const dx = 616 + (d - 1) * 20;
    ctx.fillStyle = d < state.day ? PALETTE.green : d === state.day ? PALETTE.gold : '#e8dfc8';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, dx, 40, 17, 17, 5);
    ctx.fill();
    ctx.stroke();
    text(ctx, String(d), dx + 8.5, 53, 10, d === state.day ? PALETTE.ink : PALETTE.muted, '700', 'center');
  }
  // Coins, score, hearts, energy — the numbers that say how the season goes.
  text(ctx, `🪙 ${state.coins}`, 850, 34, 18, PALETTE.ink, '800');
  text(ctx, `Score ${state.score}`, 850, 56, 13, PALETTE.muted, '700');
  text(ctx, `Best ${best}`, 960, 56, 13, PALETTE.muted, '700');
  text(ctx, '❤️'.repeat(Math.max(0, state.hearts)) + '🖤'.repeat(Math.max(0, 3 - state.hearts)), 960, 34, 16, PALETTE.ink, '700');
  text(ctx, `⚡ ${state.energy}/${20}`, 1120, 34, 16, PALETTE.ink, '800');
  ctx.fillStyle = '#e8dfc8';
  roundRect(ctx, 1120, 42, 130, 10, 5);
  ctx.fill();
  ctx.fillStyle = state.energy > 5 ? PALETTE.green : PALETTE.red;
  roundRect(ctx, 1120, 42, 130 * Math.max(0, state.energy / 20), 10, 5);
  ctx.fill();
}

function drawShop(ctx, state, selectedSeed) {
  panel(ctx, SHOP.x, SHOP.y, SHOP.w, 408);
  text(ctx, '🌱 Seed Shop', SHOP.x + 12, SHOP.y + 22, 15, PALETTE.ink, '800');
  text(ctx, 'Click a seed, then a bed', SHOP.x + 12, SHOP.y + 40, 11, PALETTE.muted, '600');
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const type = CROP_ORDER[i];
    const crop = CROPS[type];
    const r = shopRowRect(i);
    const selected = selectedSeed === type;
    ctx.fillStyle = selected ? '#ffe9a8' : '#fdf6e3';
    ctx.strokeStyle = selected ? PALETTE.gold : '#e0d3ae';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.stroke();
    text(ctx, crop.emoji, r.x + 8, r.y + 34, 24, PALETTE.ink);
    text(ctx, crop.name, r.x + 40, r.y + 20, 14, PALETTE.ink, '700');
    const bonus = cropInSeason(type, state.season) ? ' ★ in season!' : '';
    text(ctx, `${crop.days}d · ${crop.seed}c → ${sellPrice(type, state.season)}c${bonus}`, r.x + 40, r.y + 38, 11, cropInSeason(type, state.season) ? '#b8860b' : PALETTE.muted, '600');
    text(ctx, `×${state.seeds[type]}`, r.x + r.w - 10, r.y + 30, 16, state.seeds[type] > 0 ? PALETTE.ink : PALETTE.red, '800', 'right');
    text(ctx, `buy ${crop.seed}c`, r.x + r.w - 10, r.y + 48, 10, PALETTE.muted, '600', 'right');
  }
}

function drawBasket(ctx, state) {
  panel(ctx, BASKET.x, BASKET.y, BASKET.w, BASKET.h);
  text(ctx, '🧺 Harvest Basket', BASKET.x + 12, BASKET.y + 22, 15, PALETTE.ink, '800');
  const parts = CROP_ORDER.filter((t) => state.harvest[t] > 0).map((t) => `${CROPS[t].emoji}×${state.harvest[t]}`);
  if (parts.length === 0) {
    text(ctx, 'Nothing harvested yet.', BASKET.x + 12, BASKET.y + 46, 12, PALETTE.muted, '600');
  } else {
    text(ctx, parts.slice(0, 3).join('  '), BASKET.x + 12, BASKET.y + 46, 12, PALETTE.muted, '600');
    if (parts.length > 3) text(ctx, parts.slice(3).join('  '), BASKET.x + 12, BASKET.y + 64, 12, PALETTE.muted, '600');
  }
  text(ctx, `Harvested: ${state.harvested} · Planted: ${state.planted}`, BASKET.x + 12, BASKET.y + 86, 12, PALETTE.muted, '600');
  text(ctx, `Watered: ${state.watered} · Days played: ${state.daysPlayed}`, BASKET.x + 12, BASKET.y + 106, 12, PALETTE.muted, '600');
}

function drawBeds(ctx, state) {
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    const r = plotRect(i);
    // Soil: dark and damp when watered, pale and dry when thirsty.
    const wet = plot.moisture / 100;
    ctx.fillStyle = wet >= 0.3 ? PALETTE.soilWet : PALETTE.soilDry;
    ctx.strokeStyle = PALETTE.soilEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.stroke();
    // Tilled furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx.lineWidth = 2;
    for (let f = 1; f <= 2; f += 1) {
      ctx.beginPath();
      ctx.moveTo(r.x + 8, r.y + (r.h / 3) * f);
      ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 3) * f);
      ctx.stroke();
    }
    // Moisture bar along the bottom of the bed.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, r.x + 8, r.y + r.h - 12, r.w - 16, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#5aa9e6';
    roundRect(ctx, r.x + 8, r.y + r.h - 12, (r.w - 16) * wet, 6, 3);
    ctx.fill();
    const cx = r.x + r.w / 2;
    const baseY = r.y + r.h - 16;
    if (plot.crop) drawCrop(ctx, plot.crop.type, plot.crop.stage, cx, baseY, 46);
    if (plot.weed) drawWeed(ctx, cx - 26, baseY, 30);
    if (plot.pest) drawPest(ctx, cx, baseY, 40);
    if (plot.crop && plot.crop.stage === 3) {
      text(ctx, 'RIPE!', cx, r.y + 18, 12, '#ffe9a8', '800', 'center');
    }
  }
}

function drawToolbar(ctx, state, tool, selectedSeed, mouse) {
  panel(ctx, 238, TOOLBAR.y, 1014, TOOLBAR.h);
  text(ctx, 'Tools — click one, then click a bed', 252, TOOLBAR.y + 22, 13, PALETTE.muted, '700');
  for (let i = 0; i < TOOLS.length; i += 1) {
    const t = TOOLS[i];
    const r = toolRect(i);
    const active = tool === t;
    ctx.fillStyle = active ? '#d6ecff' : '#fdf6e3';
    ctx.strokeStyle = active ? PALETTE.blue : PALETTE.panelEdge;
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();
    const icon = t === 'can' ? '💧' : t === 'shovel' ? '⛏️' : '🧺';
    text(ctx, `${icon} ${TOOL_NAMES[t]}`, r.x + 70, r.y + 24, 14, PALETTE.ink, '700', 'center');
    const hint = t === 'can' ? 'Q · waters a bed' : t === 'shovel' ? 'W · clears weeds' : 'R · picks ripe crops';
    text(ctx, hint, r.x + 70, r.y + 44, 11, PALETTE.muted, '600', 'center');
  }
  // The seed in hand, and the watering can the gardener carries.
  text(ctx, `In hand: ${selectedSeed ? `${CROPS[selectedSeed].emoji} ${CROPS[selectedSeed].name} seeds` : 'no seed selected'}`, 700, TOOLBAR.y + 32, 14, PALETTE.ink, '700');
  text(ctx, `Weather: ${WEATHERS[state.weather].icon} ${WEATHERS[state.weather].name} today · ${WEATHERS[state.tomorrow].icon} ${WEATHERS[state.tomorrow].name} tomorrow`, 700, TOOLBAR.y + 54, 12, PALETTE.muted, '600');
  // Season quota: the bar the whole season is played against.
  const quota = SEASON_QUOTAS[state.season];
  text(ctx, `${SEASONS[state.season].name} quota: ${state.seasonEarned}/${quota} coins`, 700, TOOLBAR.y + 82, 13, PALETTE.ink, '700');
  ctx.fillStyle = '#e8dfc8';
  roundRect(ctx, 700, TOOLBAR.y + 90, 340, 12, 6);
  ctx.fill();
  ctx.fillStyle = state.seasonEarned >= quota ? PALETTE.green : PALETTE.gold;
  roundRect(ctx, 700, TOOLBAR.y + 90, 340 * Math.min(1, state.seasonEarned / quota), 12, 6);
  ctx.fill();
  // End Day button.
  const end = endDayRect();
  ctx.fillStyle = PALETTE.green;
  ctx.strokeStyle = '#2f7d3a';
  ctx.lineWidth = 2;
  roundRect(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.fill();
  ctx.stroke();
  text(ctx, '🌙 End Day', end.x + 75, end.y + 24, 15, '#ffffff', '800', 'center');
  text(ctx, 'key N / Space', end.x + 75, end.y + 44, 11, '#e8f5e9', '600', 'center');
  // The day's log line, under the toolbar.
  text(ctx, `💬 ${state.log}`, 252, TOOLBAR.y + 112, 13, PALETTE.ink, '600');
  // The watering can follows the pointer while the can is the active tool.
  if (tool === 'can' && mouse.inside) drawWateringCan(ctx, mouse.x - 4, mouse.y - 18, 1);
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(20, 30, 20, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 340, 150, 600, 400);
  ctx.fillStyle = accent;
  roundRect(ctx, 340, 150, 600, 8, 4);
  ctx.fill();
  text(ctx, title, 640, 220, 34, PALETTE.ink, '800', 'center');
  let y = 268;
  for (const line of lines) {
    text(ctx, line, 640, y, 16, PALETTE.ink, '600', 'center');
    y += 30;
  }
  text(ctx, 'Press Space or click to continue', 640, 500, 14, PALETTE.muted, '700', 'center');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, screen, best, tool, selectedSeed, mouse) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawSky(ctx, state.season, state.weather);
    drawTopBar(ctx, state, best);
    drawShop(ctx, state, selectedSeed);
    drawBasket(ctx, state);
    drawBeds(ctx, state);
    drawToolbar(ctx, state, tool, selectedSeed, mouse);
    if (screen === SCREEN_TITLE) {
      drawOverlay(ctx, '🌻 Sunnypatch Valley', [
        'Grow a garden through four seasons — Spring to Winter.',
        'Plant seeds, water them with your can, pull the weeds,',
        'and harvest ripe crops before the season quota runs out.',
        '',
        'Click a seed, click a bed to plant. Q: can · W: shovel · R: basket.',
        'N or Space ends the day. Miss a quota and you lose a heart —',
        'lose all three hearts and the garden is over.',
      ], PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(ctx, 'Paused', ['The garden waits for you.', 'Press P or Space to keep gardening.'], PALETTE.blue);
    } else if (screen === SCREEN_OVER) {
      drawOverlay(ctx, 'The Garden Faded…', [
        `Three hearts lost — the season quotas were too much this year.`,
        `Final score: ${state.score} coins · ${state.harvested} crops harvested`,
        `across ${state.daysPlayed} days in Sunnypatch Valley.`,
        '',
        'A new year, a new garden — try a different planting plan.',
      ], PALETTE.red);
    } else if (screen === SCREEN_WIN) {
      drawOverlay(ctx, '🎉 Harvest Festival!', [
        `A full year of gardening — all four seasons complete!`,
        `Final score: ${state.score} coins · ${state.harvested} crops harvested`,
        `across ${state.daysPlayed} days. The valley eats well this winter.`,
      ], PALETTE.gold);
    }
  }

  return { draw };
}
