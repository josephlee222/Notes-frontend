// The things of a list while the module runs, to change them by hand. They go into it all at once: half a thing isn't one.
import { useState } from 'react';
import { Button, Typography } from '@mui/material';
import { t } from 'notes-kit/react';
import { Sheet } from '../ui/controls.jsx';
import { fieldsOfThings } from './now.js';
import { newRow, ThingRows } from './ThingRows.jsx';
import { emptyOf } from './values.js';

const MOST = 100; // (more of them would be a table that nobody finds anything in)

/** name, field: of the data; things: all there are. Gives all of them as they are then, or null. */
export function LiveThings({ open, close, name, field, things }) {
  const [fields] = useState(() => fieldsOfThings(field, things).map((f) => ({ ...f, key: f.name })));
  const [first] = useState(() => things.slice(0, MOST).map((thing) => ({ thing, row: newRow({ ...thing }, thing.id) })));
  const [rows, setRows] = useState(() => first.map(({ row }) => row));
  const done = () => {
    const was = new Map(first.map(({ thing, row }) => [row.key, thing]));
    const now = rows.map(({ key, cells }) => ({ ...was.get(key), ...Object.fromEntries(fields.map((f) => [f.name, cells[f.name] ?? emptyOf(f.kind)])) }));
    close([...now, ...things.slice(MOST)]);
  };
  return (
    <Sheet
      open={open}
      onClose={() => close(null)}
      title={name}
      width={640}
      actions={
        <>
          <Button color="inherit" onClick={() => close(null)}>{t('Cancel')}</Button>
          <Button variant="contained" onClick={done}>{t('Use these')}</Button>
        </>
      }
    >
      {things.length > MOST && <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>{t('The first {n} of {all}. The others stay as they are.', { n: MOST, all: things.length })}</Typography>}
      <ThingRows now fields={fields} rows={rows} onChange={setRows} />
    </Sheet>
  );
}
