// What the plate at the top of the screen tells a player to do next in a story.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, reading } from '../src/storyplay.js';

const view = o => ({ phase: 'play', officerName: 'Officer Bakar', needed: 2, tracks: [{ found: [], of: 2, solved: null, ready: false }], people: [['r1', 'Azman', 0], ['r2', 'Daniel', 0]], finale: null, result: null, ...o }), track = (n, o) => [{ found: Array(n).fill({}), of: 2, solved: null, ready: n === 2, ...o }];
test('first the officer, then clues, then back to the officer, and then the house', () => {
  assert.match(nextStep(view()), /Talk to Officer Bakar at the main park/); assert.equal(nextStep(view({ tracks: track(1), people: [['r1', 'Azman', 'Ali']] })), 'Clues 1 of 2, talked to 1'); assert.match(nextStep(view({ tracks: track(2) })), /Bring the evidence/);
  assert.equal(nextStep(view({ tracks: track(2, { solved: 'Ali', ready: false }), people: [['r1', 'Azman', 'Ali']] })), 'Talk to 1 more'); const f = o => nextStep(view({ phase: 'finale', finale: { house: 317, stage: 'approach', there: false, ready: [], ...o } }));
  assert.equal(f({}), 'Go to house 317'); assert.match(f({ there: true }), /Talk to Officer Bakar at house 317/); assert.match(f({ ready: [1] }), /another player/); assert.match(f({ stage: 'hunt' }), /together/); assert.match(nextStep(view({ phase: 'ending', result: 'solved' })), /Solved/);
});
test('longer lines stay longer', () => assert.ok(reading('a'.repeat(100)) > reading('Hi') + 5));
