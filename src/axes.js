// The little cross in the corner of the start screen: which way x, y and z point from where you look.
import * as THREE from 'three';

const AXES = [['X', '#e0564f', 1, 0, 0], ['Y', '#55b84d', 0, 1, 0], ['Z', '#3f7fe0', 0, 0, 1]], q = new THREE.Quaternion(), v = new THREE.Vector3(), LONG = 19, CORNER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4); let was = '';
export function drawAxes(svg, camera) {
  q.copy(camera).invert().multiply(CORNER); const ends = AXES.map(([n, c, ...d]) => { v.set(...d).applyQuaternion(q); return { n, c, x: v.x * LONG, y: -v.y * LONG, z: v.z }; }).sort((a, b) => a.z - b.z), key = ends.map(e => e.x.toFixed(1) + e.y.toFixed(1)).join(); if (key === was) return; was = key;
  svg.innerHTML = ends.map(({ n, c, x, y }) => `<path d="M0 0 ${x.toFixed(1)} ${y.toFixed(1)}" stroke="${c}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.500" fill="${c}"/><text x="${x.toFixed(1)}" y="${(y + 2.8).toFixed(1)}">${n}</text>`).join('');
}
