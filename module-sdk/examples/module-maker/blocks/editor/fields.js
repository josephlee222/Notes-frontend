// What can be set in a block: something chosen (a dark pill), something written (a white one) and the plus and minus of blocks that grow.
import * as Blockly from 'blockly/core';
import { dateText, openMenu, t } from 'notes-kit/react';
import { plainNumber } from '../../data/values.js';
import { iconOfData } from '../../layout/icons.js';
import { isName } from '../../model/project.js';
import { choicesFor, labelFor } from './choices.js';
import { PILL } from './renderer.js';
import { worldAt } from './world.js';

const { Events, Field, FieldTextInput, utils } = Blockly;
const { dom, Size, Svg } = utils;
const PAD = 12;
const ARROW = { width: 9, gap: 8 };
/** Do something to a block that is one step. */
export function together(fn) {
  const was = Events.getGroup();
  if (!was) Events.setGroup(true);
  try {
    return fn();
  } finally {
    if (!was) Events.setGroup(false);
  }
}

/** Whether a finger is used: then what is written gets a sheet of its own, with room for the keyboard under it. */
const byTouch = (e) => (e?.pointerType ? e.pointerType !== 'mouse' : matchMedia('(pointer: coarse)').matches);
/** Something opens over the blocks. (After a finger the browser still sends a click to what lies there by then, which would close it at once.) */
export const opens = (fn, e) => (byTouch(e) ? setTimeout(fn, 60) : fn());

/** One of the parts, the data or the screens of the project, or of a few words. It keeps a value that isn't there any more: it says so, and can be changed. */
export class Choice extends Field {
  constructor(arg) {
    super(Field.SKIP_SETUP);
    this.SERIALIZABLE = true;
    this.maxDisplayLength = 34;
    this.arg = arg;
    this.value_ = arg.options ? arg.options[0][0] : '';
  }
  isFullBlockField() {
    return !!this.getSourceBlock()?.isSimpleReporter();
  }
  initView() {
    if (this.isFullBlockField()) this.clickTarget_ = this.sourceBlock_.getSvgRoot();
    else this.createBorderRect_();
    this.createTextElement_();
    if (!this.arg.plain) this.arrow = dom.createSvgElement(Svg.PATH, { class: 'arrow', d: 'M0 0h9l-4.5 5z', 'aria-hidden': 'true' }, this.fieldGroup_);
    for (const name of ['blocklyField', 'pill']) dom.addClass(this.fieldGroup_, name);
    this.recomputeAriaContext();
  }
  doClassValidation_(value) {
    return value == null ? null : String(value);
  }
  doValueUpdate_(value) {
    super.doValueUpdate_(value);
    this.recomputeAriaContext();
  }
  getText_() {
    return this.sourceBlock_ && worldAt(this.sourceBlock_) ? labelFor(this.sourceBlock_, this.arg, this.value_) : this.value_;
  }
  /** What it says may be another word now, with another name in the project. */
  refresh() {
    if (this.textContent_ && this.textContent_.nodeValue !== this.getDisplayText_()) this.forceRerender();
  }
  applyColour() {
    this.borderRect_?.setAttribute('fill', this.sourceBlock_.getColourSecondary());
  }
  render_() {
    this.textContent_.nodeValue = this.getDisplayText_();
    const wide = dom.getTextSize(this.textElement_).width;
    const pad = this.borderRect_ ? PAD : 0;
    this.size_ = new Size(pad * 2 + wide + (this.arrow ? ARROW.gap + ARROW.width : 0), this.borderRect_ ? PILL : this.getConstants().FIELD_TEXT_HEIGHT);
    this.positionTextElement_(pad, wide);
    this.positionBorderRect_();
    this.arrow?.setAttribute('transform', `translate(${pad + wide + ARROW.gap}, ${this.size_.height / 2 - 2})`);
  }
  showEditor_(e) {
    const block = this.sourceBlock_;
    const world = worldAt(block);
    const { arg } = this;
    const choices = choicesFor(block, arg);
    const icons = arg.pick === 'data' || arg.pick === 'field';
    const items = choices.map(({ heading, value, label, hint, kind }) => (heading ? { heading } : { label, hint, ...(icons && { icon: iconOfData(kind) }), checked: value === this.value_, onPick: () => this.choose(value) }));
    if (this.value_ && !choices.some((c) => c.value === this.value_)) items.unshift({ label: this.getText(), hint: t("isn't there any more"), checked: true, onPick: () => {} });
    if (arg.pick === 'data') items.push(items.length && { divider: true }, { label: t('New data…'), onPick: () => world.newData(arg.of).then((name) => name && this.choose(name)) });
    if (!items.length) items.push({ label: nothing(arg.pick), disabled: true });
    opens(() => openMenu(this.borderRect_ || block.pathObject.svgPath, items, { label: t('Choose') }), e);
  }
  choose(value) {
    if (value === this.value_ || this.sourceBlock_.isDeadOrDying()) return;
    together(() => {
      this.setValue(value);
      this.sourceBlock_.follow?.(this.name);
    });
  }
}
const nothing = (pick) => ({ part: t('No part of this screen can do this'), function: t('You have no blocks of your own yet'), field: t('It has no fields that fit'), look: t('It has only one look') })[pick] || t('There is nothing to choose');

const CLOCK = /^([01]?\d|2[0-3]):[0-5]\d$/;
/** Something written. arg.write: number, text, words (with data in them), sum, name, code or day. */
export class Line extends FieldTextInput {
  constructor(arg) {
    super(Field.SKIP_SETUP);
    this.maxDisplayLength = 40;
    this.arg = arg;
    this.value_ = arg.start ?? '';
  }
  initView() {
    super.initView();
    for (const name of ['pill', 'white']) dom.addClass(this.fieldGroup_, name);
    dom.addClass(this.textElement_, 'white');
    if (this.isMono()) dom.addClass(this.textElement_, 'mono');
  }
  isMono() {
    return ['sum', 'code'].includes(this.arg.write);
  }
  /** What the value would be, or null where it can't be. */
  doClassValidation_(value) {
    const text = String(value ?? '');
    if (this.arg.write === 'number') {
      const n = Number(plainNumber(text));
      return text.trim() && Number.isFinite(n) ? Math.max(n, this.arg.min ?? -Infinity) : null;
    }
    if (this.arg.write === 'name') return isName(text.trim()) ? text.trim() : null;
    if (this.arg.write === 'day') return /^\d{4}-\d\d-\d\d$/.test(text) ? text : null;
    if (this.arg.time) return CLOCK.test(text.trim()) ? text.trim().padStart(5, '0') : null;
    return text;
  }
  getText_() {
    if (this.isBeingEdited_ && this.htmlInput_) return this.htmlInput_.value;
    return this.arg.write === 'day' ? dateText(this.value_) : null;
  }
  /** Words with what is out of the data in another colour, and a grey word where nothing is. */
  updateSize_(margin) {
    const text = this.getDisplayText_();
    const pieces = this.arg.write === 'words' ? text.split(/(\{[^{}]*\})/).filter(Boolean) : [text].filter(Boolean);
    const tspan = (words, name) => {
      const node = dom.createSvgElement(Svg.TSPAN, name ? { class: name } : {});
      node.textContent = words;
      return node;
    };
    this.textElement_.replaceChildren(...(pieces.length ? pieces.map((piece) => tspan(piece, this.arg.write === 'words' && piece[0] === '{' && piece.length > 2 && 'data')) : [tspan(this.isBeingEdited_ ? '\u00a0' : this.hint(), 'hint')]));
    super.updateSize_(margin);
  }
  hint() {
    const block = this.sourceBlock_;
    const room = block.outputConnection?.targetConnection?.getParentInput();
    return room?.optional ? t('optional') : this.arg.write === 'code' ? t('code') : t('text');
  }
  applyColour() {
    super.applyColour();
    if (!this.isFullBlockField()) return;
    // (White on white can't be seen: what lies about by itself has a line around it.)
    const block = this.sourceBlock_;
    block.pathObject.svgPath.setAttribute('stroke', block.isShadow() ? 'none' : block.style.colourPrimary);
  }
  showEditor_(e, quiet, focus) {
    if (['code', 'sum', 'day'].includes(this.arg.write) || byTouch(e)) return void opens(() => worldAt(this.sourceBlock_).write(this), e);
    super.showEditor_(e, quiet, focus);
  }
  widgetCreate_() {
    const input = super.widgetCreate_();
    Object.assign(input, { autocomplete: 'off', maxLength: 2000, inputMode: this.arg.write === 'number' ? 'decimal' : 'text' });
    input.dataset.ownUndo = '';
    input.setAttribute('aria-label', this.says());
    if (this.arg.write === 'words') {
      const button = putButton(this, input);
      Blockly.WidgetDiv.getDiv().append(button);
      // (At the edge of the blocks it would be cut off.)
      requestAnimationFrame(() => {
        const over = button.getBoundingClientRect().right + 8 - (button.closest('.maker')?.getBoundingClientRect().right ?? Infinity);
        if (over > 0) button.style.left = `${-over}px`;
      });
    }
    return input;
  }
  widgetDispose_() {
    super.widgetDispose_();
    Blockly.WidgetDiv.getDiv()?.replaceChildren();
  }
  /** What is written here, for who can't see it. */
  says() {
    return { number: t('Number'), words: t('Words'), sum: t('Sum'), name: t('Name'), code: t('Code'), day: t('Day') }[this.arg.write] || (this.arg.time ? t('Time') : t('Text'));
  }
  onFinishEditing_(value) {
    const was = this.valueWhenEditorWasOpened_;
    if (this.arg.write === 'name' && was !== null && was !== value) this.sourceBlock_.renamed?.(this.name, was, value);
  }
  /** Take over what was written in the sheet. */
  take(value) {
    if (this.sourceBlock_.isDeadOrDying()) return;
    const was = this.value_;
    together(() => {
      this.setValue(value);
      if (this.arg.write === 'name' && was !== this.value_) this.sourceBlock_.renamed?.(this.name, was, this.value_);
    });
  }
}
/** Under words that are written: puts data of the project in them. (Choosing ends the writing, so it goes on after that.) */
function putButton(field, input) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'put';
  button.textContent = `{ } ${t('Put data in')}`;
  button.onpointerdown = (e) => e.preventDefault(); // (the cursor stays where it is)
  button.onclick = () => {
    const { value, selectionStart: from, selectionEnd: to } = input;
    const put = (name) => {
      field.take(`${value.slice(0, from)}{${name}}${value.slice(to)}`);
      setTimeout(() => {
        field.showEditor();
        const end = from + name.length + 2;
        field.htmlInput_?.setSelectionRange(end, end);
      }, 30);
    };
    const items = Object.entries(worldAt(field.getSourceBlock()).project.data).map(([name, { kind }]) => ({ label: name, icon: iconOfData(kind), onPick: () => put(name) }));
    Blockly.WidgetDiv.hide();
    openMenu(field.clickTarget_, items.length ? items : [{ label: t('There is no data yet'), disabled: true }], { label: t('Put data in') });
  };
  return button;
}

/** A round plus or minus. press(block, anchor) */
export class Sign extends Field {
  constructor(kind, label, press) {
    super(Field.SKIP_SETUP);
    this.EDITABLE = false;
    Object.assign(this, { kind, label, press, value_: kind });
  }
  initView() {
    const shape = { plus: 'M6.5 11h9M11 6.5v9', minus: 'M6.5 11h9' }[this.kind];
    this.circle = dom.createSvgElement(Svg.CIRCLE, { cx: 11, cy: 11, r: 11 }, this.fieldGroup_);
    dom.createSvgElement(Svg.PATH, { d: shape }, this.fieldGroup_);
    dom.addClass(this.fieldGroup_, 'sign');
    if (this.sourceBlock_.isInFlyout) this.setVisible(false);
    this.recomputeAriaContext();
  }
  isSerializable() {
    return false;
  }
  render_() {
    this.size_ = new Size(22, 22);
  }
  getText_() {
    return this.label;
  }
  showEditor_(e) {
    opens(() => together(() => this.press(this.sourceBlock_, this.circle)), e);
  }
}
