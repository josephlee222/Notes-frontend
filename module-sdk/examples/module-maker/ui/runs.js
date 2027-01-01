// The colour of what happens just now: a block that runs, data that changed. Not that of the app: amber is too pale on white to be seen from the corner of an eye.
export const runs = (palette) => (palette.mode === 'dark' ? '#63e08f' : '#0b8a3e');
/** Words in it, on a light ground of it. */
export const runsText = (palette) => (palette.mode === 'dark' ? '#8ff0b2' : '#0a6a30');
/** So much of it, to lay under something. */
export const runsSoft = (palette) => (palette.mode === 'dark' ? 'rgba(99, 224, 143, 0.2)' : 'rgba(11, 138, 62, 0.14)');
/** The same where nothing may shine through. */
export const runsPaper = (palette) => (palette.mode === 'dark' ? '#1f3d2a' : '#dff0e5');
