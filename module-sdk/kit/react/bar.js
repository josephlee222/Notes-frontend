import { useLayoutEffect } from 'react';
import { bar } from '../../notes-sdk.js';
import { outlineOf } from './outline.js';
import { goBack, useStack } from './stack.js';

const items = (list) => list?.filter(Boolean).map((i) => (i.icon ? { ...i, icon: outlineOf(i.icon) } : i));

/**
 * What is in the app bar while this is on the page: <TopBar title={t('Recipes')} actions={[{ id: 'add', icon: Add, label: t('Add'), onPress: add }]} />
 * It takes what bar.set() in the SDK takes, and icons of MUI. depth and back come from <Pages> by themselves; give `back` to ask something before the page
 * is left. Only a page ("page" slot) has a bar.
 */
export function TopBar({ menu, actions, depth, back, ...rest }) {
  const stack = useStack();
  const at = depth ?? stack.length - 1;
  // (Each time: what its buttons do may be new. The SDK sends nothing when nothing in it looks different.)
  useLayoutEffect(() => {
    bar.set({
      ...rest,
      depth: at,
      back: back || goBack,
      menu: items(menu),
      actions: actions?.filter(Boolean).map((a) => ({ ...a, icon: outlineOf(a.icon), menu: items(a.menu) })),
    });
  });
  return null;
}
