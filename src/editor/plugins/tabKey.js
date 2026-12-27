import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { isEscape } from '../../keys';
import { indent, intoList, outdent } from '../indent';

/**
 * The Tab key stays in the text: it indents list items and code (Shift+Tab takes that back), and does nothing anywhere
 * else, where it would send what is typed next to a button. Escape leaves the text (the note page does that), and Tab
 * then goes on to the next button; the keyboard shortcuts say so. In tables it goes to the next cell, before it gets here.
 */
export const TabKey = Extension.create({
  name: 'tabKey',
  priority: 10,
  addCommands: () => ({
    indent: () => ({ state, dispatch }) => indent(state, dispatch),
    outdent: () => ({ state, dispatch }) => outdent(state, dispatch),
  }),
  addProseMirrorPlugins() {
    const { editor } = this;
    let left = false; // with Escape, and the focus is nowhere else yet
    return [
      new Plugin({
        key: new PluginKey('tabKey'),
        view(view) {
          const doc = view.dom.ownerDocument;
          const stay = () => (left = false);
          const goOn = (e) => {
            if (e.key === 'Tab' && left && doc.activeElement === doc.body && focusNextTo(view.dom, e.shiftKey)) e.preventDefault();
          };
          const all = { keydown: goOn, focusin: stay, pointerdown: stay };
          for (const [type, run] of Object.entries(all)) doc.addEventListener(type, run);
          return {
            destroy() {
              for (const [type, run] of Object.entries(all)) doc.removeEventListener(type, run);
            },
          };
        },
        props: {
          handleKeyDown(view, e) {
            left = isEscape(e);
            // (Not on a checkbox or a button in the text that has the focus.)
            if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey || e.target !== view.dom) return false;
            const run = (command) => editor.commands.command(({ state, dispatch }) => command(state, dispatch));
            if (e.shiftKey) run(outdent);
            else if (!run(indent)) run(intoList);
            return true;
          },
        },
      }),
    ];
  },
});

// Left to themselves, browsers would start again at the top of the page (Safari) or at the first box in the text (Firefox).
function focusNextTo(dom, back) {
  const side = back ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
  const found = [...dom.ownerDocument.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')].filter(
    (el) => el.tabIndex >= 0 && !dom.contains(el) && dom.compareDocumentPosition(el) & side,
  );
  if (back) found.reverse();
  return found.some((el) => {
    el.focus(); // (does nothing when it is hidden or disabled)
    return dom.ownerDocument.activeElement === el;
  });
}
