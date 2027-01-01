// What the blocks of "Screen" become.
import { t } from '../../../../kit/texts.js';
import { quote } from '../../model/print.js';
import { propsOf } from '../../model/catalogue.js';
import { ANY, TEXT, valueOf, YESNO } from '../types.js';
import { joined, memberOf, object, value } from './tools.js';

const typeOfPart = (w, block) => w.known.parts.get(w.field(block, 'PART'));
/** part('add').set({ text: … }). Words are shown as they are given here, so they come through t(). */
const set = (w, block, prop, code) => w.partCall(block, `.set(${object([[prop, code]])})`).code + ';';

export const SCREEN = {
  go: (w, block) => `${w.kit('go')}(${w.screen(block)});`,
  go_with: (w, block) => `${w.kit('go')}(${w.screen(block)}, ${w.value(block, 'THING').code});`,
  back: (w) => `${w.kit('back')}();`,
  given: (w) => w.givenHere(),
  is_screen: (w, block) => joined(w.call('screen', [], TEXT), '===', value(w.screen(block), TEXT), YESNO),
  close: (w) => `${w.kit('ui')}.close();`,
  show: (w, block) => `${w.partCall(block, '.show()').code};`,
  hide: (w, block) => `${w.partCall(block, '.hide()').code};`,
  can_use: (w, block) => `${w.partCall(block, `.${w.choice(block, 'HOW')}()`).code};`,
  set_prop(w, block) {
    const prop = String(w.field(block, 'PROP'));
    const type = typeOfPart(w, block);
    const known = type && propsOf(type).find((p) => p.key === prop);
    if (!prop) return void w.problem(block, t('Choose what of it is changed.'));
    if (type && !known) w.problem(block, t('This part has no “{name}”.', { name: prop }));
    return set(w, block, prop, w.value(block, 'VALUE', known?.kind === 'number' ? 'number' : undefined).code);
  },
  set_look: (w, block) => (w.field(block, 'LOOK') ? set(w, block, 'look', quote(w.field(block, 'LOOK'))) : void w.problem(block, t('Choose a look.'))),
  value_of: (w, block) => w.partCall(block, '.value', valueOf(w.project, w.field(block, 'PART')) || ANY),
  set_value: (w, block) => `${memberOf(w.partCall(block, ''), 'value')} = ${w.value(block, 'VALUE').code};`,
  focus: (w, block) => `${w.partCall(block, '.focus()').code};`,
  timer_do: (w, block) => `${w.partCall(block, `.${w.choice(block, 'HOW')}()`).code};`,
  open_tab: (w, block) => `${w.partCall(block, '.open()').code};`,
};
