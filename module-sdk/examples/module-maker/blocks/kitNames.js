// What made/kit.js gives to code, by name: a block with code of the person's own can use all of it without an import (write/code.js), and no name of theirs may
// hide one that is used. (generate.test.js sees to it that this is still what is there.)
export const KIT = new Set(
  `DUR EASE NotesError abs addDays amount animate applyTheme ask atMost average back backIn bar block button ceil changesTo choices choose clamp closeMenu closePopover commas
  compareText confirm connect contains context copyText count data dateOf dateText dayOf dayText daysBetween dialog dragging eachAtOnce el empty enter field find first fitHeight floor
  gallery giveBack given go grow hideSnack historyOf hour icon intl isComposing isEnter isEscape isTyping join keepFocus kept labels language last lastDays lastOf leave length
  letterOf letters locale lower makeNotice max menuOpen mergeFields min momentText named newId note notes now num number onContext onKeys onNewDay onTheme oncePerFrame openMenu
  packages pageLife part percent permissions pick place plain plural popover popoverOpen random reduced refill relativeText replace request reset retrying reveal round say screen select
  shuffle snack sortable sorted speak split start storage sum svg t tell textOf theme timeText titleOf tn toast today topmost transition trim trouble ui undoKey upTo uploads upper weekday
  weekdayNumber when where words`.split(/\s+/),
);
/** What the code uses of the browser and the language: names of the person's own that are the same get a _ behind them. */
export const TAKEN = new Set('Array Boolean Date Error Infinity JSON Math NaN Number Object Promise String Symbol console document globalThis parseFloat parseInt setTimeout undefined window'.split(' '));
