// Testy zmazania, ktoré sa dá vrátiť (src/pending.js). Spúšťa: npm run test:calc
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPending } from '../src/pending.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
function setup(commit) {
  const log = [];
  const p = createPending({ delay: 20, commit: commit || ((col, id) => { log.push(`${col}/${id}`); }), changed: (c) => log.push(`~${c}`), failed: () => log.push('chyba') });
  return { p, log };
}

test('vec hneď zmizne a zmaže sa až po chvíli, iba raz', async () => {
  const { p, log } = setup();
  p.remove('todos', 'a');
  p.remove('todos', 'a');
  assert.equal(p.isHidden('todos', 'a'), true);
  assert.equal(p.isHidden('notes', 'a'), false);
  assert.ok(!log.includes('todos/a'));
  await wait(50);
  assert.equal(log.filter((x) => x === 'todos/a').length, 1);
  assert.equal(p.isHidden('todos', 'a'), true);
});

test('Späť vráti vec a nič sa nezmaže', async () => {
  const { p, log } = setup();
  const undo = p.remove('todos', 'a');
  assert.equal(undo(), true);
  assert.equal(p.isHidden('todos', 'a'), false);
  await wait(50);
  assert.ok(!log.includes('todos/a'));
});

test('pri zatvorení appky sa zmaže hneď a Späť už neplatí', async () => {
  const { p, log } = setup();
  const undo = p.remove('todos', 'a');
  p.flush();
  await wait(0);
  assert.ok(log.includes('todos/a'));
  assert.equal(undo(), false);
});

test('keď sa zmazanie nepodarí, vec sa vráti na obrazovku', async () => {
  const { p, log } = setup(async () => { throw new Error('x'); });
  p.remove('todos', 'a');
  await wait(50);
  assert.equal(p.isHidden('todos', 'a'), false);
  assert.ok(log.includes('chyba'));
});
