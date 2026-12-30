// Subsurface scattering: sunlight that enters thin or soft things and comes out elsewhere. Leaves and grass light up
// when the sun is behind them; skin lets a little red light bleed past the edge of the shadow.
import * as THREE from 'three';
export const SKIN = '#c4966f';
const put = (s, at, text) => { if (!s.fragmentShader.includes(at)) throw Error(`shader has no ${at}`); s.fragmentShader = s.fragmentShader.replace(at, `${at}\n${text}`); };
const LIT = '\n#if NUM_DIR_LIGHTS > 0\n{ vec3 L = directLight.direction, N = geometryNormal, V = geometryViewDir, sun = mix(directionalLights[0].color, directLight.color, 0.7) * RECIPROCAL_PI; float nl = dot(N, L);'; // directLight still holds the sun, shadow included
export const leafGlow = (s, strength = 1) => put(s, '#include <lights_fragment_end>', `${LIT}
  sun = directionalLights[0].color * RECIPROCAL_PI;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 // only what stands well clear shades it: its own crown lets the light seep through
    { vec3 q = vDirectionalShadowCoord[0].xyz; if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) sun *= 0.15 + 0.85 * step(q.z - 0.013, textureLod(directionalShadowMap[0], q.xy, 0.0).r); }
  #endif
  float through = pow(clamp(dot(V, -normalize(L + N * 0.3)), 0.0, 1.0), 4.0), behind = clamp(0.35 - nl, 0.0, 1.0);
  reflectedLight.directDiffuse += sun * diffuseColor.rgb * vec3(1.25, 1.2, 0.4) * smoothstep(0.0, 0.05, diffuseColor.g - diffuseColor.r) * (0.4 * behind + 2.4 * through) * ${strength.toFixed(2)}; }\n#endif`);
export const skinGlow = (s, tones = [new THREE.Color(SKIN)]) => put(s, '#include <lights_fragment_end>', `${LIT}
  float skin = ${tones ? '0.0' : '1.0'}; ${(tones ?? []).map(c => `skin = max(skin, 1.0 - smoothstep(0.02, 0.05, distance(diffuseColor.rgb, vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join(', ')}))));`).join(' ')}
  vec3 soft = max(vec3(0.0), (nl + vec3(0.38, 0.2, 0.13)) / (1.0 + vec3(0.38, 0.2, 0.13))) - max(0.0, nl); float rim = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.0);
  reflectedLight.directDiffuse += sun * diffuseColor.rgb * skin * (max(soft, 0.0) + vec3(1.3, 0.4, 0.22) * rim); }\n#endif`);
