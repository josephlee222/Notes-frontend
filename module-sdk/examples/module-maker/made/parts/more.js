// The large parts. They are only in the bigger build of what modules run on (standalone/made-all.js), which a package gets when one of its screens has such a part (pack/kitFiles.js);
// the canvas of the maker has them all. To add one: write it in a file of its own, put it in here, describe it in catalogue.js with `large: true`, and its styles go into more.css.
import { PARTS } from './index.js';

Object.assign(PARTS, {});
