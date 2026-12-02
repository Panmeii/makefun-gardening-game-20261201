// Sunnypatch Valley — the garden itself: plots, crops, seasons, weather, coins
// and hearts. Nothing here touches the screen; render.js paints this state and
// input.js turns clicks into these calls, so the same rules drive the game, the
// staged screenshots and the scripted self-test.
import {
  CROPS, CROP_ORDER, DAYS_PER_SEASON, DRY_DAYS_TO_WITHER, DRY_PER_DAY,
  ENERGY_HARVEST, ENERGY_PER_DAY, ENERGY_PLANT, ENERGY_SHOVEL, ENERGY_WATER,
  GRID, SEASONS, SEASON_CLEAR_BONUS, SEASON_QUOTAS, START_COINS, START_HEARTS,
  START_SEEDS, WATERED_AT, WATER_AMOUNT, WEATHERS,
} from './config.js';
import { randomInt, randomPick } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1 << 0;
export const EVENT_WIN = 1 << 1;
export const EVENT_DAY = 1 << 2;
export const EVENT_ERROR = 1 << 3;

const WEATHER_TABLE = ['sunny', 'sunny', 'sunny', 'cloudy', 'cloudy', 'rainy'];

/** A fresh empty plot: damp soil, nothing planted, no weed, no pest. */
function freshPlot() {
  return { crop: null, moisture: 40, weed: false, pest: false, dryDays: 0 };
}

/** Is this crop the season's favourite right now? */
export function cropInSeason(type, seasonIndex) {
  return SEASONS[seasonIndex].bonus === type;
}

/** What one ripe crop sells for in this season (favourites pay half again). */
export function sellPrice(type, seasonIndex) {
  const base = CROPS[type].sell;
  return cropInSeason(type, seasonIndex) ? Math.round(base * 1.5) : base;
}

/** Which plot rectangle a point in the garden falls in, or -1 outside the beds. */
export function plotAt(x, y) {
  const cellW = GRID.w / GRID.cols;
  const cellH = GRID.h / GRID.rows;
  const col = Math.floor((x - GRID.x) / cellW);
  const row = Math.floor((y - GRID.y) / cellH);
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
  return row * GRID.cols + col;
}

/** The screen rectangle of one plot, for drawing and hit-testing. */
export function plotRect(index) {
  const cellW = GRID.w / GRID.cols;
  const cellH = GRID.h / GRID.rows;
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: GRID.x + col * cellW + 5,
    y: GRID.y + row * cellH + 5,
    w: cellW - 10,
    h: cellH - 10,
  };
}

export function createWorld(random) {
  const state = {
    coins: START_COINS,
    score: 0,
    seeds: { ...START_SEEDS },
    harvest: {},
    season: 0,
    day: 1,
    energy: ENERGY_PER_DAY,
    hearts: START_HEARTS,
    seasonEarned: 0,
    plots: [],
    weather: 'sunny',
    tomorrow: 'cloudy',
    log: 'Welcome to Sunnypatch Valley! Plant a seed, water it, harvest it.',
    over: false,
    won: false,
    planted: 0,
    watered: 0,
    harvested: 0,
    daysPlayed: 0,
  };
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) state.plots.push(freshPlot());
  for (const type of CROP_ORDER) state.harvest[type] = 0;

  function say(message) {
    state.log = message;
  }

  function rollWeather() {
    return randomPick(random, WEATHER_TABLE);
  }

  function reset() {
    state.coins = START_COINS;
    state.score = 0;
    state.seeds = { ...START_SEEDS };
    state.harvest = {};
    for (const type of CROP_ORDER) state.harvest[type] = 0;
    state.season = 0;
    state.day = 1;
    state.energy = ENERGY_PER_DAY;
    state.hearts = START_HEARTS;
    state.seasonEarned = 0;
    state.plots = [];
    for (let i = 0; i < GRID.cols * GRID.rows; i += 1) state.plots.push(freshPlot());
    state.weather = 'sunny';
    state.tomorrow = rollWeather();
    state.log = 'Welcome to Sunnypatch Valley! Plant a seed, water it, harvest it.';
    state.over = false;
    state.won = false;
    state.planted = 0;
    state.watered = 0;
    state.harvested = 0;
    state.daysPlayed = 0;
  }

  function canAffordSeed(type) {
    return state.seeds[type] > 0;
  }

  /** Plant the selected seed in an empty plot. Returns true when it worked. */
  function plant(index, type) {
    const plot = state.plots[index];
    if (!plot || plot.crop) return false;
    if (state.energy < ENERGY_PLANT) { say('Out of energy — end the day to rest.'); return false; }
    if (!canAffordSeed(type)) { say(`No ${CROPS[type].name} seeds left — buy more in the shop.`); return false; }
    state.seeds[type] -= 1;
    state.energy -= ENERGY_PLANT;
    plot.crop = { type, growth: 0, stage: 0 };
    plot.dryDays = 0;
    state.planted += 1;
    say(`Planted ${CROPS[type].name}. Water it so it grows!`);
    return true;
  }

  /** Pour the watering can on one plot. Returns true when it worked. */
  function water(index) {
    const plot = state.plots[index];
    if (!plot) return false;
    if (state.energy < ENERGY_WATER) { say('Out of energy — end the day to rest.'); return false; }
    if (plot.moisture >= 95) { say('That soil is already soaked.'); return false; }
    state.energy -= ENERGY_WATER;
    plot.moisture = Math.min(100, plot.moisture + WATER_AMOUNT);
    plot.dryDays = 0;
    state.watered += 1;
    say(plot.crop ? `Watered the ${CROPS[plot.crop.type].name}.` : 'Watered the soil.');
    return true;
  }

  /** Pull weeds and shoo pests off one plot with the shovel. */
  function clear(index) {
    const plot = state.plots[index];
    if (!plot) return false;
    if (!plot.weed && !plot.pest) { say('Nothing to clear here.'); return false; }
    if (state.energy < ENERGY_SHOVEL) { say('Out of energy — end the day to rest.'); return false; }
    state.energy -= ENERGY_SHOVEL;
    const hadWeed = plot.weed;
    plot.weed = false;
    plot.pest = false;
    say(hadWeed ? 'Weeds pulled — the crop can breathe again.' : 'Pest shooed away!');
    return true;
  }

  /** Pick a ripe crop: it lands in the basket and its coins in the purse. */
  function harvest(index) {
    const plot = state.plots[index];
    if (!plot || !plot.crop) return false;
    if (plot.crop.stage < 3) { say('Not ripe yet — keep watering it.'); return false; }
    if (state.energy < ENERGY_HARVEST) { say('Out of energy — end the day to rest.'); return false; }
    const type = plot.crop.type;
    const price = sellPrice(type, state.season);
    state.energy -= ENERGY_HARVEST;
    state.harvest[type] += 1;
    state.coins += price;
    state.score += price;
    state.seasonEarned += price;
    state.harvested += 1;
    plot.crop = null;
    plot.dryDays = 0;
    say(`Harvested ${CROPS[type].name} for ${price} coins${cropInSeason(type, state.season) ? ' — in-season bonus!' : ''}`);
    return true;
  }

  /** Buy one seed of a type, if the purse covers it. */
  function buySeed(type) {
    const price = CROPS[type].seed;
    if (state.coins < price) { say(`Not enough coins for ${CROPS[type].name} seeds (${price}).`); return false; }
    state.coins -= price;
    state.seeds[type] += 1;
    say(`Bought a ${CROPS[type].name} seed for ${price} coins.`);
    return true;
  }

  /** One night passes: crops drink, grow, dry out, weeds sprout, pests visit. */
  function endDay() {
    if (state.over || state.won) return EVENT_NONE;
    let events = EVENT_DAY;
    state.daysPlayed += 1;
    const rainy = WEATHERS[state.weather].rain;
    for (const plot of state.plots) {
      if (rainy) plot.moisture = 100;
      if (plot.crop) {
        const watered = plot.moisture >= WATERED_AT;
        if (watered && !plot.weed) {
          // Favourites grow a stage a morning faster in their own season.
          plot.crop.growth += cropInSeason(plot.crop.type, state.season) ? 2 : 1;
          const need = CROPS[plot.crop.type].days;
          plot.crop.stage = Math.min(3, Math.floor((plot.crop.growth / need) * 3));
        }
        if (!watered) {
          plot.dryDays += 1;
          if (plot.dryDays >= DRY_DAYS_TO_WITHER) {
            say(`A ${CROPS[plot.crop.type].name} withered from thirst.`);
            plot.crop = null;
            plot.dryDays = 0;
          }
        } else {
          plot.dryDays = 0;
        }
      }
      plot.moisture = Math.max(0, plot.moisture - DRY_PER_DAY);
    }
    // Weeds creep in overnight; a pest sometimes nibbles a growing crop.
    const weedCount = randomInt(random, 1, 3);
    for (let i = 0; i < weedCount; i += 1) {
      const plot = randomPick(random, state.plots);
      if (!plot.weed) plot.weed = true;
    }
    if (random() < 0.25) {
      const grown = state.plots.filter((p) => p.crop && p.crop.stage > 0);
      if (grown.length > 0) {
        const victim = randomPick(random, grown);
        victim.crop.growth = Math.max(0, victim.crop.growth - 1);
        victim.crop.stage = Math.min(3, Math.floor((victim.crop.growth / CROPS[victim.crop.type].days) * 3));
        victim.pest = true;
        say(`A hungry beetle nibbled the ${CROPS[victim.crop.type].name}! Shovel it away.`);
      }
    }
    state.weather = state.tomorrow;
    state.tomorrow = rollWeather();
    state.energy = ENERGY_PER_DAY;
    state.day += 1;
    if (state.day > DAYS_PER_SEASON) {
      state.day = 1;
      const quota = SEASON_QUOTAS[state.season];
      if (state.seasonEarned >= quota) {
        state.coins += SEASON_CLEAR_BONUS;
        state.score += SEASON_CLEAR_BONUS;
        say(`${SEASONS[state.season].name} quota met! Bonus ${SEASON_CLEAR_BONUS} coins.`);
      } else {
        state.hearts -= 1;
        say(`${SEASONS[state.season].name} quota missed (${state.seasonEarned}/${quota}) — lost a heart.`);
        if (state.hearts <= 0) {
          state.over = true;
          return events | EVENT_OVER;
        }
      }
      state.seasonEarned = 0;
      state.season += 1;
      if (state.season >= SEASONS.length) {
        state.won = true;
        return events | EVENT_WIN;
      }
      say(`Welcome to ${SEASONS[state.season].name}! New season, new favourite crop.`);
    } else {
      say(rainy ? 'Rain fell overnight — every bed is soaked.' : `Day ${state.day} of ${SEASONS[state.season].name}.`);
    }
    return events;
  }

  return {
    state,
    reset,
    plant,
    water,
    clear,
    harvest,
    buySeed,
    endDay,
    canAffordSeed,
    say,
  };
}
