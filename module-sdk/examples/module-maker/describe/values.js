// What stands in a property of a part, as the maker keeps it: whatever way it was written in, as long as it is clear what is meant.
import { compile, inHoles, namesIn } from '../made/expr.js';
import { choiceNamed } from './aliases.js';

const isPlain = (v) => ['string', 'number', 'boolean'].includes(typeof v);
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const straight = (text) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
/** A sum. In it data stands by its name alone, so what code needs around it goes: data.glasses, note().title, Math.round(x). */
export const sumFrom = (v) =>
  straight(String(v)).trim()
    .replace(/^\$?\{([^{}]*)\}$/, '$1')
    .replace(/\?\.(?=\[)/g, '')
    .replace(/\?\.(?=[\p{L}_])/gu, '.')
    .replace(/(?<![\p{L}\p{N}_$.'"])(?:data|Math)\s*\.\s*(?=[\p{L}_])/gu, '')
    .replace(/(?<![\p{L}\p{N}_$.])(note|given)\(\s*\)/gu, '$1')
    .trim();
/** Words with sums in {…}. {{title}} is how others write {title}. */
const textFrom = (v) =>
  inHoles(
    String(v).replace(/\{\{([^{}]+)\}\}/g, (all, sum) => (!compile(sumFrom(sum)).error && namesIn(sumFrom(sum)).length ? `{${sum}}` : all)),
    sumFrom,
  );
const YES = { true: true, yes: true, false: false, no: false };

/** The value for a property of this kind, or undefined where it can't be that. */
export function valueOf(v, { kind, options }) {
  if (kind === 'options') {
    const all = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/\s*[,，、\n]\s*/).filter(Boolean) : null;
    return all?.map((one) => (isObject(one) ? (one.label ?? one.name ?? one.title ?? one.value) : one)).filter(isPlain).map((one) => textFrom(one));
  }
  if (!isPlain(v)) return undefined;
  if (kind === 'yesno') return typeof v === 'boolean' ? v : YES[String(v).toLowerCase()];
  if (kind === 'number') return String(v).trim() && Number.isFinite(+v) ? +v : undefined;
  if (kind === 'choice') return choiceNamed(v, options);
  if (['sum', 'yesSum', 'list', 'data'].includes(kind)) return sumFrom(v);
  if (kind === 'field') return sumFrom(v).replace(/^item\./, '').replace(/^(['"])(.*)\1$/, '$2');
  if (kind === 'screen') return String(v).trim().replace(/\.json$/i, '');
  return textFrom(v);
}
