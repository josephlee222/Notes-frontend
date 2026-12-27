import { Extension, InputRule } from '@tiptap/core';

// [name](address) typed in the text becomes a link with its last bracket. Only for an address that can be opened, and
// not for ![a picture] or \[brackets]. (Not in code either: rules for typed text don't run there.)
const LINK = /(?<![!\\[])\[([^[\]\n]+)\]\(((?:[^\s()<>]|\([^\s()<>]*\))+)\)$/;
const ADDRESS = /^(?:https?:\/\/[^\s/]|mailto:[^\s@]+@|www\.[^\s.])/i;

export const TypedLinks = Extension.create({
  name: 'typedLinks',
  addInputRules() {
    const { link } = this.editor.schema.marks;
    return [
      new InputRule({
        find: LINK,
        handler({ state: { tr, storedMarks }, range, match: [, name, address] }) {
          if (!name.trim() || !ADDRESS.test(address)) return null;
          const end = range.from + name.length;
          tr.delete(end + 1, range.to).delete(range.from, range.from + 1);
          tr.removeMark(range.from, end, link).addMark(range.from, end, link.create({ href: /^www/i.test(address) ? `https://${address}` : address }));
          tr.setStoredMarks((storedMarks || tr.doc.resolve(end).marks()).filter((m) => m.type !== link));
          return undefined;
        },
      }),
    ];
  },
});
