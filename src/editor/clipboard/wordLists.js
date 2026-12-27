// Lists from Word. The desktop program writes every item as a paragraph that carries its bullet or number as text and
// its level in a style (mso-list:l0 level2 lfo1); Word on the web puts every item in a list of its own, with the level in
// an attribute. Both become ordinary nested lists.
const LEVEL = /mso-list:\s*l\d+\s+level(\d+)/;
const IGNORE = '[style*="mso-list:Ignore"]'; // Word's name for the bullet or number in the text
const NUMBER = /[\d①-⑳一二三四五六七八九十]|^\(?[a-z]{1,5}[.)]$/i;

function itemOf(el) {
  if (el.localName === 'p') {
    const level = LEVEL.exec(el.getAttribute('style'));
    if (!level) return null;
    const mark = el.querySelector(IGNORE);
    const sign = mark?.textContent.trim() || '';
    mark?.remove();
    return { level: Number(level[1]), ordered: NUMBER.test(sign), start: Number(/(\d+)\D*$/.exec(sign)?.[1]) || 1, nodes: el.childNodes };
  }
  const li = el.querySelector('li');
  if (!li) return null;
  const list = li.parentElement;
  return { level: Number(li.getAttribute('data-aria-level')) || 1, ordered: list.localName === 'ol', start: Number(list.getAttribute('start')) || 1, nodes: li.childNodes };
}

export function wordLists(body, make) {
  // A numbered heading keeps its number, as text.
  for (const el of body.querySelectorAll('h1,h2,h3,h4,h5,h6')) for (const mark of el.querySelectorAll(IGNORE)) mark.replaceWith(`${mark.textContent.trim()} `);
  let open = []; // the lists the next item can go in, outermost first: { el, level, ordered }
  for (const el of body.querySelectorAll('p[style*="mso-list"],div.ListContainerWrapper')) {
    const item = itemOf(el);
    if (!item) continue;
    if (open[0]?.el !== el.previousElementSibling) open = [];
    while (open.length > 1 && open.at(-1).level > item.level) open.pop();
    let list = open.at(-1);
    if (open.length === 1) list.level = Math.min(list.level, item.level);
    if (list?.level === item.level && list.ordered !== item.ordered) {
      open.pop();
      list = null;
    }
    if (list?.level !== item.level) {
      const next = make(el, item.ordered ? 'ol' : 'ul');
      if (item.ordered && item.start > 1) next.setAttribute('start', item.start);
      if (open.length) open.at(-1).el.lastElementChild.append(next);
      else el.before(next);
      open.push((list = { el: next, level: item.level, ordered: item.ordered }));
    }
    list.el.append(make(el, 'li', ...item.nodes));
    el.remove();
  }
}
