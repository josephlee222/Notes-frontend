/** The day that a key leads to from another day in the month's grid (weeks start on Monday), or null for other keys. */
export function dayByKey(e, from) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const [year, month, date] = [from.getFullYear(), from.getMonth(), from.getDate()];
  const weekday = (from.getDay() + 6) % 7;
  const by = (days) => new Date(year, month, date + days);
  // (31 January and a month on is the last day of February.)
  const byMonth = (n) => new Date(year, month + n, Math.min(date, new Date(year, month + n + 1, 0).getDate()));
  switch (e.key) {
    case 'ArrowLeft':
      return by(-1);
    case 'ArrowRight':
      return by(1);
    case 'ArrowUp':
      return by(-7);
    case 'ArrowDown':
      return by(7);
    case 'Home':
      return by(-weekday);
    case 'End':
      return by(6 - weekday);
    case 'PageUp':
      return byMonth(-1);
    case 'PageDown':
      return byMonth(1);
    default:
      return null;
  }
}
