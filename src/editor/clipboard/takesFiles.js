/**
 * Whether a paste or drop is about its files. Excel, Word, Sheets and the like put a picture of what was copied next to
 * the text itself: there the text goes in. A copied picture or screenshot comes alone, or with nothing but its <img>.
 */
export function takesFiles(data) {
  if (!data?.files?.length) return false;
  const html = data.getData('text/html');
  if (!html) return true;
  const { body } = new DOMParser().parseFromString(html, 'text/html'); // (nothing in it runs or loads)
  body.querySelectorAll('style,script,title,xml').forEach((el) => el.remove());
  return !body.textContent.trim() && !body.querySelector('td,th') && body.querySelectorAll('img[src^="http"]').length < 2;
}
