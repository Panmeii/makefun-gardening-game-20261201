// Sunnypatch Valley — boot and the one loop: input is read every frame, the
// world changes only through its own rules, and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over
// and the harvest festival (win).
//
// ?seed=N fixes the weather, weeds and pests. ?shot=start|play|harvest|end|win
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot. ?test=1 runs a scripted pass
// over the real rules and writes window.__testResult for the self-test.
import { BEST_KEY, CROP_ORDER, ENERGY_PER_DAY, LAYOUT, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN, plotAt } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, ACTION_TOOL_BASKET, ACTION_TOOL_CAN, ACTION_TOOL_SHOVEL, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, endDayRect, shopRowRect, toolRect } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const testMode = params.get('test') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** A point inside a rectangle. */
function inside(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.tool, scene.selectedSeed, scene.mouse);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/**
 * The scripted self-test: it plays the real rules through the same calls a
 * click makes, and records whether each mechanic behaved. It never touches the
 * renderer, so it runs the same in a headless browser.
 */
function runSelfTest() {
  const results = {};
  const check = (name, ok) => { results[name] = !!ok; };
  world.reset();
  const s = world.state;
  check('startsWithSeeds', s.seeds.lettuce === 3 && s.coins === 40 && s.hearts === 3 && s.energy === ENERGY_PER_DAY);
  // Planting spends a seed and energy and fills the bed.
  const planted = world.plant(0, 'lettuce');
  check('plantWorks', planted && s.plots[0].crop && s.plots[0].crop.type === 'lettuce' && s.seeds.lettuce === 2);
  // Planting on a full bed is refused.
  check('plantOccupiedRefused', world.plant(0, 'carrot') === false);
  // Watering soaks the soil and spends energy.
  const before = s.plots[0].moisture;
  const watered = world.water(0);
  check('waterWorks', watered && s.plots[0].moisture > before);
  // A watered sprout grows when the day ends.
  world.endDay();
  check('growthAfterWateredDay', s.plots[0].crop && s.plots[0].crop.growth >= 1);
  check('dayAdvanced', s.day === 2 && s.energy === ENERGY_PER_DAY);
  // A ripe crop sells: force one ripe, harvest it, coins and score must rise.
  s.plots[1].crop = { type: 'tomato', growth: 4, stage: 3 };
  const coinsBefore = s.coins;
  const scoreBefore = s.score;
  const harvested = world.harvest(1);
  check('harvestRipeWorks', harvested && s.coins > coinsBefore && s.score > scoreBefore && s.harvest.tomato === 1);
  // Buying a seed costs coins and adds one.
  const coins2 = s.coins;
  const bought = world.buySeed('pumpkin');
  check('buySeedWorks', bought && s.coins === coins2 - 8 && s.seeds.pumpkin === 1);
  // A thirsty crop withers after two dry mornings.
  s.plots[2].crop = { type: 'carrot', growth: 0, stage: 0 };
  s.plots[2].moisture = 0;
  s.plots[2].dryDays = 1;
  world.endDay();
  check('witherOnThirst', s.plots[2].crop === null);
  // Missing three season quotas in a row ends the game with no hearts left.
  world.reset();
  let guard = 0;
  while (!s.over && guard < 60) { world.endDay(); guard += 1; }
  check('gameOverAfterMissedQuotas', s.over === true && s.hearts === 0);
  // A staged play scene shows crops at several stages with coins earned.
  const scene = stageShot('play', world);
  const stages = new Set(world.state.plots.filter((p) => p.crop).map((p) => p.crop.stage));
  check('playSceneHasStages', stages.size >= 3);
  check('playSceneEarnedCoins', world.state.score > 0 || world.state.coins > 0);
  check('playSceneIsPlayScreen', scene.screen === SCREEN_PLAY);
  results.passed = Object.values(results).every(Boolean);
  window.__testResult = results;
  document.title = `TEST ${results.passed ? 'PASS' : 'FAIL'}: ${JSON.stringify(results)}`;
}

function runGame() {
  const input = createInput(canvas);
  // A handle for the scripted self-test and browser play-tests to read the
  // live state; the game never reads it back.
  window.__game = { world, screen: () => screen };
  let screen = SCREEN_TITLE;
  let best = readBest();
  let tool = 'can';
  let selectedSeed = 'lettuce';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    tool = 'can';
    selectedSeed = 'lettuce';
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed, water it, harvest it.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won ? `Harvest Festival! Final score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function useToolOnPlot(index) {
    const state = world.state;
    if (tool === 'can') {
      if (world.water(index)) audio.water();
      else audio.error();
    } else if (tool === 'shovel') {
      if (world.clear(index)) audio.plant();
      else audio.error();
    } else if (tool === 'basket') {
      if (world.harvest(index)) { audio.harvest(); audio.coin(); }
      else audio.error();
    }
    // The can doubles as the planter when a seed is in hand and the bed is empty.
    if (tool === 'can' && selectedSeed && !state.plots[index].crop && state.seeds[selectedSeed] > 0) {
      if (world.plant(index, selectedSeed)) audio.plant();
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
        startGame();
        continue;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        continue;
      }
      // The seed shop: pick a seed (left click) — clicking the same row again
      // buys one more seed of that kind.
      let handled = false;
      for (let i = 0; i < CROP_ORDER.length; i += 1) {
        if (inside(click, shopRowRect(i))) {
          const type = CROP_ORDER[i];
          if (selectedSeed === type && world.state.seeds[type] > 0) world.buySeed(type);
          selectedSeed = type;
          handled = true;
          break;
        }
      }
      if (handled) continue;
      // The tool buttons.
      for (let i = 0; i < 3; i += 1) {
        if (inside(click, toolRect(i))) {
          tool = ['can', 'shovel', 'basket'][i];
          handled = true;
          break;
        }
      }
      if (handled) continue;
      // End Day.
      if (inside(click, endDayRect())) {
        const events = world.endDay();
        audio.day();
        if (events & EVENT_OVER) endGame(false);
        else if (events & EVENT_WIN) endGame(true);
        continue;
      }
      // A bed: the active tool does its work there.
      const index = plotAt(click.x, click.y);
      if (index >= 0) useToolOnPlot(index);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const seedKey = input.takeSeedKey();
    if (seedKey >= 0 && seedKey < CROP_ORDER.length) selectedSeed = CROP_ORDER[seedKey];
    if (actions & ACTION_TOOL_CAN) tool = 'can';
    if (actions & ACTION_TOOL_SHOVEL) tool = 'shovel';
    if (actions & ACTION_TOOL_BASKET) tool = 'basket';
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      const events = world.endDay();
      audio.day();
      if (events & EVENT_OVER) endGame(false);
      else if (events & EVENT_WIN) endGame(true);
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, tool, selectedSeed, input.mouse);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunnypatch Valley. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (testMode) runSelfTest();
else if (shot) runShot(shot);
else runGame();
