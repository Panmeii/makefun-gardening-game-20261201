// Sunnypatch Valley — every tuning number, crop and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** Garden grid: 8 beds across, 4 down. */
export const GRID = { cols: 8, rows: 4, x: 238, y: 96, w: 1008, h: 452 };

/** Layout of the interface chrome around the beds. */
export const LAYOUT = {
  topBar: 78,
  sideBar: 222,
  toolBar: 586,
  plotGap: 10,
};

/** Energy a gardener gets back each morning; every chore spends some of it. */
export const ENERGY_PER_DAY = 20;
export const ENERGY_PLANT = 1;
export const ENERGY_WATER = 1;
export const ENERGY_SHOVEL = 1;
export const ENERGY_HARVEST = 1;

/** Days in one season; four seasons make one year, and the year is the game. */
export const DAYS_PER_SEASON = 10;
export const START_HEARTS = 3;
export const START_COINS = 40;

/** Coins the season must earn before its last day, or a heart is lost. */
export const SEASON_QUOTAS = [100, 250, 500, 800];
export const SEASON_CLEAR_BONUS = 25;

/** A plot dries this much overnight; rain refills it for free. */
export const DRY_PER_DAY = 25;
export const WATER_AMOUNT = 45;
/** Moisture at or above this counts as watered for growth. */
export const WATERED_AT = 30;
/** A crop left this dry for this many mornings in a row withers away. */
export const DRY_DAYS_TO_WITHER = 2;

export const SEASONS = [
  { name: 'Spring', short: 'SPR', icon: '🌸', sky: '#bfe8ff', grass: '#7ec850', bonus: 'strawberry' },
  { name: 'Summer', short: 'SUM', icon: '☀️', sky: '#ffe9a8', grass: '#5fb53f', bonus: 'sunflower' },
  { name: 'Autumn', short: 'AUT', icon: '🍂', sky: '#ffd9a0', grass: '#c98a3d', bonus: 'pumpkin' },
  { name: 'Winter', short: 'WIN', icon: '❄️', sky: '#dfe9f5', grass: '#8fae8b', bonus: 'carrot' },
];

/**
 * One crop: how many watered mornings it needs to ripen, what its seed costs,
 * what a ripe one sells for, and which season loves it (it grows twice as fast
 * there and sells for half as much again).
 */
export const CROPS = {
  lettuce: { name: 'Lettuce', emoji: '🥬', days: 2, seed: 2, sell: 6, colour: '#58b368', fruit: '#7ed957' },
  carrot: { name: 'Carrot', emoji: '🥕', days: 3, seed: 3, sell: 10, colour: '#e8823a', fruit: '#ff8c42' },
  tomato: { name: 'Tomato', emoji: '🍅', days: 4, seed: 5, sell: 18, colour: '#d94f3d', fruit: '#ff5a4e' },
  sunflower: { name: 'Sunflower', emoji: '🌻', days: 3, seed: 4, sell: 14, colour: '#f2c230', fruit: '#ffd93b' },
  pumpkin: { name: 'Pumpkin', emoji: '🎃', days: 5, seed: 8, sell: 30, colour: '#e07b28', fruit: '#ff9f1c' },
  strawberry: { name: 'Strawberry', emoji: '🍓', days: 4, seed: 6, sell: 22, colour: '#e83e6b', fruit: '#ff5c8a' },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'tomato', 'sunflower', 'pumpkin', 'strawberry'];
/** Seeds the gardener starts with, in the same order as the shop lists them. */
export const START_SEEDS = { lettuce: 3, carrot: 2, tomato: 1, sunflower: 1, pumpkin: 0, strawberry: 1 };

export const WEATHERS = {
  sunny: { name: 'Sunny', icon: '☀️', rain: false },
  cloudy: { name: 'Cloudy', icon: '⛅', rain: false },
  rainy: { name: 'Rainy', icon: '🌧️', rain: true },
};

/** Tools on the bottom bar, in the order their keys select them. */
export const TOOLS = ['can', 'shovel', 'basket'];
export const TOOL_NAMES = { can: 'Watering Can', shovel: 'Shovel', basket: 'Harvest Basket' };

export const PALETTE = {
  sky: '#aee3ff',
  panel: '#fff8e7',
  panelEdge: '#c9a86a',
  ink: '#3a2c14',
  muted: '#8a7a5c',
  soilDry: '#a9805a',
  soilWet: '#6e4a2f',
  soilEdge: '#5d3d24',
  bedGrass: '#7ec850',
  gold: '#f2c230',
  red: '#d94f3d',
  green: '#3f9e4d',
  blue: '#3a86d8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunnypatch-valley.best';
