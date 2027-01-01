// All parts by their type. To add one: write it here, describe it in catalogue.js of the maker, and the planner, the blocks and the guide know it.
import { area, card, column, grid, list, notes, row } from './arrange.js';
import { button, checkbox, choice, date, iconButton, numberField, textField, toggle } from './press.js';
import { chart } from './chart.js';
import { rating, slider } from './howMuch.js';
import { divider, heading, picture, progress, text } from './show.js';

export const PARTS = {
  ...{ heading, text, picture, progress, chart, divider },
  ...{ button, iconButton, textField, numberField, checkbox, switch: toggle, choice, date, slider, rating },
  ...{ row, column, card, grid, list, notes, area },
  // (From a newer version of the maker.)
  unknown: { make: () => ({ el: document.createElement('div'), update() {} }) },
};
