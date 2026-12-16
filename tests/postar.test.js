// Testy logiky „poštára“ (worker/src/logika.js). Spúšťa: npm run test:calc
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan, fromFirestore, vapidJwk, uidFromToken, MAX_AGE_MS } from '../worker/src/logika.js';

const now = 1_800_000_000_000;
const subs = [
  { id: 's1', owner: 'viktor', endpoint: 'https://a', keys: { p256dh: 'p', auth: 'a' } },
  { id: 's2', owner: 'vika', endpoint: 'https://b', keys: { p256dh: 'p', auth: 'a' } },
  { id: 's3', owner: 'vika', endpoint: 'https://c', keys: { p256dh: 'p', auth: 'a' } },
];
const note = (o = {}) => ({ id: 'n1', owner: 'viktor', text: 'kúp mlieko', private: false, createdAt: now - 1000, ...o });

test('upozornenie dostane iba partner, na všetky jeho zariadenia', () => {
  const p = plan(note(), 'viktor', subs, 'Viktor', now);
  assert.deepEqual(p.targets.map((s) => s.id), ['s2', 's3']);
  assert.deepEqual(p.payload, { title: '📌 Viktor', body: 'kúp mlieko', url: '/#/odkazy', tag: 'odkaz-n1' });
});

test('nič sa nepošle: súkromný, cudzí, starý alebo neexistujúci odkaz', () => {
  assert.ok(plan(note({ private: true }), 'viktor', subs, 'V', now).error);
  assert.ok(plan(note(), 'vika', subs, 'V', now).error);
  assert.ok(plan(note({ createdAt: now - MAX_AGE_MS - 1 }), 'viktor', subs, 'V', now).error);
  assert.ok(plan(null, 'viktor', subs, 'V', now).error);
});

test('dlhý text sa skráti', () => {
  assert.ok(plan(note({ text: 'x'.repeat(500) }), 'viktor', subs, 'V', now).payload.body.length <= 140);
});

test('prevod dokumentu z Firestore', () => {
  const d = fromFirestore({ name: 'projects/p/databases/(default)/documents/notes/abc', fields: {
    text: { stringValue: 'ahoj' }, private: { booleanValue: false }, createdAt: { timestampValue: '2026-12-16T10:00:00Z' },
    keys: { mapValue: { fields: { auth: { stringValue: 'a' } } } },
  } });
  assert.deepEqual(d, { id: 'abc', text: 'ahoj', private: false, createdAt: Date.parse('2026-12-16T10:00:00Z'), keys: { auth: 'a' } });
});

test('VAPID kľúč ako JWK a uid z tokenu', () => {
  const pub = 'BPtbpPlh3NWwLZ1eWeRItplkFs8B1iS8-xMTkFtwJkZSH7Usi8o521673xqrCmVGzIYeT4v9AeeD6BokVMArr4o';
  const j = vapidJwk(pub, 'abc\n');
  assert.equal(j.d, 'abc');
  assert.equal(j.x.length, 43);
  assert.equal(j.y.length, 43);
  const tok = `x.${Buffer.from(JSON.stringify({ user_id: 'viktor' })).toString('base64url')}.y`;
  assert.equal(uidFromToken(tok), 'viktor');
  assert.equal(uidFromToken('nonsense'), null);
});
