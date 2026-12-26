// The links from notes to pictures and files: to the server while they are in the app, to files next to them in an export.
import { attachmentMarkdown } from '../components/attachments';
import { markdownFor } from '../uploads/queue';
import { baseName, splitName } from './fileNames';

// An uploaded file's address, and its name on the server. (Of any server of this app: it may have moved since.)
const UPLOAD = /https?:\/\/[\w.-]+(?::\d+)?\/uploads\/([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.[a-z0-9]{2,5})(?:\?[\w=&]*)?/gi;

/** The uploaded files a text uses: name on the server -> { url, label }, its address and what the text calls it. */
export function uploadsIn(text) {
  const out = new Map();
  for (const m of text.matchAll(UPLOAD)) {
    if (out.get(m[1])?.label) continue;
    // [📎 name](address) of a file, ![name](address) of a picture (without its ending), 🎤 for a recording.
    const [, label] = /\[([^[\]\n]*)\]\(<?$/.exec(text.slice(Math.max(0, m.index - 300), m.index)) || [];
    out.set(m[1], { url: m[0].replace(/\?.*$/, ''), label: (label || '').replace(/^(?:📎|🎤) ?/u, '') });
  }
  return out;
}
/** swap(name on the server) gives what stands there instead of the address, or null to leave it. */
export const swapUploads = (text, swap) => text.replace(UPLOAD, (url, name) => swap(name) ?? url);

// In a link: without what ends one. Letters of other scripts stay, so the link can be read.
const inLink = (path) => path.replace(/[^\w./~\-\u0080-\uffff]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
/** The link to a file of the export, from a note in `folder` (one deep, or none). */
export const relative = (path, folder) => `${folder ? '../' : ''}${inLink(path)}`;

function decoded(path) {
  if (!path.includes('%')) return path; // (quicker)
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

const PATH = /(?:\.\.\/)?(files\/[^\s()<>"'`]+)/g;
/** What a text already has that reads like a path in an export, in links to elsewhere too (https://…/files/plan.pdf). No
 *  file may get such a path, or the import would take these words for a link to it. */
export const pathsIn = (text) => Array.from(text.matchAll(PATH), ([, path]) => `${path}\n${decoded(path)}\n`).join('');

/** The files of an export of this app that a text links to. paths: all there are, as the links have them (see relative);
 *  swap(path) as in swapUploads. A path is one of ours only when it is there, so other words stay as they are. */
export function swapOwn(text, paths, swap) {
  // (800: more than the longest name takes, all of it as %20.)
  const link = /(?:\.\.\/)?(files\/[^\s()<>"'`/]{1,800})/g;
  let [out, at] = ['', 0];
  for (let m; (m = link.exec(text)); ) {
    const [, rest] = m;
    // What follows a link without a space, as in Japanese, belongs to the text, and there can be another link in it.
    let end = rest.length;
    while (end > 6 && !paths.has(decoded(rest.slice(0, end)))) end--;
    link.lastIndex += end - rest.length;
    if (end === 6) continue;
    const stop = link.lastIndex;
    out += text.slice(at, m.index) + (swap(decoded(rest.slice(0, end))) ?? text.slice(m.index, stop));
    at = stop;
  }
  return out + text.slice(at);
}

const CODE = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]*`)/;
const TARGET = String.raw`(<[^<>\n]*>|[^\s()<>]*(?:\([^\s()]*\)[^\s()<>]*)*)`;
const LINK = new RegExp(String.raw`(!?)(\[(?:[^[\]\\]|\\.|\[[^[\]]*\])*\]\(\s*)${TARGET}((?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\))`, 'g');
const EMBED = /(!?)\[\[([^\]\n|#]+)(?:#[^\]\n|]*)?(?:\|[^\]\n]*)?\]\]/g;
const TAG = /(<(?:img|audio|video|source|a)\b[^>]*?\b(?:src|href)=)(["'])(.*?)\2/gi;
const DEFINITION = /^( {0,3}\[[^\]\n]+\]:[ \t]+)(<[^<>\n]*>|\S+)/gm;

/** The links to files in a text of another app, code left out: ![](picture.png), [a](files/plan.pdf), ![[picture.png]].
 *  swap(path) gives what an upload answered ({ url, kind, … }) for a file that is there, or null. */
export function swapOthers(text, swap) {
  const find = (target) => {
    const path = target.replace(/^<(.*)>$/, '$1');
    return /^([a-z][a-z\d+.-]*:|#|\/\/)/i.test(path) ? null : swap(decoded(path)) || swap(decoded(path.replace(/[?#].*$/, '')));
  };
  const url = (target) => find(target)?.url ?? target;
  return text
    .split(CODE)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(EMBED, (all, embed, target) => {
              const res = swap(target.trim());
              if (!res) return all; // a link to a note
              const name = baseName(target.trim());
              return embed ? markdownFor(res, { name }) : `[${splitName(name)[0].replace(/[[\]]/g, ' ')}](${res.url})`;
            })
            .replace(LINK, (all, embed, before, target, after) => {
              const res = target && find(target);
              if (!res) return all;
              return embed && res.kind === 'file' ? attachmentMarkdown(res) : `${embed}${before}${res.url}${after}`;
            })
            .replace(TAG, (all, before, quote, target) => `${before}${quote}${url(target)}${quote}`)
            .replace(DEFINITION, (all, before, target) => `${before}${url(target)}`),
    )
    .join('');
}
