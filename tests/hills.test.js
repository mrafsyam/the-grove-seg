import test from 'node:test';
import assert from 'node:assert/strict';
import W from '../data/world.json' with { type: 'json' };
import { inPolygon } from '../src/geo.js';
import { crowns, heightAt, hillMesh, toEdge } from '../src/hills.js';

test('hills stand clear of roads, buildings, lamps, other trees and The Grove', () => { assert.ok(W.hills.length); for (const { p } of W.hills) { for (const r of W.roads) for (const q of r.p) assert.ok(toEdge(...q, p) < -5); for (const [, x, z] of [...W.houses, ...W.trees]) assert.ok(!inPolygon(x, z, p)); for (const [x, z] of [...W.lamps, ...W.outline]) assert.ok(!inPolygon(x, z, p)); for (const q of p) assert.ok(!inPolygon(...q, W.outline)); } });
test('a hill rises smoothly from its outline to about its stated height', () => { for (const h of W.hills) { for (const q of h.p) assert.ok(Math.abs(heightAt(...q, h)) < 0.01); const g = hillMesh(h), y = g.attributes.position.array.filter((_, i) => i % 3 === 1), top = Math.max(...y); assert.ok(top > h.top * 0.8 && top < h.top * 1.25, String(top)); for (const i of g.index.array) assert.ok(g.attributes.normal.getY(i) > 0.2, 'no cliffs or overhangs'); const c = crowns(h); assert.ok(h.bare ? c.length > 60 && c.length < 400 : c.length > 400 && c.length < 1600, String(c.length)); for (const t of c) assert.ok(inPolygon(t[0], t[2], h.p) && t.every(Number.isFinite)); } });
