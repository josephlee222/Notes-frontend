// Whether the keyboard is in the middle of a word in some text field right now: Japanese, Chinese and Korean input, and
// most words on Android. Putting other text into the field then makes the input method write its letters again
// (にほにほん日本), so text from outside waits until the word is done.
const ANDROID = typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent);
const REST = 5000; // Android keeps the last word open for as long as the caret is on it: a pause ends it too

let field = null;
let at = 0;
if (typeof document !== 'undefined') {
  for (const type of ['compositionstart', 'compositionupdate', 'compositionend'])
    document.addEventListener(
      type,
      (e) => {
        field = type === 'compositionend' ? null : e.target;
        at = Date.now();
      },
      true,
    );
}

export const composing = () => !!field && field === document.activeElement && !(ANDROID && Date.now() - at > REST);
