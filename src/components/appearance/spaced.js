/**
 * For something that can't keep up with a finger: spaced(fn, ms) calls fn with the latest value, at most once in `ms`.
 * .now(value) calls it at once instead, as at the end.
 */
export function spaced(fn, ms) {
  let timer = null;
  let latest;
  const call = () => {
    timer = null;
    fn(latest);
  };
  const give = (value) => {
    latest = value;
    timer ??= setTimeout(call, ms);
  };
  give.now = (value) => {
    clearTimeout(timer);
    latest = value;
    call();
  };
  return give;
}
