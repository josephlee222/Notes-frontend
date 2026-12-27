// The colours that people draw and write with. Boards keep the ids.

/** To draw with. 'ink' is dark on light paper and light on dark paper. */
export const PENS = [
  { id: 'ink', name: 'Ink', colour: 'ink' },
  { id: 'red', name: 'Red', colour: '#e5484d' },
  { id: 'orange', name: 'Orange', colour: '#f2843a' },
  { id: 'yellow', name: 'Yellow', colour: '#ffc83d' },
  { id: 'green', name: 'Green', colour: '#3fa45b' },
  { id: 'blue', name: 'Blue', colour: '#3b82d0' },
  { id: 'purple', name: 'Purple', colour: '#8b62d0' },
  { id: 'pink', name: 'Pink', colour: '#ef7fa3' },
  { id: 'brown', name: 'Brown', colour: '#8a5a3a' },
  { id: 'white', name: 'White', colour: '#ffffff' },
];
export const penColour = (id) => (PENS.find((p) => p.id === id) || PENS[0]).colour;

/** To write with: soft is a sheet of that colour, strong the colour itself, on what can be read on it. */
export const SHEETS = [
  { id: 'yellow', name: 'Yellow', soft: '#ffe58a', strong: '#ffc83d', on: '#3a2a22' },
  { id: 'orange', name: 'Orange', soft: '#ffd0a1', strong: '#f0803a', on: '#2f170a' },
  { id: 'pink', name: 'Pink', soft: '#ffc6d3', strong: '#e4577f', on: '#ffffff' },
  { id: 'purple', name: 'Purple', soft: '#dccffb', strong: '#7f57c8', on: '#ffffff' },
  { id: 'blue', name: 'Blue', soft: '#bfe0fa', strong: '#2f74bf', on: '#ffffff' },
  { id: 'green', name: 'Green', soft: '#c9ebb9', strong: '#2f7d47', on: '#ffffff' },
  { id: 'white', name: 'White', soft: '#ffffff', strong: '#ffffff', on: '#3a2a22' },
  { id: 'dark', name: 'Dark', soft: '#4a4642', strong: '#35302c', on: '#ffffff' },
];
export const sheetOf = (id) => SHEETS.find((c) => c.id === id) || SHEETS[0];
