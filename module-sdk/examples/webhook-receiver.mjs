#!/usr/bin/env node
// A small server that receives a module's webhook and checks that messages really come from Notes.
//   NOTES_WEBHOOK_SECRET=whsec_... node webhook-receiver.mjs [port]
// The secret is in Admin > Features > Webhook. Put this behind https (a reverse proxy or your host's), and use that
// address as "url" in module.json. No dependencies; the Standard Webhooks libraries do the same check.
import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import process from 'node:process';

const secret = process.env.NOTES_WEBHOOK_SECRET || '';
if (!secret.startsWith('whsec_')) {
  console.error('Set NOTES_WEBHOOK_SECRET to the signing secret (whsec_...)');
  process.exit(1);
}
const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
const TOLERANCE = 5 * 60; // seconds a message may be old, so a copied one can't be sent again later
const MAX_BODY = 8 * 1024 * 1024;

/** Whether the message was signed with our secret, just now. */
function genuine(headers, body) {
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  if (!id || !timestamp || !(Math.abs(Date.now() / 1000 - Number(timestamp)) < TOLERANCE)) return false;
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest();
  return String(headers['webhook-signature'] || '')
    .split(' ')
    .some((s) => {
      const given = Buffer.from(s.replace(/^v1,/, ''), 'base64');
      return s.startsWith('v1,') && given.length === expected.length && timingSafeEqual(given, expected);
    });
}

// A message whose answer got lost is sent again with the same id.
const seen = new Map(); // id -> when
function isRepeat(id) {
  const now = Date.now();
  for (const [k, at] of seen) if (now - at > 24 * 3600_000) seen.delete(k);
  if (seen.has(id)) return true;
  seen.set(id, now);
  return false;
}

createServer(async (req, res) => {
  const answer = (status) => res.writeHead(status).end();
  if (req.method !== 'POST') return answer(405);
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MAX_BODY) return answer(413);
    parts.push(part);
  }
  const body = Buffer.concat(parts); // the exact bytes: parsing and writing them again breaks the signature
  if (!genuine(req.headers, body)) return answer(401);
  answer(204); // say yes first, then take your time
  if (isRepeat(req.headers['webhook-id'])) return undefined;
  const { type, timestamp, data } = JSON.parse(body);
  console.log(timestamp, type, data.note?.id || '', data.note?.title || '');
  return undefined;
}).listen(Number(process.argv[2]) || 8787, () => console.log('Waiting for messages'));
