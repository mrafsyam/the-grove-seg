// What each home has at its windows and what kind of bulbs it burns, so that no two in a row look alike. The plain copies draw
// this in their shader and the hollow homes build it from cloth: both read the same choices from here.
import { hash } from './day.js';
export const CLOTHS = ['#e9e1cf', '#c9b79a', '#8d9aa5', '#a8584c', '#5f7f86', '#d8c26e', '#7c8f6a', '#b58fa3', '#f2f0ea', '#6d5a4c', '#4f6286', '#d49a6a'];
export const BULBS = [['#ffb45c', 1], ['#ffc680', 1.15], ['#ffd9a8', 0.95], ['#fff0d8', 1.1], ['#e6f1ff', 1.05], ['#ffa040', 0.65], ['#ffcf92', 0.7], ['#f4f6ff', 0.75], ['#ffe2b8', 1.35]]; // yellow, soft, white, cool; dim or bright
export const STEPS = 64, NARROW = 0.7; // panes narrower than this stay bare
export function windowsOf(n) { // seed: a whole number, small enough for the shader to do the same sums exactly
  const pick = (list, k) => list[Math.floor(hash(`${n}${k}`) * list.length)], [bulb, power] = pick(BULBS, 'bulb');
  return { cloth: pick(CLOTHS, 'cloth'), blinds: hash(`${n}blinds`) < 0.28, bulb, power, seed: Math.floor(hash(`${n}drawn`) * STEPS) };
}
// How far a pane is covered, 0..1: some drawn, some half open, some pulled right back. Also how bright its light looks beside the others.
export const mixed = (seed, pane) => (seed * 5 + pane * 23 + 7) % STEPS / STEPS;
export const covered = (seed, pane) => [1, 0.72, 0.5, 0.3][Math.floor(mixed(seed, pane) * 4)];
export const SHADER = `
  float paneMix(float seed, float pane) { return mod(seed * 5.0 + pane * 23.0 + 7.0, ${STEPS}.0) / ${STEPS}.0; }
  float paneCover(float m) { return m < 0.25 ? 1.0 : m < 0.5 ? 0.72 : m < 0.75 ? 0.5 : 0.3; }`;
