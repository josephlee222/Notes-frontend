import { addUploads } from '../uploads/queue';
import DrawingDialog from './DrawingDialog';
import { useShell } from './shell';
import VoiceDialog from './VoiceDialog';

/** The windows in which a file for a note is made: kind 'voice' or 'drawing'. App.jsx has it, not the note's page: turning
 *  a phone can draw that page anew, beside the list, and that must not end a recording. What was made goes to the upload
 *  manager, which puts it in the note, open or not. */
export default function MakeFile({ open, kind, noteId, onClose }) {
  const { toast } = useShell();
  const props = { onClose, onSave: (file) => addUploads(noteId, [file], { notify: toast }) };
  return (
    <>
      <VoiceDialog open={open && kind === 'voice'} {...props} />
      <DrawingDialog open={open && kind === 'drawing'} {...props} />
    </>
  );
}
