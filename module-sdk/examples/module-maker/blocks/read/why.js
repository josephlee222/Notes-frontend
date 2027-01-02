// Why a file can't be blocks, said in words.
import { t } from '../../../../kit/texts.js';

/** { why, line, given } as blocksFrom gives it (index.js). */
export function whyText({ why, line, given = {} }) {
  const at = { line, ...given };
  if (why === 'import') return t("Line {line}: blocks can't import “{file}”", at);
  if (why === 'twice') return t("Line {line}: blocks can't use the name “{name}”", at);
  if (why === 'head') return t("Line {line}: blocks can't use these parameters", at);
  if (why === 'screen') return t('Line {line}: belongs to screen “{name}”', at);
  if (why === 'when') return t('Line {line}: no block for this event', at);
  return why === 'syntax' ? t('Line {line}: syntax error', at) : t('Line {line}: not in an event or function', at);
}
