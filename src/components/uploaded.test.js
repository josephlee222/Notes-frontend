import { beforeEach, expect, it, vi } from 'vitest';
import { uploaded } from './uploaded';

const device = vi.hoisted(() => ({ note: null, sync: null }));
vi.mock('../sync', () => ({ sync: () => device.sync() }));
vi.mock('../db', () => ({ getNote: async () => device.note }));

beforeEach(() => {
  device.note = { id: 'a', title: 'Trip' };
  device.sync = vi.fn(async () => {});
});

it('waits for a note that was just made to reach the server', async () => {
  device.sync = vi.fn(async () => {
    device.note = { ...device.note, permission: 'owner' };
  });
  await uploaded({ id: 'a' });
  expect(device.sync).toHaveBeenCalledOnce();
});

it('says so when it could not get there', async () => {
  await expect(uploaded({ id: 'a' })).rejects.toMatchObject({ status: 0, code: 'not_uploaded', message: expect.stringContaining("hasn't been uploaded yet") });
});

it('does not wait for a note the server has', async () => {
  await uploaded({ id: 'a', permission: 'owner' });
  expect(device.sync).not.toHaveBeenCalled();
});
