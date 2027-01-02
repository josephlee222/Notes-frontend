// For the tests: a gallery as the app has it, for `gallery` of notes-sdk.js. vi.mock('notes-sdk', async (original) => ({ ...(await original()), gallery }));
import { galleryItems, galleryMethods } from '../../../preview/gallery.js';

/** all: what is in it, { title, content, … } for each; calls: what was asked for; fails: an error, or fails(method, params) that gives one; waits(method, params): a promise to answer after, or nothing; shares(item): what the app's window makes of it. */
export const made = { all: [], calls: [], fails: null, waits: null, shares: (item) => item };
/** Begin anew with these. */
export function fill(samples) {
  Object.assign(made, { all: galleryItems(samples), calls: [], fails: null, waits: null, shares: (item) => item });
}
export const error = (code) => Object.assign(new Error(code), { code });
const ask = (method, params, run) => {
  made.calls.push([method, params]);
  const why = typeof made.fails === 'function' ? made.fails(method, params) : made.fails;
  return Promise.all([made.waits?.(method, params), new Promise((done) => setTimeout(done))]).then(() => {
    if (why) throw why;
    return structuredClone(run(galleryMethods({ gallery: made.all }, () => {})));
  });
};
export const gallery = {
  list: (params = {}) => ask('list', params, (g) => g['gallery.list'](params)),
  get: (id) => ask('get', id, (g) => g['gallery.get']({ id }).item),
  take: (id) => ask('take', id, (g) => g['gallery.take']({ id })),
  remove: (id) => ask('remove', id, (g) => g['gallery.remove']({ id })),
  share: (item) => ask('share', item, (g) => (made.shares(item) ? g.share(made.shares(item)) : null)),
  report: (item) => ask('report', item, () => true),
};
