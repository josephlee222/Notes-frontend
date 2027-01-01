// The large parts. They are only in the bigger build of what modules run on (standalone/made-all.js), which a package gets when one of its screens has such a part (pack/kitFiles.js);
// the canvas of the maker has them all. To add one: write it in a file of its own, put it in here, describe it in catalogue.js with `large: true`; its styles go into more.css and its words into moreWords.js.
import { addWords } from '../words.js';
import { board } from './board.js';
import { calendar } from './calendar.js';
import { PARTS } from './index.js';
import { WORDS } from './moreWords.js';
import { photo } from './photo.js';
import { rating } from './rating.js';
import { tab, tabs } from './tabs.js';
import { timer } from './timer.js';

Object.assign(PARTS, { board, calendar, photo, rating, tab, tabs, timer });
addWords(WORDS);
