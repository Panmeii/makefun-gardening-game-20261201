// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh garden for a fixed number of days, steered by a
// simple gardener (harvest what is ripe, pull the weeds, water the thirsty beds,
// plant the best seed it can afford), so every frame is what a real game looks
// like and the same seed always gives the same frame. The gardener only tends
// the first twelve beds, so one day's energy always covers the watering.
import { CROP_ORDER, CROPS, DAYS_PER_SEASON, GRID, SEASONS } from './config.js';
import { cropInSeason, plotAt } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const TENDED = 16;
const CAN_AT_BED = { x: 560, y: 300, inside: true };

/** The gardener's morning round: harvest, weed, water, then plant. */
function gardenMorning(world, allowHarvest) {
  const { state } = world;
  for (let i = 0; i < TENDED; i += 1) {
    const plot = state.plots[i];
    if (allowHarvest && plot.crop && plot.crop.stage === 3) world.harvest(i);
  }
  for (let i = 0; i < TENDED; i += 1) {
    if (state.plots[i].weed || state.plots[i].pest) world.clear(i);
  }
  for (let i = 0; i < TENDED; i += 1) {
    const plot = state.plots[i];
    if (plot.crop && plot.moisture < 60) world.water(i);
  }
  for (let i = 0; i < TENDED; i += 1) {
    const plot = state.plots[i];
    if (plot.crop || state.energy < 2) continue;
    // Favourite of the season first, but each bed prefers its own crop, so the
    // garden grows a mix instead of one monoculture.
    const preferred = CROP_ORDER[i % CROP_ORDER.length];
    const ranked = [...CROP_ORDER].sort((a, b) => {
      const scoreOf = (t) => (cropInSeason(t, state.season) ? 100 : 0) + (t === preferred ? 120 : 0) + CROPS[t].sell / CROPS[t].days;
      return scoreOf(b) - scoreOf(a);
    });
    for (const type of ranked) {
      if (state.seeds[type] > 0) { world.plant(i, type); break; }
      if (world.buySeed(type)) { world.plant(i, type); break; }
    }
  }
}

/** Run whole days until `stop(state)` is true, then one last morning round. */
function runUntil(world, stop, allowHarvest) {
  let guard = 0;
  while (!stop(world.state) && guard < 60) {
    gardenMorning(world, allowHarvest);
    world.endDay();
    guard += 1;
    if (world.state.over || world.state.won) break;
  }
  // The last morning waters and plants but leaves ripe crops standing, so the
  // frame shows crops at every stage instead of freshly emptied beds.
  if (!world.state.over && !world.state.won) gardenMorning(world, false);
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name
 * is start) and return the screen to draw over it, the best score to show, the
 * tool in hand and where the pointer rests for the shot.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    runUntil(world, (s) => s.season === 1 && s.day >= 4, true);
    return { screen: SCREEN_PLAY, best: state.score, tool: 'can', selectedSeed: 'tomato', mouse: CAN_AT_BED };
  }
  if (name === 'harvest') {
    // Grow into Autumn, then stop harvesting for a few days so the beds fill
    // with ripe pumpkins, tomatoes and strawberries at once.
    runUntil(world, (s) => s.season === 2 && s.day >= 3, true);
    runUntil(world, (s) => s.season === 2 && s.day >= 6, false);
    return { screen: SCREEN_PLAY, best: state.score, tool: 'basket', selectedSeed: 'pumpkin', mouse: { x: 760, y: 380, inside: true } };
  }
  if (name === 'end') {
    // A neglected garden: nothing planted, every quota missed, hearts gone.
    let guard = 0;
    while (!state.over && guard < 60) {
      world.endDay();
      guard += 1;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score, tool: 'can', selectedSeed: 'lettuce', mouse: CAN_AT_BED };
  }
  if (name === 'win') {
    runUntil(world, (s) => s.won, true);
    return { screen: state.won ? SCREEN_WIN : SCREEN_PLAY, best: state.score, tool: 'can', selectedSeed: 'sunflower', mouse: CAN_AT_BED };
  }
  // Start: one morning of planting and watering, still on the title screen.
  gardenMorning(world, true);
  world.endDay();
  gardenMorning(world, true);
  return { screen: SCREEN_TITLE, best: 0, tool: 'can', selectedSeed: 'lettuce', mouse: CAN_AT_BED };
}

/** The plot under a point, exported for the self-test's scripted clicks. */
export { plotAt };
