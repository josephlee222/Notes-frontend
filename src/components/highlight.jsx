// Text with the letters marked that a search found. The query is folded like the text (src/fold.js), so "cafe" marks
// "Café" and カタログ marks ｶﾀﾛｸﾞ. (snippet in noteCardParts.js cuts a long text to the part around the first match.)
import { Box } from '@mui/material';
import { findIn, searchTerms } from '../fold';

const MARK = { bgcolor: '#FFE082', color: '#1f1a00', borderRadius: '3px', px: 0.25 };

export function Highlight({ text, q }) {
  const found = q ? findIn(text, searchTerms(q)) : [];
  if (!found.length) return text;
  const out = [];
  let at = 0;
  for (const [from, to] of found) {
    out.push(text.slice(at, from));
    out.push(
      <Box component="mark" key={from} sx={MARK}>
        {text.slice(from, to)}
      </Box>,
    );
    at = to;
  }
  return [...out, text.slice(at)];
}
