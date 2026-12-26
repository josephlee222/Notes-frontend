import { Dropcursor, Gapcursor, UndoRedo, Placeholder } from '@tiptap/extensions';
import text from './text';
import blocks from './blocks';
import lists from './lists';
import tables from './tables';
import media from './media';
import noteLinks from './noteLinks';
import dueDates from './dueDates';
import math from './math';
import raw from './raw';
import { TabKey } from '../plugins/tabKey';
import { TypedLinks } from '../plugins/typedLinks';
import { TypedMarks } from '../plugins/typedMarks';

// The editor's features, in the order their Markdown mappers are tried. Add a feature by adding its file here.
export const FEATURES = [text, blocks, lists, tables, media, noteLinks, dueDates, math, raw];

// TipTap extensions for the schema only (no editing behaviour): enough to read and write Markdown.
export const schemaExtensions = (features = FEATURES) => features.flatMap((f) => f.extensions || []);

// With nothing left to redo, Ctrl+Shift+Z would fall through to the Ctrl+Z binding and undo the last edit.
const History = UndoRedo.extend({
  addKeyboardShortcuts() {
    const redo = () => {
      this.editor.commands.redo();
      return true;
    };
    return Object.fromEntries(Object.entries(this.parent()).map(([keys, run]) => [keys, /shift|mod-y/i.test(keys) ? redo : run]));
  },
});

// Everything the live editor needs.
export function editorExtensions({ placeholder = '' } = {}, features = FEATURES) {
  return [...schemaExtensions(features), Dropcursor, Gapcursor, History, TabKey, TypedLinks, TypedMarks, Placeholder.configure({ placeholder })];
}
