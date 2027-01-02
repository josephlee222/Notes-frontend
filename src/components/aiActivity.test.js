import { describe, expect, it } from 'vitest';
import { activityNotes, activityReason, activityTitle, TOOL_TEXT } from './aiActivity';
import tools from './ai_tools.json';

const row = (over) => ({ tool: 'get_note', kind: 'read', outcome: 'ok', note_ids: [], count: 1, summary: null, from_card: false, ...over });

describe('what an AI app did', () => {
  // ai_tools.json is a copy of tests/ai_tools.json in Notes-backend, whose tests check it against the tools there are.
  it('has a name for every tool', () => {
    expect(tools.filter((tool) => !TOOL_TEXT[tool])).toEqual([]);
    expect(Object.keys(TOOL_TEXT).filter((tool) => !tools.includes(tool))).toEqual([]);
  });

  it('never shows the name of a tool this app does not know yet', () => {
    expect(activityTitle(row({ tool: 'new_tool', kind: 'share', outcome: 'confirm' }))).toBe('Shared content · asked to confirm');
    expect(activityTitle(row({ tool: 'new_tool', kind: 'other' }))).toBe('Read content');
  });

  it('counts changes, not notes that were only read', () => {
    expect(activityTitle(row({ tool: 'update_notes_matching', kind: 'write', count: 12 }))).toBe('Changed several notes (12)');
    expect(activityTitle(row({ tool: 'search_notes', count: 12 }))).toBe('Searched notes');
    expect(activityTitle(row({ tool: 'ui_add_task', kind: 'write', from_card: true, outcome: 'error' }))).toBe('Added task · from a card · failed');
  });

  it('says why it was refused, and what the server wrote only then', () => {
    const why = (outcome, summary) => activityReason(row({ outcome, summary }));
    expect(why('denied', 'missing notes:trash')).toBe('Missing permission: Move notes to trash');
    expect(why('denied', 'module templates is off')).toBe('Templates is turned off');
    expect(why('denied', 'module newer is off')).toBe('module newer is off');
    expect(why('limited', 'Too many changes: limit is 20 a minute')).toBe('Too many changes: limit is 20 a minute');
    expect(why('limited', 'At most 50 notes an hour can be moved to the trash')).toBe('At most 50 notes an hour can be moved to trash');
    expect(why('error', 'Note 5f3c is in the trash')).toBe('Note is in Trash');
    expect(why('error', 'This connection can only use some labels')).toBe('Outside the allowed labels');
    expect(why('denied', 'label limit unreadable')).toBe('No note access: choose labels again');
    expect(why('error', 'No such heading')).toBe('Requested item not found');
    expect(why('error', 'That confirm_token was used already and its change was made. To do it again, …')).toBe('Change already made');
    expect(why('error', 'Other')).toBe('Other');
    expect(why('error', null)).toBe('');
    expect(why('confirm', 'This moves 1 note(s) to the trash: Diagnosis')).toBe('');
    expect(why('ok', 'renamed label on 3 note(s)')).toBe('');
  });

  it('names the notes that are on this device', () => {
    const byId = new Map([
      ['a', { title: 'Trip' }],
      ['b', { title: 'Secret', locked: true }],
      ['c', { title: ' ' }],
      ['d', { title: 'Plan' }],
      ['e', { title: '', encrypted: 'x' }],
    ]);
    const names = (...note_ids) => activityNotes(row({ note_ids }), byId);
    expect(names()).toBe('');
    expect(names('gone')).toBe('');
    expect(names('a', 'gone', 'b')).toBe('Trip, Locked note');
    expect(names('a', 'b', 'c', 'd', 'e')).toBe('Trip, Locked note, Untitled and 2 more');
  });
});
