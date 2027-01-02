import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useTheme } from '@mui/material/styles';
import { watchText } from '../textScale';

// A textarea that grows with its text, for InputBase's inputComponent (see GROW_SX). MUI's multiline
// input measures a hidden copy of the whole text on every keystroke, which in a long note cost most of each key press on phones. This one reads the
// textarea's own scrollHeight (laid out for painting anyway) and only grows while typing; when text
// is removed it re-measures with the surrounding box held at its height, so the page can't jump.
const GrowTextarea = forwardRef(function GrowTextarea({ minRows = 1, type: _type, rows: _rows, style, ...props }, ref) {
  const el = useRef(null);
  const lastLength = useRef(-1);
  const setRef = useCallback(
    (node) => {
      el.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const fit = useCallback((shrink) => {
    const t = el.current;
    if (!t) return;
    if (shrink) {
      const box = t.parentElement;
      const held = box.style.minHeight;
      box.style.minHeight = `${box.offsetHeight}px`;
      t.style.height = 'auto';
      t.style.height = `${t.scrollHeight}px`;
      box.style.minHeight = held;
    } else if (t.scrollHeight > t.clientHeight) {
      t.style.height = `${t.scrollHeight}px`;
    }
  }, []);
  const length = String(props.value ?? '').length;
  useLayoutEffect(() => {
    fit(length < lastLength.current || lastLength.current < 0);
    lastLength.current = length;
  }, [length, fit]);
  // A width change re-wraps the text.
  useLayoutEffect(() => {
    const t = el.current;
    if (!t || typeof ResizeObserver !== 'function') return undefined;
    let width = t.clientWidth;
    const ro = new ResizeObserver(() => {
      if (t.clientWidth === width) return;
      width = t.clientWidth;
      fit(true);
    });
    ro.observe(t);
    return () => ro.disconnect();
  }, [fit]);
  // So may another text size, font or line spacing.
  useEffect(() => watchText(() => fit(true)), [fit]);
  const { fontFamily } = useTheme().typography;
  const fitted = useRef(fontFamily);
  useLayoutEffect(() => {
    if (fitted.current !== fontFamily) fit(true);
    fitted.current = fontFamily;
  }, [fontFamily, fit]);
  // And the file of its font, when it comes after the text.
  useEffect(() => {
    const arrived = ({ fontfaces }) => {
      const { fontFamily } = getComputedStyle(el.current);
      if (fontfaces.some(({ family }) => fontFamily.includes(family.replace(/["']/g, '')))) fit(true);
    };
    document.fonts.addEventListener('loadingdone', arrived);
    return () => document.fonts.removeEventListener('loadingdone', arrived);
  }, [fit]);
  return <textarea {...props} ref={setRef} rows={minRows} style={{ ...style, overflow: 'hidden', resize: 'none' }} />;
});

export default GrowTextarea;
