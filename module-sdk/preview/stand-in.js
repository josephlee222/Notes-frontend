// The parts of the app that talk to its server, know its own notes or open its other windows, and what the preview has instead.
export const STANDS_IN = {
  'src/AuthContext': 'auth.js',
  'src/components/shell': 'shell.js',
  'src/db': 'server.js',
  'src/live': 'server.js',
  'src/modules/ModuleOff': 'Missing.jsx',
  'src/noteEvents': 'server.js',
  'src/notes': 'server.js',
  'src/pages/NotFound': 'Missing.jsx',
  'src/sync': 'server.js',
  'src/trying/TryModule': 'Missing.jsx', // (Only an admin can try a module, and nobody is one in the preview.)
};
