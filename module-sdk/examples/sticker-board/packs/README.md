# Drawing stickers

A set of stickers is one file here, listed in `index.js`:

```js
export default {
  id: 'outside', // never change an id: boards keep them
  name: { en: 'Outside', ja: '自然', 'zh-Hans': '自然', 'zh-Hant': '自然' },
  icon: 'sun', // the sticker on its tab: one of these
  stickers: [
    {
      id: 'sun',
      name: { en: 'Sun', ja: '太陽', 'zh-Hans': '太阳', 'zh-Hant': '太陽' },
      art: `<circle cx="60" cy="60" r="29" fill="#ffc83d"/>…`,
    },
  ],
};
```

A new sticker is one more entry in `stickers`, and there is nothing else to change. `packs.test.js` checks what can be counted.

`art` is SVG in a box of 120 by 120. A long or tall sticker says its own `w` and `h` (at most 240 by 120, or 120 by 200).
`art.js` puts the white edge and the shadow around it, by drawing the same shapes once more, thicker and in white, so:

- Keep 14 units free on every side, or the edge is cut off.
- Only `path`, `circle`, `ellipse`, `rect`, `polygon`, `line`, and `g` for a `transform`, `fill` or `opacity`. No gradients,
  filters, ids, styles, masks or text. Colours are `#rrggbb`, `#rgb` or `none`.
- A stroke says its own `stroke-width`, on the shape itself and never on a `g`. A line that isn't an area has `fill="none"`.
- Shapes that stick out (rays, antennae, handles) are at least 5 wide. The edge makes one piece of what is close together.
- At most 2,600 characters, coordinates with one decimal at most.
- `edge: false` for what isn't cut out of a sheet: tape, a pin, a paper clip. It then draws its own soft shadow, if any.

The look: round, plump, friendly shapes without outlines. One main colour, a darker one over the lower right side
(`opacity` .5 to .65), one white highlight at the upper left (a short thick line, or a small ellipse, `opacity` .5 to .7). Few
details, big enough to be seen at 56 pixels. Many have a face, low and close together: eyes `#3a2a22` as circles of
4 to 5.5 (with a white dot of 1.8 in larger ones), a small mouth as a line of 2.6, cheeks `#ee7f6d` at `opacity` .55.

Colours that go together: orange `#f2a24b` `#dc8632`, yellow `#ffc83d` `#f7a62b`, cream `#fff3e2` `#f3dcbb`, red `#e8514f`
`#c93b45`, pink `#f7a8b8` `#e4798f`, brown `#a86f45` `#7d4e30`, green `#5fae57` `#3f8a48`, mint `#8fd3b6` `#58ab8c`, blue `#5aa9e6`
`#3b7fc4`, navy `#3f4f7a` `#2c3859`, purple `#a58be0` `#7c62bd`, grey `#c9ced6` `#98a1ae`, ink `#3a2a22`, white `#fff`
`#e6e9ee`.
