// Testy zatvorenia okna potiahnutím (src/potiahnutie.js). Spúšťa: npm run test:calc
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldClose } from '../src/potiahnutie.js';

test('krátke pomalé potiahnutie okno nezavrie, dlhé áno', () => {
  assert.equal(shouldClose(60, 0.1, 700), false);
  assert.equal(shouldClose(180, 0, 700), true);
  assert.equal(shouldClose(90, 0, 300), true); // nízke okno stačí potiahnuť menej
});

test('rýchle švihnutie zavrie aj kratším ťahom, ale nie náhodným dotykom', () => {
  assert.equal(shouldClose(50, 1, 700), true);
  assert.equal(shouldClose(10, 2, 700), false);
  assert.equal(shouldClose(100, -1, 700), false); // prst sa vracal nahor
});
