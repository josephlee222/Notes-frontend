// A picture that the person adds: from the device, with the camera, dropped on it or pasted. It becomes one of their files, and what is kept is its address.
import CHANGE from 'notes-kit/icons/AddAPhotoOutlined';
import IMAGE from 'notes-kit/icons/ImageOutlined';
import REMOVE from 'notes-kit/icons/DeleteOutlined';
import { button, el, icon, say as speak, snack, t as own, trouble } from 'notes-kit';
import { uploads } from 'notes-sdk';
import { keeper, put, say } from './tools.js';

const KINDS = 'image/jpeg,image/png,image/webp,image/gif'; // (written out: then an iPhone gives a JPEG for what it took itself)
/** The address of a small copy, which the app makes of each picture that was added. For any other address it is the same one. */
export const copyOf = (url, size) => (/\/uploads\/[^?#]+$/.test(url) ? `${url}?w=${size > 320 ? 960 : 320}` : url);
/** Done when this picture is there, or can't be had. */
const fetched = (from) => Promise.resolve(Object.assign(new Image(), { src: from }).decode?.()).catch(() => {});

export const photo = {
  make(p) {
    const keep = keeper(p, '');
    let going = null; // the file that was picked, { from, busy }, until the picture itself can be shown
    let shown = '';
    let broken = false;
    const still = p.design ? { tabindex: -1 } : {};
    const picker = (more) => el('input', { type: 'file', accept: KINDS, hidden: true, onchange: (e) => (add(e.target.files[0]), (e.target.value = '')), ...more });
    const [file, camera] = [picker(), picker({ capture: 'environment' })];
    const name = el('span', { class: 'name' });
    const image = el('img', { draggable: false, onerror: () => ((broken = true), draw()) });
    const missing = el('span', { class: 'missing' }, icon(IMAGE));
    const spinner = el('div', { class: 'spinner' });
    const pick = el('button', { type: 'button', class: 'add', 'aria-label': own('Add a picture'), ...still, onclick: () => file.click() }, icon(CHANGE), el('span', null, own('Add a picture')));
    const shoot = button(own('Take a photo'), { class: 'text shoot', ...still, onclick: () => camera.click() });
    const empty = el('div', { class: 'empty' }, pick, shoot);
    const tools = el('div', { class: 'on-it' }, button(own('Change'), { icon: CHANGE, round: true, ...still, onclick: () => file.click() }), button(own('Remove'), { icon: REMOVE, round: true, ...still, onclick: remove }));
    const room = el('div', { class: 'photo-room', tabindex: -1 }, image, missing, spinner, empty, tools);
    const node = el('div', { role: 'group' }, name, room, file, camera);
    const isOpen = () => !p.design && !p.locked && !going?.busy;
    const url = () => String(keep.get() || '');

    async function add(one) {
      if (!one || !isOpen()) return;
      const mine = { from: URL.createObjectURL(one), busy: true };
      going = mine;
      draw();
      speak(own('Adding the picture…'));
      try {
        const added = await uploads.add(one);
        keep.set(added.url);
        mine.busy = false;
        draw();
        // (What was picked shows until the real one is there, or there would be nothing for a moment.)
        await fetched(copyOf(added.url, sizeNow()));
      } catch (error) {
        snack(trouble(error, own("Couldn't add this picture.")));
      }
      URL.revokeObjectURL(mine.from);
      if (going === mine) going = null;
      draw();
    }
    function remove() {
      const was = keep.get();
      const set = (next) => {
        going = null;
        keep.set(next);
        draw();
      };
      set('');
      snack(own('Picture removed'), { undo: () => set(was) });
    }
    const filesOf = (from) => [...(from?.files || [])];
    room.addEventListener('dragover', (e) => {
      if (!isOpen() || !e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      room.classList.add('drop');
    });
    room.addEventListener('dragleave', (e) => !room.contains(e.relatedTarget) && room.classList.remove('drop'));
    room.addEventListener('drop', (e) => {
      room.classList.remove('drop');
      if (!isOpen() || !filesOf(e.dataTransfer).length) return;
      e.preventDefault();
      add(filesOf(e.dataTransfer)[0]);
    });
    node.addEventListener('paste', (e) => {
      const one = filesOf(e.clipboardData).find(({ type }) => type.startsWith('image/'));
      if (!one || !isOpen()) return;
      e.preventDefault();
      add(one);
    });

    /** How wide it is on this screen, in dots. (Before it is on the page: as wide as can be.) */
    const sizeNow = () => (room.clientWidth || 960) * (globalThis.devicePixelRatio || 1);
    function showPicture(from) {
      if (from === shown) return;
      shown = from;
      broken = false;
      if (!from) return image.removeAttribute('src');
      // (In a moment, when the part is on the page and has its size.)
      return Promise.resolve().then(() => from === shown && (image.src = copyOf(from, sizeNow())));
    }
    function draw() {
      const now = going?.from || url();
      const hadFocus = room.contains(document.activeElement);
      const isBusy = !!going?.busy;
      showPicture(now);
      image.hidden = !now || broken;
      missing.hidden = now ? !broken : !p.locked;
      spinner.hidden = !isBusy;
      empty.hidden = !!now || p.locked;
      tools.hidden = !now || isBusy || p.locked;
      room.classList.toggle('busy', isBusy);
      room.classList.toggle('dashed', !now);
      room.setAttribute('aria-busy', String(isBusy));
      // (What had the focus may be gone now.)
      if (hadFocus && (document.activeElement === room || document.activeElement.closest('[hidden]'))) ([...room.querySelectorAll('button')].find((one) => !one.closest('[hidden]')) || room).focus();
    }
    return {
      el: node,
      update() {
        const { height = 'medium', fit = 'cover' } = p.props;
        put(node, { className: `part field photo ${height} ${fit}` });
        const label = p.text('label');
        say(name, label);
        name.hidden = !label;
        node.setAttribute('aria-label', label || own('Photo'));
        image.alt = label;
        draw();
      },
      get value() {
        return url();
      },
      set value(value) {
        keep.set(String(value ?? ''));
      },
      focus: () => room.querySelector(url() ? '.on-it button' : 'button').focus(),
    };
  },
};
