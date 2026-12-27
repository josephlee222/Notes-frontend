import { memo, useState } from 'react';
import { Checkbox } from '@mui/material';
import FileIcon from '../../components/FileIcon';
import { dateOnly, formatBytes } from '../../format';
import { aside, t, tn } from '../../i18n';
import { noteVtProps } from '../../motion';
import { describe, nameOf, placeKey } from './places';

const SHOWN = 2; // places in a row before the rest is behind "+3 more"

// Opens the file in a new tab: pictures, sound and PDFs show there, everything else downloads.
function Preview({ file }) {
  const [failed, setFailed] = useState(false);
  const name = nameOf(file);
  const pdf = file.mime_type === 'application/pdf';
  const shows = file.kind !== 'file' || pdf;
  return (
    <a
      className={pdf ? 'preview pdf' : 'preview'}
      href={shows ? file.url : `${file.url}?download=1`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={shows ? t('Open {name}', { name }) : t('Download {name}', { name })}
    >
      {file.thumb_url && !failed ? (
        <img src={file.thumb_url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <FileIcon ext={file.kind === 'audio' ? 'mp3' : name.split('.').pop().toLowerCase()} />
      )}
    </a>
  );
}

function Place({ place, user, onOpen }) {
  const { Icon, title, short, noteId } = describe(place, user);
  const inside = (
    <>
      <Icon />
      <span>{place.type === 'history' ? t('Only in earlier versions of “{title}”', { title }) : short ? aside(title, short) : title}</span>
    </>
  );
  if (!noteId) return <div className="place">{inside}</div>;
  return (
    <button type="button" className="place" onClick={(e) => onOpen(noteId, e.currentTarget)}>
      {inside}
    </button>
  );
}

function Unused({ file }) {
  return (
    <div className="small">
      {file.state === 'maybe' ? t('Maybe in a locked note') : t('Not used in any note')}
      {file.state === 'unused' && file.delete_on && <div>{t('Will be deleted on {date}', { date: dateOnly(file.delete_on) })}</div>}
    </div>
  );
}

/** One file: what it is, where it is used, and a box to select it. A tap beside the links and buttons selects it too. */
const FileRow = memo(function FileRow({ file, index, selected, user, onToggle, onOpenNote }) {
  const [all, setAll] = useState(false);
  const name = nameOf(file);
  const places = all || file.places.length === SHOWN + 1 ? file.places : file.places.slice(0, SHOWN);
  const more = file.places.length - places.length;
  return (
    <li {...noteVtProps(file.id)} data-masonry-index={index} data-selected={selected || undefined} onClick={(e) => !e.target.closest('a, button, input') && onToggle(file.id)}>
      <Preview file={file} />
      <div className="about">
        <div className="name" title={name}>
          {name}
        </div>
        <div className="small">
          {formatBytes(file.size)} · {dateOnly(file.created_at)}
        </div>
      </div>
      <div className="places">
        {places.length ? places.map((p) => <Place key={placeKey(p)} place={p} user={user} onOpen={onOpenNote} />) : <Unused file={file} />}
        {more > 0 && (
          <button type="button" className="place more" onClick={() => setAll(true)}>
            {tn(more, '+{n} more', '+{n} more')}
          </button>
        )}
      </div>
      <Checkbox className="check" checked={selected} onChange={() => onToggle(file.id)} slotProps={{ input: { 'aria-label': t('Select {name}', { name }) } }} />
    </li>
  );
});
export default FileRow;
