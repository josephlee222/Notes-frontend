// How a block is described in these lists. Nothing of Blockly here: editor/define.js makes its blocks from this, toolbox.js what there is to take, write/*.js the code.
//
//   { type, is: 'when' | 'do' | 'value', gives?, text: 'set %1 to %2', args: [...], more?: [[text, args], ...], guide, about, find?, grows?, heading? }
//
//   text     in English, with %1, %2 … for the args; translated as a whole, so that they may stand in another order. more: further lines of the block
//   gives    what a value is: number, text, day, yesno, list, thing, note or any
//   guide    the entry of the guide about it     find: more words to search by     heading: opens a group in its category
//   grows    it has parts that come and go: 'if', 'items' (one value more), 'fields' (those of a list of things), 'inputs' (of a function), 'given' (what it is called with)
//
// What an arg may be:
//   pick(field, what, { of, start })   a name out of the project: part, screen, data, field, name, function, prop, look. The fields PART, SCREEN and DATA are renamed by model/project.js
//   one(field, [[value, 'Words']…])    one of a few
//   write(field, kind, start)          written in the block: number, text, words, sum, name, code, day
//   give(input, is, start)             room for a value. start: what is in it at first (another block, or '#…' for what toolbox.js finds in the project)
//   inside(input)                      room for blocks
export const pick = (field, what, more) => ({ field, pick: what, ...more });
export const one = (field, options) => ({ field, options });
export const write = (field, kind, start = '', more) => ({ field, write: kind, start, ...more });
export const give = (input, is = 'any', start, more) => ({ input, is, start, ...more });
export const inside = (input) => ({ body: input });

export const num = (n) => ({ type: 'number', fields: { NUM: n } });
export const txt = (text = '') => ({ type: 'text', fields: { TEXT: text } });
export const wrd = (text = '') => ({ type: 'words', fields: { TEXT: text } });
export const yes = (value = 'true') => ({ type: 'yes_no', fields: { YES: value } });
/** What was pressed, or the thing of a loop. */
export const ITEM = { type: 'name', fields: { USE: 'item' } };
