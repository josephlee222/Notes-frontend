import { Component, createRef } from 'react';
import { Box } from '@mui/material';
import { canAnimate } from './transitions';
import { EASE, TIMING } from './tokens';

// Engines with scroll anchoring keep the text in place when something above the screen changes height.
const anchors = () => typeof CSS !== 'undefined' && CSS.supports?.('overflow-anchor', 'auto');

const scrollerOf = (el) => {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.scrollHeight > p.clientHeight && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
  }
  return document.scrollingElement;
};

/**
 * A box that glides from its old size to its new one whenever `on` changes, instead of jumping: its height,
 * and the place of children marked data-morph (which move by transform). Off screen it changes at once, and
 * what the person is reading stays where it is when the box is above it.
 */
export default class Morph extends Component {
  box = createRef();
  running = [];

  measure() {
    const el = this.box.current;
    const r = el.getBoundingClientRect();
    return { r, parts: new Map([...el.querySelectorAll('[data-morph]')].map((p) => [p, p.getBoundingClientRect().top - r.top])) };
  }

  getSnapshotBeforeUpdate(prev) {
    return prev.on !== this.props.on && this.box.current ? this.measure() : null;
  }

  componentDidUpdate(_prev, _state, before) {
    if (!before) return;
    this.running.forEach((a) => a.cancel());
    this.running = [];
    const el = this.box.current;
    const now = this.measure();
    const from = before.r.height;
    const to = now.r.height;
    if (before.r.bottom <= 0) {
      if (from !== to && !anchors()) scrollerOf(el).scrollTop += to - from;
      return;
    }
    if (before.r.top > window.innerHeight || !canAnimate()) return;
    const opts = { duration: TIMING.fold.enter, easing: EASE.emphasizedDecelerate };
    if (Math.abs(from - to) >= 1) {
      el.style.overflow = 'clip';
      const a = el.animate([{ height: `${from}px` }, { height: `${to}px` }], opts);
      const done = () => this.running.includes(a) && (el.style.overflow = '');
      a.finished.then(done, done);
      this.running.push(a);
    }
    for (const [part, top] of now.parts) {
      const was = before.parts.get(part);
      if (was != null && Math.abs(was - top) >= 1) this.running.push(part.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], opts));
    }
  }

  componentWillUnmount() {
    this.running.forEach((a) => a.cancel());
  }

  render() {
    const { on: _on, ...props } = this.props;
    return <Box ref={this.box} {...props} />;
  }
}
