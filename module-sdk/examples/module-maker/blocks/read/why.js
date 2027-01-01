// Why a file can't be blocks, said in words.
import { t } from '../../../../kit/texts.js';

/** { why, line, given } as blocksFrom gives it (index.js). */
export function whyText({ why, line, given = {} }) {
  const at = { line, ...given };
  if (why === 'import') return t('Line {line} imports “{file}”. Blocks can\'t do that.', at);
  if (why === 'twice') return t('Line {line}: “{name}” is a name that blocks can\'t have. Call it something else.', at);
  if (why === 'head') return t('Line {line}: blocks can\'t do anything with what this is given.', at);
  return why === 'syntax' ? t('There is a mistake in line {line}. Put that right first.', at) : t('Line {line}: blocks can only begin with “when …” or a function.', at);
}
