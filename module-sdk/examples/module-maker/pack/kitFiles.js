// What made modules run on, as the texts that go into their packages as kit.js and kit.css: standalone/made.js beside this page, and its styles.
let got = null;

/** { kit, styles }, fetched once. Rejects when they can't be had; the next call tries again. */
export function kitFiles() {
  got ||= Promise.all(['js', 'css'].map(fetchText)).then(
    ([kit, styles]) => ({ kit, styles }),
    (error) => {
      got = null;
      throw error;
    },
  );
  return got;
}

async function fetchText(ending) {
  const answer = await fetch(new URL(`./standalone/made.${ending}`, document.baseURI));
  if (!answer.ok) throw new Error(`made.${ending}: ${answer.status}`);
  return answer.text();
}
