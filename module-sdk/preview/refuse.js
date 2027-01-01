// How the made-up server (made-up.js) says no, and what it checks in a call, in the words of the real one (app/modules/custom/params.py in the backend).

/** What the server says no with: `code` as in the SDK. */
export class RefusedError extends Error {
  constructor(message, code, more = {}) {
    super(message);
    this.code = code;
    this.data = more;
  }
}
export const wrong = (message) => {
  throw new RefusedError(message, 'http_400');
};
export const text = (v, key, most = Infinity) => (v == null || (typeof v === 'string' && v.length <= most) ? v : wrong(`"${key}" must be text${most < Infinity ? ` of up to ${most} characters` : ''}`));
export const flag = (v, key) => (typeof v === 'boolean' ? v : wrong(`"${key}" must be true or false`));
export const count = (v, key, least, most) => (Number.isInteger(v) && v >= least && v <= most ? v : wrong(`"${key}" must be a whole number from ${least} to ${most}`));
