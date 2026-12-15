import remarkMath from 'remark-math';
import { math } from 'micromark-extension-math';
import { markdownLineEnding } from 'micromark-util-character';

// remark-math, but a single `$` only starts maths where it can't be money. People write prices
// ("S$12 million ... fined S$43,000") far more often than one-dollar maths, and remark-math turns
// everything between two such dollars into one long formula that can't wrap.
//
// Single-dollar maths follows Pandoc's rules (also used by Obsidian and most Markdown editors):
// the opening `$` has a non-space right after it, the closing `$` has a non-space right before it
// and no digit right after it. `$$...$$` is unchanged. Without a valid close the `$` is plain text.
const SPACE = 32;
const DOLLAR = 36;
const isDigit = (code) => code !== null && code >= 48 && code <= 57;
const isBlank = (code) => code === null || code === SPACE || markdownLineEnding(code);

function safeMathText(options) {
  const base = math(options).text[DOLLAR];
  const single = options?.singleDollarTextMath ?? true;
  return { ...base, tokenize };

  // Same states as micromark-extension-math's mathText, plus the checks above for `$...$`.
  function tokenize(effects, ok, nok) {
    let sizeOpen = 0;
    let size;
    let token;
    let before = null; // the last character inside the maths, to check the one before a closing `$`
    return start;

    function start(code) {
      effects.enter('mathText');
      effects.enter('mathTextSequence');
      return sequenceOpen(code);
    }

    function sequenceOpen(code) {
      if (code === DOLLAR) {
        effects.consume(code);
        sizeOpen++;
        return sequenceOpen;
      }
      if (sizeOpen < 2 && !single) return nok(code);
      if (sizeOpen === 1 && isBlank(code)) return nok(code);
      effects.exit('mathTextSequence');
      return between(code);
    }

    function between(code) {
      if (code === null) return nok(code);
      if (code === DOLLAR) {
        token = effects.enter('mathTextSequence');
        size = 0;
        return sequenceClose(code);
      }
      if (code === SPACE) {
        effects.enter('space');
        effects.consume(code);
        effects.exit('space');
        before = code;
        return between;
      }
      if (markdownLineEnding(code)) {
        effects.enter('lineEnding');
        effects.consume(code);
        effects.exit('lineEnding');
        before = code;
        return between;
      }
      effects.enter('mathTextData');
      return data(code);
    }

    function data(code) {
      if (code === null || code === SPACE || code === DOLLAR || markdownLineEnding(code)) {
        effects.exit('mathTextData');
        return between(code);
      }
      effects.consume(code);
      before = code;
      return data;
    }

    function sequenceClose(code) {
      if (code === DOLLAR) {
        effects.consume(code);
        size++;
        return sequenceClose;
      }
      if (size === sizeOpen) {
        // `$5 and $10`: a price, not maths. Give up on the whole span so the first `$` is text.
        if (sizeOpen === 1 && (isBlank(before) || isDigit(code))) return nok(code);
        effects.exit('mathTextSequence');
        effects.exit('mathText');
        return ok(code);
      }
      token.type = 'mathTextData';
      before = DOLLAR;
      return data(code);
    }
  }
}

export default function remarkMathSafe(options) {
  remarkMath.call(this, options);
  const exts = this.data().micromarkExtensions;
  const ext = exts[exts.length - 1];
  exts[exts.length - 1] = { ...ext, text: { ...ext.text, [DOLLAR]: safeMathText(options) } };
}
