// The list "Tabs" of a part that only holds such: write what is on them, add one, put them in another order, take one away. It is the list for texts, over the parts themselves.
import { snack, t } from 'notes-kit/react';
import { kindOf } from '../model/catalogue.js';
import { movePart, newPart, putPart, removePart, setProps } from '../model/project.js';
import { useProject } from '../state/useProject.jsx';
import { useTyping } from './Control.jsx';
import { OptionsInput } from './fields.jsx';
import { kindName, usePlanner } from './Planner.jsx';

export function PanesInput({ part }) {
  const { project, editor, change, undo } = useProject();
  const { screen, openPane } = usePlanner();
  const typing = useTyping();
  const { name: inside, parts } = part;
  const onChange = (_, { was, now, from, to, at }, how) => {
    const one = parts[at ?? from];
    const merge = `${how} panes ${inside}`;
    if (how === 'add') {
      const made = newPart(project, kindOf(part.type).only[0], { text: '' });
      change((p) => putPart(p, made, { screen, inside, at }));
    } else if (how === 'move') change((p) => movePart(p, one.name, { screen, inside, at: to > from ? to + 1 : to }), { merge });
    else if (how === 'remove') {
      change((p) => removePart(p, one.name));
      const after = editor.project;
      if (one.parts.length) snack(t('{part} was deleted', { part: one.props.text || kindName(one) }), { undo: () => editor.project === after && undo() });
    } else change((p) => typing.keep(p, setProps(p, one.name, { text: now }), was, now), { merge });
  };
  return (
    <OptionsInput
      label={kindName(part)}
      add={t('Add a tab')}
      least={1}
      value={parts.map((one) => one.props.text ?? '')}
      onFocus={(at) => {
        typing.start();
        openPane(parts[at].name);
      }}
      onChange={onChange}
    />
  );
}
