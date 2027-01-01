// The names below a chart: as many of them as there is room for. How long they are is known only on the page, in the letters of its language.
const GAP = 6; // px between two of them

/** Shows every so many of these, counted from the last, so that none is written over the next one and none goes over the edge of `room`. Each stands below its own place, or as near as it can. */
export function fitNames(room, names) {
  const wide = room.clientWidth;
  if (!wide || !names.length) return;
  const spots = names.map(({ offsetParent, offsetLeft, offsetWidth }) => {
    const own = offsetLeft + (offsetParent === room ? 0 : offsetParent.offsetLeft) - offsetWidth / 2;
    const left = Math.max(Math.min(own, wide - offsetWidth), 0);
    return { left, right: left + offsetWidth, by: left - own };
  });
  const isOut = (i, every) => (names.length - 1 - i) % every !== 0;
  let every = 1;
  while (spots.some(({ left }, i) => i >= every && !isOut(i, every) && spots[i - every].right + GAP > left)) every++;
  names.forEach((name, i) => Object.assign(name.style, { visibility: isOut(i, every) ? 'hidden' : '', translate: `${spots[i].by}px` }));
}
