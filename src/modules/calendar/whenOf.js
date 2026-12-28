import { editedAt } from '../../noteFields';

/** A note shows on the day it was last edited or the day it was created. */
export const whenOf = (n, by) => (by === 'edited' ? editedAt(n) : n.created_at);
