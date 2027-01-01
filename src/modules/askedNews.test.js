import { describe, expect, it, vi } from 'vitest';
import { newsOf, tellNews } from './askedNews';
import { Asks } from './packageAsks';

vi.mock('../motion', () => ({ navTransition: (_kind, go) => go() }));

const ask = (more) => ({ ask: 'a1', id: 'water', name: 'Water', version: '1.0.0', state: 'installed', answer: '', seen: false, ...more });
const person = (more, slots = [{ type: 'page', title: 'Water' }]) => ({ modules: [{ id: 'water', enabled: true, custom: { name: 'Water', slots }, ...more }] });

describe('what is said about an answer', () => {
  it('leads to what it is about', () => {
    expect(newsOf([ask()], person())).toEqual(['Water is installed', 'Open', '/m/water']);
    expect(newsOf([ask()], person({ enabled: false }))).toEqual(['Water is installed', 'Turn on', '/settings?page=features']);
    expect(newsOf([ask({ state: 'declined' })], person())).toEqual(['Water was declined', 'Why?', '/settings?page=features']);
    expect(newsOf([ask(), ask({ ask: 'a2' })], person())).toEqual(['Your requests were answered', 'Look', '/settings?page=features']);
  });
  it('has no button when there is nowhere to go', () => {
    expect(newsOf([ask()], person({}, [{ type: 'codeblock', language: 'water' }]))).toHaveLength(1);
    expect(newsOf([ask()], { modules: [] })).toHaveLength(1); // (it was removed again)
    expect(newsOf([ask()], person({ enabled: false, locked: true }))).toEqual(['Water is installed']); // (it is still off for everyone)
  });
});

it('is said once, when the app is looked at', () => {
  const heard = [];
  vi.stubGlobal('document', { visibilityState: 'hidden', addEventListener: (_type, fn) => heard.push(fn), removeEventListener: () => heard.pop() });
  const seen = vi.spyOn(Asks, 'seen').mockResolvedValue([]);
  const toast = vi.fn();
  const now = () => ({ user: { ...person(), asked: [ask(), ask({ ask: 'a2', state: 'waiting' })] }, updateUser: () => {}, toast, navigate: () => {} });
  tellNews(now);
  expect(toast).not.toHaveBeenCalled();
  document.visibilityState = 'visible';
  heard[0]();
  expect([toast.mock.calls.length, seen.mock.calls, heard.length]).toEqual([1, [[['a1']]], 0]); // (only that one: another may have been answered since)
  tellNews(now); // (the server's answer isn't here yet)
  expect(toast).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
