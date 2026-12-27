// Cards side by side, for people who set the browser's text larger: fewer in a row, or words break in the middle.
// (Read once: browsers apply a change of that setting when the page loads.)
let scale;
const textScale = () => (scale ||= parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1);

/** How many columns of cards fit where `columns` do with normal text. */
export const columnsForText = (columns) => Math.max(1, Math.round(columns / textScale()));
