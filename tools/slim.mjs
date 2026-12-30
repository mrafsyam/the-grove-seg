// Makes the crowd's models light: about 19,000 triangles down to 4,500. Writes name.idx next to each name.glb for pack-crowd.py.
// Usage: npm i --no-save meshoptimizer && node tools/slim.mjs folder [triangles]
import fs from 'node:fs'; import { MeshoptSimplifier as M } from 'meshoptimizer';
await M.ready; const [, , dir, most = 4500] = process.argv;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const d = fs.readFileSync(`${dir}/${f}`); if (d.toString('latin1', 0, 4) !== 'glTF') continue; const n = d.readUInt32LE(12), j = JSON.parse(d.toString('utf8', 20, 20 + n)), B = d.subarray(28 + n), p = j.meshes[0].primitives[0];
  const read = (i, T, c) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(Uint8Array.from(B.subarray(o, o + a.count * c * T.BYTES_PER_ELEMENT)).buffer); }, idx = Uint32Array.from(read(p.indices, j.accessors[p.indices].componentType === 5125 ? Uint32Array : Uint16Array, 1)), pos = read(p.attributes.POSITION, Float32Array, 3), nor = read(p.attributes.NORMAL, Float32Array, 3);
  const [out, err] = M.simplifyWithAttributes(idx, pos, 3, nor, 3, [0.25, 0.25, 0.25], null, most * 3, 0.02); fs.writeFileSync(`${dir}/${f.replace('.glb', '.idx')}`, Buffer.from(Uint32Array.from(out).buffer)); console.log(f, idx.length / 3, '->', out.length / 3, err.toFixed(4));
}
