import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asks, cardsIn } from './cards.js';
import { count, createStore, pack, reconcile, streak, unpack } from './decks.js';
import { dayOf, EASY, GOOD, outcomes } from './fsrs.js';
import { createSession, gather } from './session.js';

const NOON = new Date(2026, 0, 10, 12);
const at = () => Date.now() / 1000;
const note = (id, lines, stamp = '1') => ({ id, title: id, updated_at: stamp, content: `\`\`\`flashcards\n${lines.join('\n')}\n\`\`\`` });

/** The SDK's notes and storage, over plain objects. */
function server(list) {
  const kept = new Map();
  let clock = 0;
  const calls = { list: 0, get: 0, read: 0, set: 0 };
  const api = {
    list,
    kept,
    calls,
    fail: null,
    failKey: null,
    lost: null,
    sdk: {
      notes: {
        list: async ({ query, limit, offset }) => {
          calls.list++;
          const found = api.list.filter((n) => n.content.includes(query));
          return { notes: found.slice(offset, offset + limit).map((n) => ({ ...n, content: undefined })), total: found.length };
        },
        get: async (id) => (calls.get++, { ...api.list.find((n) => n.id === id) }),
      },
      storage: {
        get: async (key, fallback = null) => (calls.read++, kept.has(key) ? structuredClone(kept.get(key).value) : fallback),
        set: async (key, value) => {
          if (api.fail && (!api.failKey || api.failKey === key)) throw api.fail;
          calls.set++;
          kept.set(key, { value: structuredClone(value), updated_at: `s${++clock}` });
          if (api.lost) throw api.lost; // saved, but nobody hears of it
          return { updated_at: `s${clock}` };
        },
        list: async () => ({ items: [...kept].map(([key, { updated_at }]) => ({ key, updated_at })) }),
      },
    },
    value(key) {
      const { _, ...value } = kept.get(key)?.value || {};
      return _ && value;
    },
  };
  return api;
}
const device = (api, more) => createStore({ ...api.sdk, ...more });
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
/** Answer the next card of a deck. */
async function answer(store, grade = GOOD) {
  const s = createSession(gather(await store.open(store.list()), { now: at(), fresh: store.freshLeft }));
  s.next(at());
  const result = s.answer(grade, at());
  store.record(result);
  return result;
}

beforeEach(() => vi.useFakeTimers({ now: NOON }));
afterEach(() => vi.useRealTimers());

describe('the memory of a deck', () => {
  const learnt = (list) => ({ c: Object.fromEntries(list.map((a) => [a.id, pack(outcomes(null, at())[EASY - 1], a.sum)])) });
  const of = (...cards) => asks(cards.map(([front, back, both = false]) => ({ front, back, both })));

  it('survives storing', () => {
    const card = outcomes(null, at())[EASY - 1];
    const { days: _, ...rest } = card;
    const back = unpack(JSON.parse(JSON.stringify(pack(card, 'x'))));
    expect(back).toEqual({ ...rest, s: expect.closeTo(card.s, 3), d: expect.closeTo(card.d, 2) });
  });
  it('puts cards aside that left the note, and takes them back', () => {
    const list = of(['a', '1'], ['b', '2']);
    const value = reconcile(learnt(list), of(['a', '1']), 't2', at());
    expect([Object.keys(value.c).length, Object.keys(value.x).length, value.n, value.at]).toEqual([1, 1, 1, 't2']);
    const again = reconcile(value, list, 't3', at());
    expect([Object.keys(again.c).length, Object.keys(again.x).length]).toEqual([2, 0]);
    expect(Object.keys(reconcile(value, of(['a', '1']), 't4', at() + 100 * 86400).x)).toEqual([]);
  });
  it('follows a card whose question was corrected, also after its answer was', () => {
    const first = learnt(of(['le caht', 'the cat', true]));
    const second = reconcile(first, of(['le chat', 'the cat', true]), 't2', at());
    expect(count(second, at())).toMatchObject({ total: 2, learnt: 2, fresh: 0 });
    const third = reconcile(second, of(['le chat', 'a cat', true]), 't3', at());
    expect(count(third, at())).toMatchObject({ learnt: 2, fresh: 0 });
  });
  it('keeps what was learnt long ago when a card leaves the note or its question is corrected', () => {
    const old = learnt(of(['le caht', 'the cat'], ['b', '2']));
    const later = at() + 200 * 86400;
    expect(count(reconcile(old, of(['le chat', 'the cat'], ['b', '2']), 't2', later), later)).toMatchObject({ learnt: 2, fresh: 0 });
    const gone = reconcile(old, of(['b', '2']), 't2', later);
    const back = reconcile(gone, of(['b', '2'], ['le caht', 'the cat']), 't3', later + 60);
    expect(count(back, later)).toMatchObject({ learnt: 2, fresh: 0 });
    expect(Object.values(back.c).every((e) => e.length === 9)).toBe(true);
  });
  it('knows cards with one question by their answers, wherever they are', () => {
    const cards = [['bank', 'money'], ['bank', 'river'], ['x', 'y']];
    const list = of(...cards);
    const value = learnt(list);
    list.forEach((a, i) => (value.c[a.id][4] = i + 1)); // tell them apart by their stability
    const strength = (v, asked) => asked.map((a) => [a.answer, v.c[a.id]?.[4]]);
    const swapped = of(cards[1], cards[0], cards[2]);
    expect(strength(reconcile(value, swapped, 't2', at()), swapped)).toEqual([['river', 2], ['money', 1], ['y', 3]]);
    const one = of(cards[1]);
    const left = reconcile(value, one, 't2', at());
    expect(strength(left, one)).toEqual([['river', 2]]);
    expect(Object.keys(left.x).sort()).toEqual([list[0].id, list[2].id].sort());
    const again = reconcile(left, list, 't3', at());
    expect(strength(again, list)).toEqual([['money', 1], ['river', 2], ['y', 3]]);
    const edited = of(cards[0], ['bank', 'river side'], cards[2]);
    expect(strength(reconcile(value, edited, 't2', at()), edited)).toEqual([['money', 1], ['river side', 2], ['y', 3]]);
    const both = of(['le chat', 'the cat', true], ['le matou', 'the cat', true]);
    expect(count(reconcile(learnt(both), of(['le chat', 'the cat', true], ['le gros matou', 'the cat', true]), 't2', at()), at())).toMatchObject({ learnt: 4, fresh: 0 });
    const first = of(['bank', 'sofa'], cards[0]);
    expect(strength(reconcile(learnt(of(cards[0])), first, 't2', at()), first)[0]).toEqual(['sofa', undefined]);
  });
  it('gives a new card nothing when it isn’t clear whose it was', () => {
    const value = reconcile(learnt(of(['x', 'true'], ['y', 'true'])), of(['z', 'true']), 't2', at());
    expect(count(value, at())).toMatchObject({ learnt: 0, fresh: 1 });
  });
  it('counts', () => {
    const list = of(['a', '1'], ['b', '2'], ['c', '3']);
    const value = reconcile(learnt(list.slice(0, 2)), list, 't', at());
    value.c[list[0].id][2] = at() - 5;
    expect(count(value, at())).toEqual({ total: 3, learnt: 2, learning: 0, due: 1, fresh: 1, aside: 0, hard: 0, next: value.c[list[1].id][2] });
  });
  it('knows how many days in a row were studied', () => {
    const days = (...ago) => Object.fromEntries(ago.map((n) => [dayOf(at() - n * 86400), [3, 0]]));
    expect([days(), days(0), days(0, 1, 2, 4), days(1, 2), days(2)].map((d) => streak(d, at()))).toEqual([0, 1, 3, 2, 0]);
  });
});

describe('the store', () => {
  it('finds the decks, and reads only what changed the next time', async () => {
    const api = server([note('n1', ['a :: 1', 'b ::: 2']), note('n2', ['c :: 3'])]);
    const store = device(api);
    await store.load();
    expect(store.list().map((d) => [d.title, d.state, store.counts(d).total])).toEqual([['n1', 'ready', 3], ['n2', 'ready', 1]]);
    await settle();
    // Another visit: one read for each deck's memory, none for the notes.
    Object.assign(api.calls, { get: 0, read: 0 });
    const next = device(api);
    await next.load();
    expect(next.list().map((d) => next.counts(d).total)).toEqual([3, 1]);
    expect(api.calls).toMatchObject({ get: 0, read: 2 });
    api.list = [note('n2', ['c :: 3', 'd :: 4'], '2')];
    await next.load();
    expect(api.calls).toMatchObject({ get: 1, read: 2 });
    expect(next.list().map((d) => [d.id, next.counts(d).total])).toEqual([['n2', 2]]);
  });
  it('reads more than one page of notes', async () => {
    const api = server(Array.from({ length: 120 }, (_, i) => note(`n${i}`, [`w${i} :: x`])));
    const store = device(api);
    await store.load();
    expect(store.list()).toHaveLength(120);
    expect(api.calls.list).toBe(4); // three pages, and one look for ~~~
  });
  it('keeps answers, and counts new cards and days', async () => {
    const api = server([note('n1', ['a :: 1', 'b :: 2'])]);
    const store = device(api);
    await store.load();
    const { item, after } = await answer(store);
    await settle(5000);
    expect(api.value('deck:n1').c[item.ask.id]).toEqual(pack(after, item.ask.sum));
    expect(api.value('days')).toEqual({ [dayOf(at())]: [1, 1, 0, 0, 0] });
    expect(store.freshLeft).toBe(19);
    expect(store.unsaved).toBe(false);
  });
  it('takes an answer back', async () => {
    const api = server([note('n1', ['a :: 1'])]);
    const store = device(api);
    await store.load();
    store.takeBack(await answer(store));
    await settle(5000);
    expect([api.value('deck:n1').c, api.value('days'), store.freshLeft]).toEqual([{}, {}, 20]);
  });
  it('adds up what two devices studied', async () => {
    const api = server([note('n1', ['a :: 1', 'b :: 2', 'c :: 3'])]);
    const phone = device(api);
    const laptop = device(api);
    await phone.load();
    await settle();
    await laptop.load();
    await answer(phone);
    await settle(5000);
    await settle(60_000);
    // The laptop hasn't heard of the first answer: it picks the same card, then another.
    laptop.record({ ...(await answer(laptop)), item: { deck: 'n1', ask: asks(cardsIn(api.list[0].content))[2] } });
    await settle(5000);
    expect(Object.keys(api.value('deck:n1').c)).toHaveLength(2);
    expect(api.value('days')[dayOf(at())][0]).toBe(3);
  });
  it('loses nothing when two devices study by turns', async () => {
    const lines = Array.from({ length: 13 }, (_, i) => `w${i} :: x`);
    const api = server([note('n1', lines)]);
    const list = asks(cardsIn(api.list[0].content));
    const devices = [device(api), device(api)];
    for (const d of devices) await d.load();
    await settle(20_000);
    for (const [i, ask] of list.entries()) {
      const after = outcomes(null, at())[GOOD - 1];
      devices[i % 2].record({ item: { deck: 'n1', ask }, before: null, after });
      await settle(5_000);
    }
    expect(Object.keys(api.value('deck:n1').c)).toHaveLength(13);
    expect(api.value('days')).toEqual({ [dayOf(at())]: [13, 13, 0, 0, 0] });
  });
  it('doesn’t count an answer twice when only the reply got lost', async () => {
    for (const away of [1_000, 40_000]) {
      const api = server([note('n1', ['a :: 1', 'b :: 2'])]);
      const store = device(api);
      await store.load();
      await settle();
      api.lost = Object.assign(new Error('timeout'), { code: 'timeout' });
      await answer(store);
      await settle(away > 2_000 ? 10 : away);
      [api.fail, api.lost] = [api.lost, null];
      await settle(away);
      api.fail = null;
      await answer(store);
      await settle(60_000);
      expect([store.unsaved, api.value('days')]).toEqual([false, { [dayOf(at())]: [2, 2, 0, 0, 0] }]);
    }
  });
  it('goes on saying what isn’t saved while other things are', async () => {
    const api = server([note('n1', ['a :: 1', 'b :: 2'])]);
    const states = [];
    const store = device(api, { onState: (e) => states.push(e?.code || 'ok') });
    await store.load();
    await settle();
    api.fail = Object.assign(new Error('full'), { code: 'storage_full' });
    api.failKey = 'deck:n1';
    await answer(store);
    await settle(10_000);
    expect(api.value('days')).toBeTruthy();
    expect([states.at(-1), store.problem?.code, store.unsaved]).toEqual(['storage_full', 'storage_full', true]);
    api.fail = null;
    await answer(store);
    await settle(1000);
    expect([states.at(-1), store.problem, Object.keys(api.value('deck:n1').c).length]).toEqual(['ok', null, 2]);
  });
  it('keeps the newer of two answers to one card, and still counts both', async () => {
    const api = server([note('n1', ['a :: 1'])]);
    const [phone, laptop] = [device(api), device(api)];
    await phone.load();
    await settle();
    await laptop.load();
    api.fail = Object.assign(new Error('offline'), { code: 'network' });
    await answer(phone);
    await settle(10_000);
    api.fail = null;
    // (the phone tries again later)
    const newer = await answer(laptop, EASY);
    await laptop.flush();
    await settle(60_000);
    const [kept] = Object.values(api.value('deck:n1').c);
    expect(unpack(kept).last).toBe(newer.after.last);
    expect(api.value('days')).toEqual({ [dayOf(at())]: [2, 2, 0, 0, 0] });
  });
  it('sorts itself out when a card is answered after its question was corrected elsewhere', async () => {
    const api = server([note('n1', ['le caht :: cat', 'b :: 2'])]);
    const phone = device(api);
    await phone.load();
    for (let i = 0; i < 2; i++) await answer(phone, EASY);
    await settle(10_000);
    const old = asks(cardsIn(api.list[0].content))[0];
    api.list = [note('n1', ['le chat :: cat', 'b :: 2'], '2')];
    const laptop = device(api);
    await laptop.load();
    await settle(10_000);
    const before = unpack(api.value('deck:n1').c[asks(cardsIn(api.list[0].content))[0].id]);
    phone.record({ item: { deck: 'n1', ask: old }, before, after: outcomes(before, at())[GOOD - 1] });
    await settle(10_000);
    await laptop.load();
    await settle(10_000);
    expect(laptop.counts(laptop.get('n1'))).toMatchObject({ total: 2, learnt: 2, fresh: 0 });
    expect(Object.keys(api.value('deck:n1').c)).toHaveLength(2);
  });
  it('starts again when its data was deleted while it was open', async () => {
    const api = server([note('n1', ['a :: 1', 'b :: 2'])]);
    const store = device(api);
    await store.load();
    await answer(store, EASY);
    await settle(10_000);
    api.kept.clear();
    await store.load();
    expect(store.counts(store.get('n1'))).toMatchObject({ total: 2, learnt: 0, fresh: 2 });
  });
  it('reads the newer of two versions that come at once', async () => {
    const api = server([]);
    const store = device(api);
    await store.loadNote(note('n1', ['a :: 1']));
    await settle(60_000);
    const { list } = api.sdk.storage;
    api.sdk.storage.list = async () => (await new Promise((go) => setTimeout(go, 600)), list());
    const both = [store.loadNote(note('n1', ['a :: 1', 'b :: 2'], '2')), settle(300).then(() => store.loadNote(note('n1', ['a :: 1', 'b :: 2', 'c :: 3'], '3')))];
    await settle(5_000);
    await Promise.all(both);
    expect(store.counts(store.get('n1')).total).toBe(3);
    await settle(1000);
    expect(api.value('deck:n1')).toMatchObject({ at: '3', n: 3 });
  });
  it('saves the rest as soon as saving works again', async () => {
    const api = server([note('n1', ['a :: 1', 'b :: 2'])]);
    const store = device(api);
    await store.load();
    await settle();
    api.fail = Object.assign(new Error('offline'), { code: 'network' });
    await answer(store);
    await settle(23_000); // the next try is 30 seconds away
    api.fail = null;
    store.setNewPerDay(5);
    await settle(10);
    expect([store.unsaved, store.problem]).toEqual([false, null]);
  });
  it('looks for what was studied elsewhere before it goes on', async () => {
    const api = server([note('n1', ['a :: 1', 'b :: 2'])]);
    const panel = device(api);
    const deck = await panel.loadNote(api.list[0]);
    await settle();
    const phone = device(api);
    await phone.load();
    await answer(phone, EASY);
    await settle(60_000);
    expect(panel.counts(deck).learnt).toBe(0);
    await panel.refresh();
    expect(panel.counts(deck)).toMatchObject({ learnt: 1, fresh: 1 });
    expect(panel.freshLeft).toBe(19);
  });
  it('tries again when saving fails, and says so', async () => {
    const api = server([note('n1', ['a :: 1'])]);
    const states = [];
    const store = device(api, { onState: (e) => states.push(e?.code || 'ok') });
    await store.load();
    await settle();
    states.length = 0;
    api.fail = Object.assign(new Error('offline'), { code: 'network' });
    await answer(store);
    await settle(1000);
    expect(states.at(-1)).toBe('network');
    expect(store.unsaved).toBe(true);
    api.fail = null;
    await settle(40_000);
    expect([states.at(-1), store.unsaved]).toEqual(['ok', false]);
    expect(Object.keys(api.value('deck:n1').c)).toHaveLength(1);
  });
  it('saves everything at once when asked to', async () => {
    const api = server([note('n1', ['a :: 1'])]);
    const store = device(api);
    await store.load();
    await answer(store);
    await store.flush();
    expect(api.value('days')).toBeTruthy();
    expect(store.unsaved).toBe(false);
  });
  it('goes on when one note can’t be read', async () => {
    const api = server([note('n1', ['a :: 1']), note('n2', ['b :: 2'])]);
    const { get } = api.sdk.notes;
    api.sdk.notes.get = async (id) => (id === 'n1' ? Promise.reject(new Error('no')) : get(id));
    const store = device(api);
    await store.load();
    expect((await store.load())?.message).toBe('no');
    expect(store.list().map((d) => d.state)).toEqual(['failed', 'ready']);
    expect((await store.open(store.list())).map((d) => d.id)).toEqual(['n2']);
    await expect(store.open([store.get('n1')])).rejects.toThrow('no');
    api.sdk.notes.get = get;
    expect(await store.load()).toBe(null);
    expect(store.list().map((d) => d.state)).toEqual(['ready', 'ready']);
  });
  it('stops asking when told that it was a lot at once, and goes on from there', async () => {
    const api = server(Array.from({ length: 40 }, (_, i) => note(`n${i}`, [`w${i} :: x`])));
    const { get } = api.sdk.notes;
    let left = 15;
    api.sdk.notes.get = async (id) => {
      if (left-- <= 0) throw Object.assign(new Error('slow down'), { code: 'rate_limited' });
      return get(id);
    };
    const store = device(api);
    expect((await store.load()).code).toBe('rate_limited');
    expect(store.list().filter((d) => d.state === 'ready')).toHaveLength(15);
    expect(left).toBeGreaterThan(-10);
    left = 100;
    expect(await store.load()).toBe(null);
    expect(store.list().every((d) => d.state === 'ready')).toBe(true);
    expect(left).toBe(75);
  });
  it('finds ~~~ blocks too', async () => {
    const api = server([{ id: 'n1', title: '', updated_at: '1', content: '~~~flashcards\na :: b\n~~~' }]);
    const store = device(api);
    await store.load();
    expect(store.counts(store.get('n1')).total).toBe(1);
  });
  it('reads one note for the side panel, again when it changed', async () => {
    const api = server([note('n1', ['a :: 1'])]);
    const store = device(api);
    const deck = await store.loadNote(api.list[0]);
    expect(store.counts(deck).total).toBe(1);
    await store.loadNote(note('n1', ['a :: 1', 'b :: 2'], '2'));
    expect(store.counts(deck).total).toBe(2);
    expect(api.calls).toMatchObject({ list: 0, get: 0 });
  });
  it('remembers how many new cards a day', async () => {
    const api = server([]);
    const store = device(api);
    await store.load();
    expect(store.newPerDay).toBe(20);
    store.setNewPerDay(0);
    await settle();
    expect([api.value('prefs'), store.freshLeft]).toEqual([{ newPerDay: 0 }, 0]);
  });
});

describe('studying a deck another way', () => {
  const start = async (lines, id = 'n1') => {
    const api = server([note(id, lines)]);
    api.sdk.notes.change = async (n, edit) => {
      const now = api.list.find((x) => x.id === n.id);
      const fields = edit(now);
      if (!fields) return now;
      const changed = { ...now, ...fields, updated_at: String(Number(now.updated_at) + 1) };
      api.list = api.list.map((x) => (x.id === n.id ? changed : x));
      return changed;
    };
    const store = device(api);
    await store.load();
    return { api, store, deck: store.get(id) };
  };
  const names = (deck) => deck.asks.map((a) => a.question);

  it('keeps its settings, and only those that differ', async () => {
    const { api, store, deck } = await start(['a :: 1']);
    store.setOptions(deck, { ask: 'type', aloud: 'both' });
    store.setOptions(deck, { ask: 'show' });
    await settle(10);
    expect(api.value('deck:n1').o).toEqual({ aloud: 'both' });
    expect(store.options(deck)).toMatchObject({ way: 'written', ask: 'show', aloud: 'both' });
  });
  it('turns the cards round and back without losing what was learnt', async () => {
    const { api, store, deck } = await start(['a :: 1', 'b :: 2']);
    await answer(store, EASY);
    store.setOptions(deck, { way: 'back' });
    expect([names(deck), store.counts(deck)]).toMatchObject([['1', '2'], { total: 2, learnt: 0, fresh: 2 }]);
    store.setOptions(deck, { way: 'both' });
    expect(store.counts(deck)).toMatchObject({ total: 4, learnt: 1, fresh: 3 });
    store.setOptions(deck, { way: 'back' });
    await settle(200 * 86400_000);
    store.setOptions(deck, { way: 'written' });
    expect(store.counts(deck)).toMatchObject({ total: 2, learnt: 1, fresh: 1 });
    await settle(1000);
    // Another device follows, whether it had read the cards or not.
    const other = device(api);
    await other.load();
    await other.open(other.list());
    store.setOptions(deck, { way: 'back' });
    await settle(60_000);
    expect((await other.refresh(), await other.open(other.list()))[0].asks.map((a) => a.question)).toEqual(['1', '2']);
    expect(other.counts(other.get('n1'))).toMatchObject({ total: 2, learnt: 0 });
  });
  it('has a limit of its own for new cards, within the day’s', async () => {
    const { store, deck } = await start(['a :: 1', 'b :: 2', 'c :: 3']);
    store.setOptions(deck, { fresh: 2 });
    expect([store.freshFor(deck), store.ready([deck])]).toMatchObject([2, { due: 0, fresh: 2 }]);
    const first = await answer(store);
    expect([store.freshFor(deck), store.freshLeft]).toEqual([1, 19]);
    store.takeBack(first);
    expect(store.freshFor(deck)).toBe(2);
    await answer(store);
    await settle(86400_000);
    expect(store.freshFor(deck)).toBe(2);
    store.setNewPerDay(1);
    expect(store.freshFor(deck)).toBe(1);
  });
  it('sets cards aside, knows some already, starts over, and undoes each', async () => {
    const { api, store, deck } = await start(['a :: 1', 'b :: 2', 'c :: 3']);
    await answer(store, EASY);
    const [a, b, c] = deck.asks;
    const learnt = store.know(deck, a.id).card;
    const undo = store.mark(deck, [a, b], 'aside');
    expect(store.counts(deck)).toMatchObject({ total: 1, learnt: 0, fresh: 1, aside: 2, due: 0 });
    expect([a, b, c].map((x) => store.know(deck, x.id).state)).toEqual(['aside', 'aside', 'new']);
    expect((await store.open([deck]))[0].asks).toEqual([c]);
    await settle(1000);
    expect(Object.keys(api.value('deck:n1').c)).toHaveLength(2);
    // (Also when its question is corrected in the meantime.)
    api.list = [note('n1', ['a :: 1', 'B :: 2', 'c :: 3'], '2')];
    await store.load();
    expect(store.counts(deck)).toMatchObject({ total: 1, aside: 2, fresh: 1 });
    store.mark(deck, deck.asks.slice(0, 2), 'back');
    expect(deck.asks.map((x) => store.know(deck, x.id).state)).toEqual(['learnt', 'new', 'new']);
    expect(store.know(deck, a.id).card).toMatchObject({ s: learnt.s, due: learnt.due, step: 0 });
    store.mark(deck, deck.asks, 'aside');
    undo();
    expect(store.counts(deck).learnt).toBe(1);
    store.mark(deck, deck.asks, 'known');
    expect(store.counts(deck)).toMatchObject({ total: 3, learnt: 3, fresh: 0, due: 0 });
    expect(store.states()).toEqual({ fresh: 0, learning: 0, learnt: 0, long: 3, aside: 0 });
    expect(store.freshLeft).toBe(19); // not studied, so not counted
    store.mark(deck, deck.asks, 'over');
    expect(store.counts(deck)).toMatchObject({ learnt: 0, fresh: 3 });
  });
  it('spreads cards that are known already over the months', async () => {
    const { store, deck } = await start(Array.from({ length: 300 }, (_, i) => `w${i} :: x`));
    store.mark(deck, deck.asks, 'known');
    const days = store.forecast(100);
    expect(days.slice(0, 30).every((n) => !n)).toBe(true);
    expect([days.reduce((x, y) => x + y), Math.max(...days) < 20]).toEqual([300, true]);
  });
  it('writes a card another way with what was learnt, both sides at once too', async () => {
    const { api, store, deck } = await start(['a ::: 1', 'b :: 2']);
    for (let i = 0; i < 3; i++) await answer(store, EASY);
    const { map } = await store.edit(deck, deck.cards[0], { front: 'x', back: 'y', both: true });
    expect(api.list[0].content).toContain('\nx ::: y\nb :: 2\n');
    expect([...map.values()].map((a) => a.question)).toEqual(['x', 'y']);
    expect(store.counts(deck)).toMatchObject({ total: 3, learnt: 3, fresh: 0 });
    const { map: gone } = await store.edit(deck, { front: 'x', back: 'y', both: true }, null);
    expect([[...gone.values()], names(deck), store.counts(deck).learnt]).toEqual([[null, null], ['b'], 1]);
    await settle(1000);
    expect(Object.keys(api.value('deck:n1').c)).toHaveLength(1);
  });
  it('counts what was remembered, and for how long people studied', async () => {
    const { api, store, deck } = await start(['a :: 1']);
    const first = await answer(store, EASY);
    store.takeBack(first);
    store.record({ ...first, seconds: 12.4 });
    await settle(9 * 86400_000);
    const s = createSession(gather(await store.open([deck]), { now: at() }));
    s.next(at());
    store.record(s.answer(GOOD, at(), 500));
    await settle(1000);
    expect(Object.values(api.value('days'))).toEqual([[1, 1, 0, 0, 12], [1, 0, 1, 1, 60]]);
  });
});

describe('changing cards', () => {
  beforeEach(() => vi.useFakeTimers({ now: NOON }));
  afterEach(() => vi.useRealTimers());
  /** A deck whose first `n` cards are learnt, and a server on which someone else can write. */
  async function start(lines, n = 0) {
    const api = server([note('n1', lines)]);
    let stamp = 1;
    api.write = (content) => Object.assign(api.list[0], { content, updated_at: `${++stamp}` });
    api.sdk.notes.change = async (seen, fn) => {
      const [now] = api.list;
      const patch = fn(seen.updated_at === now.updated_at ? seen : { ...now });
      return patch ? { ...api.write(patch.content) } : { ...now };
    };
    const store = device(api);
    await store.load();
    const [deck] = await store.list();
    await store.open([deck]);
    for (let i = 0; i < n; i++) await answer(store, EASY);
    return { api, store, deck };
  }
  const states = (store, deck) => Object.fromEntries(deck.asks.map((a) => [a.question, store.know(deck, a.id).state]));

  it('doesn’t give a deleted card’s memory to another one', async () => {
    const { store, deck } = await start(['whale? :: Yes', 'bat? :: Yes'], 1);
    await store.edit(deck, deck.cards[0], null);
    expect(states(store, deck)).toEqual({ 'bat?': 'new' });
    const two = await start(['whale? :: Yes', 'bat? :: Yes'], 1);
    await two.store.edit(two.deck, two.deck.cards[0], { front: 'a whale is', back: 'a mammal' });
    expect(states(two.store, two.deck)).toEqual({ 'a whale is': 'learnt', 'bat?': 'new' });
    const bank = await start(['bank :: money', 'bank :: river'], 1);
    await bank.store.edit(bank.deck, bank.deck.cards[0], null);
    expect(states(bank.store, bank.deck)).toEqual({ bank: 'new' });
  });
  it('keeps what was learnt of each gap', async () => {
    const { store, deck } = await start(['{{Paris}} is in {{France}}'], 1);
    const [paris, france] = deck.asks;
    const { map } = await store.edit(deck, deck.cards[0], { front: 'Paris is in {{France}}', back: '', gaps: true });
    expect([map.get(paris.id), map.get(france.id)?.question]).toEqual([null, 'Paris is in {{}}']);
    expect(states(store, deck)).toEqual({ 'Paris is in {{}}': 'new' });
    const more = await store.edit(deck, deck.cards[0], { front: '{{Paris}} is in {{France}}', back: '', gaps: true });
    expect(more.map.get(france.id).want).toBe('France');
  });
  it('keeps both ways of a card that gets a second line', async () => {
    const { store, deck } = await start(['der Hund ::: the dog'], 2);
    await store.edit(deck, deck.cards[0], { front: 'der Hund', back: 'the dog\nplural: die Hunde', both: true });
    expect(states(store, deck)).toEqual({ 'der Hund': 'learnt', 'the dog\nplural: die Hunde': 'learnt' });
  });
  it('keeps both ways also when the note itself was changed', async () => {
    const { api, store, deck } = await start(['der Hund ::: the dog'], 2);
    api.write('```flashcards\nQ: der Hund\nA: the dog\nplural: die Hunde\n\nQ: the dog\nplural: die Hunde\nA: der Hund\n```');
    await store.load();
    await store.open([deck]);
    expect(states(store, deck)).toEqual({ 'der Hund': 'learnt', 'the dog\nplural: die Hunde': 'learnt' });
  });
  it('shows a text that another device has read before', async () => {
    const { api, store, deck } = await start(['a :: 1'], 1);
    await settle(60_000);
    const other = device(api);
    await other.load();
    api.write('```flashcards\na :: 1\nb :: 2\n```');
    await other.load();
    await settle(60_000);
    await store.load();
    expect(deck.cards.map((c) => c.front)).toEqual(['a', 'b']);
  });
  it('writes a card that was changed elsewhere meanwhile as a new one, and says so', async () => {
    const { api, store, deck } = await start(['a :: 1', 'b :: 2']);
    const [a] = deck.cards;
    api.write(`${api.list[0].content.replace('a :: 1', 'a :: 1.')}\nMore.`);
    const { there, before } = await store.edit(deck, a, { front: 'a', back: 'the first', both: false });
    expect([there, before.endsWith('More.')]).toEqual([false, true]);
    expect(deck.cards.map((c) => c.back)).toEqual(['1.', '2', 'the first']);
    expect((await store.edit(deck, a, null)).there).toBe(false);
  });
  it('keeps what was learnt when readings are written above the words', async () => {
    const { api, store, deck } = await start(['学校 :: がっこう · school', '犬 :: いぬ · dog'], 1);
    api.write('```flashcards\n学校[がっこう] :: school\n犬[いぬ] :: dog\n```');
    await store.load();
    await store.open([deck]);
    expect(states(store, deck)).toEqual({ '学校[がっこう]': 'learnt', '犬[いぬ]': 'new' });
  });
});
