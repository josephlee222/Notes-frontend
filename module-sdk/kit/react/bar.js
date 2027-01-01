import { useLayoutEffect, useRef } from 'react';
import { bar } from '../../notes-sdk.js';
import { outlineOf } from './outline.js';
import { goBack, openPages } from './stack.js';

const items = (list) => list?.filter(Boolean).map((i) => (i.icon ? { ...i, icon: outlineOf(i.icon) } : i));
const bars = []; // what each <TopBar> on the page has for it. The one that came last counts, also when another is drawn again

/** Put it in the app bar. A page without a <TopBar> has the module's name there, and the way back. */
export function drawBar() {
  const { menu, actions, depth, back, ...rest } = bars.at(-1)?.current || {};
  bar.set({
    ...rest,
    depth: depth ?? openPages().length - 1,
    back: back || goBack,
    menu: items(menu),
    actions: actions?.filter(Boolean).map((a) => ({ ...a, icon: outlineOf(a.icon), menu: items(a.menu) })),
  });
}

/**
 * What is in the app bar while this is on the page: <TopBar title={t('Recipes')} actions={[{ id: 'add', icon: Add, label: t('Add'), onPress: add }]} />
 * It takes what bar.set() in the SDK takes, and icons of MUI. depth and back come from <Pages> by themselves; give `back` to ask something before the page
 * is left. Only a page ("page" slot) has a bar.
 */
export function TopBar(props) {
  const mine = useRef(props);
  useLayoutEffect(() => {
    bars.push(mine);
    return () => {
      bars.splice(bars.indexOf(mine), 1);
      queueMicrotask(drawBar); // (after the one that takes its place, or the app would draw what is in between)
    };
  }, []);
  // (Each time: what its buttons do may be new. The SDK sends nothing when nothing in it looks different.)
  useLayoutEffect(() => {
    mine.current = props;
    if (bars.at(-1) === mine) drawBar();
  });
  return null;
}
