import { expect, it, vi } from 'vitest';

const browser = new EventTarget();
vi.stubGlobal('addEventListener', browser.addEventListener.bind(browser));
const { install, installOffer, onInstallOffer } = await import('./install');

const offered = () => {
  const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(), userChoice: Promise.resolve({ outcome: 'dismissed' }) });
  browser.dispatchEvent(e);
  return e;
};

it('keeps the offer until somebody asks for it', () => {
  const e = offered(); // (before anything shows it)
  expect(e.defaultPrevented).toBe(true);
  expect(installOffer()).toBe(e);
});

it('drops an offer once it was answered', async () => {
  const heard = vi.fn();
  const off = onInstallOffer(heard);
  const e = offered();
  await install();
  expect(e.prompt).toHaveBeenCalledOnce();
  expect(installOffer()).toBe(null);
  expect(heard).toHaveBeenCalledTimes(2);
  off();
});

it('keeps the new offer the browser makes after a no', async () => {
  offered();
  const asking = install();
  const next = offered();
  await asking;
  expect(installOffer()).toBe(next);
});

it('has nothing to offer once the app is installed', () => {
  offered();
  browser.dispatchEvent(new Event('appinstalled'));
  expect(installOffer()).toBe(null);
});
