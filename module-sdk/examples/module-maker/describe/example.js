// The example of an answer that stands in a request for a new module. It shows all files but words.json, and what is good: parts and sums do most of it, what two things share is a
// function, a list says what to do first, and deleting can be undone. Nothing in it has to be put right, and its code is blocks in the maker (ask.test.js).
export const EXAMPLE_WISH = 'a shopping list';
export const EXAMPLE = {
  'module.json': `{
  "name": "Shopping",
  "summary": "What to buy, ticked off as you go",
  "icon": "ShoppingCart",
  "color": "#1b7f4b",
  "language": "en",
  "places": { "page": ["main"] },
  "data": {
    "things": { "kind": "records", "fields": { "title": "text", "done": "yesno" } },
    "draft": { "kind": "text", "keep": "open" }
  }
}`,
  'main.json': `{
  "title": "Shopping",
  "bar": [{ "name": "clear", "icon": "Delete", "label": "Delete what is done" }],
  "parts": [
    { "type": "row", "name": "adding", "parts": [
      { "type": "textField", "name": "draftField", "data": "draft", "hint": "What do you need?", "grow": true },
      { "type": "iconButton", "name": "add", "icon": "Add", "label": "Add", "look": "filled" }
    ] },
    { "type": "text", "name": "left", "text": "{count(things)} {plural(count(things), 'thing', 'things')}", "look": "quiet", "showWhen": "count(things) > 0" },
    { "type": "list", "name": "list", "items": "things", "empty": "Write down the first thing above", "parts": [
      { "type": "checkbox", "name": "tick", "label": "{title}", "data": "item.done", "strike": true }
    ] }
  ]
}`,
  'main.js': `when.pressed('add', () => addThing());
when.pressed('draftField', () => addThing());

function addThing() {
  if (empty(trim(data.draft))) {
    part('draftField').focus();
    return;
  }
  data.things.push({ title: trim(data.draft), done: false });
  reset('draft');
}

when.pressed('clear', () => {
  const before = data.things;
  data.things = where(data.things, 'done', false);
  toast('Deleted', { undo: () => (data.things = before) });
});`,
};
