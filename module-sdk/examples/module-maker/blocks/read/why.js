// Why a file can't be blocks, said in words.
import { t } from '../../../../kit/texts.js';

/** { why, line, given } as blocksFrom gives it (index.js). */
export function whyText({ why, line, given = {} }) {
  const at = { line, ...given };
  if (why === 'import') return t("Line {line}: blocks can't import “{file}”.", at);
  if (why === 'twice') return t("Line {line}: blocks can't use the name “{name}”.", at);
  if (why === 'head') return t("Line {line}: blocks can't use what this is given.", at);
  if (why === 'screen') return t('Line {line}: this belongs to the screen “{name}”.', at);
  if (why === 'when') return t('Line {line}: there is no block for this “when …”.', at);
  return why === 'syntax' ? t('Fix the mistake in line {line} first.', at) : t('Line {line}: blocks begin with “when …” or a function.', at);
}
