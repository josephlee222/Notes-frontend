// Cards side by side, for people who set the browser's text larger: fewer in a row, or words break in the middle.
// (Read once: browsers apply a change of that setting when the page loads.)
let scale;
const textScale = () => (scale ||= parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1);

/** How many columns of cards fit where `columns` do with normal text. */
export const columnsForText = (columns) => Math.max(1, Math.round(columns / textScale()));

/** The same in CSS columns. The widths are just under what a column has with normal text. */
export const cardColumns = { columnCount: { xs: 2, sm: 3, md: 4 }, columnWidth: { xs: '8.25rem', sm: '9.75rem', md: '11.5rem' }, columnGap: 1.5 };
