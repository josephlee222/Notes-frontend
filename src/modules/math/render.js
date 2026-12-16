// Maths in the Markdown renderer: $inline$ and $$block$$ with KaTeX. Loaded only while Maths is on and a
// note has a formula, so KaTeX (and its styles and fonts) belongs to this module's download.
import remarkMath from '../../markdown/remarkMath';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export default { remarkMath, rehypeKatex };
