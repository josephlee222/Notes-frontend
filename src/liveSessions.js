// Which notes are being edited live right now. Apart from live.js, which does the work and comes with the note page:
// the sync, there from the start of the app, only asks this.
export const sessions = new Map(); // note id -> open LiveSession (live.js)

// True while a live session that has joined holds this note's text: its edits reach the server as live
// updates (queued while offline), so normal sync leaves title/content out of its PUT. Before the session
// joins, or after it ends, sync sends the text with its base so the server merges it.
export const liveCovers = (id) => !!sessions.get(id)?.joined;
/** True while such a session has edits the server hasn't answered yet. */
export const liveUnsent = (id) => liveCovers(id) && sessions.get(id).pending.length > 0;
