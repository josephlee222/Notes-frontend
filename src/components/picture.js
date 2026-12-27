/** For the Switch, Checkbox or Radio on a row that is the control itself: only what it looks like. Taps go to the row,
 *  and the keyboard and screen readers don't meet it a second time. */
export const picture = { tabIndex: -1, slotProps: { root: { inert: true } } };
