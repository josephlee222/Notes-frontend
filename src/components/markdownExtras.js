// Heavier Markdown plugins, loaded on demand.
import rehypeHighlight from 'rehype-highlight';
import remarkMath from '../markdown/remarkMath';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import './highlight.css';

export default { rehypeHighlight, remarkMath, rehypeKatex };
