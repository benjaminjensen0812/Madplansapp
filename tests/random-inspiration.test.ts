import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excludePrevious, INSPIRATION_BATCHES, randomBatch, randomUnseenBatch } from '../src/randomInspiration.ts';

test('første udvalg kan starte forskellige steder', () => {
 assert.equal(randomBatch(null, () => 0), 0);
 assert.equal(randomBatch(null, () => .5), INSPIRATION_BATCHES / 2);
 assert.equal(randomBatch(null, () => .999999), INSPIRATION_BATCHES - 1);
});
test('nyt udvalg adskiller sig altid fra det forrige', () => {
 for (let previous = 0; previous < INSPIRATION_BATCHES; previous++) {
  for (const value of [0, .25, .5, .999999]) {
   const next = randomBatch(previous, () => value);
   assert.ok(next >= 0 && next < INSPIRATION_BATCHES);
   assert.notEqual(next, previous);
  }
 }
});
test('retter fra forrige udvalg fjernes selv hvis kilden overlapper', () => {
 assert.deepEqual(excludePrevious([{id:'a'},{id:'b'}], [{id:'a'}]), [{id:'b'}]);
});
test('flere valg vælger aldrig et allerede vist batch', () => {
 const seen = Array.from({ length: INSPIRATION_BATCHES - 1 }, (_, index) => index);
 assert.equal(randomUnseenBatch(seen, () => 0), INSPIRATION_BATCHES - 1);
 assert.equal(randomUnseenBatch([...seen, INSPIRATION_BATCHES - 1]), null);
});
