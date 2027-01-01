import { expect, it, vi } from 'vitest';
import { lookOf } from '../../../../src/look.js';
import { themeTokens } from '../../../../src/modules/custom/bridge.js';
import { tokensOf } from './look.js';

vi.mock('../../../../src/session', () => ({ onSignOut: () => {} }));
vi.mock('notes-sdk', () => ({ onTheme: () => () => {}, theme: () => ({ mode: 'light' }) }));

it.each(['light', 'dark'])('the other look has the tokens that the app would send (%s)', (mode) => {
  const look = lookOf({ mode });
  const app = themeTokens(look, false);
  expect(tokensOf(look, app.motion)).toEqual(app);
});
