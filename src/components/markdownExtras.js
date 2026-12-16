// Code highlighting for the Markdown renderer, loaded the first time a note has a code block. Maths has
// its own loader in the Maths module (src/modules/math/render.js).
import rehypeHighlight from 'rehype-highlight';
import './highlight.css';

export default { rehypeHighlight };
