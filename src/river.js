// The Pinios: a strip of water laid on the measured channel. It flows only while the Nature layer is on.
import * as THREE from 'three';
import { P } from './palette.js';
import { BLOCK, ribbon } from './geom.js';

const LIFT = 0.4; // m above the bed, so the terrain's triangles do not show through
const flow = { value: 0 };

// Called before each frame with the seconds the Nature layer has been on.
export function riverFlow(t) { flow.value = t; }

const GLSL = `
uniform float flow;
uniform vec3 c_foam;
uniform vec4 uBlock;
varying vec3 vWPos;
float rHash(vec2 p) { p = fract(mod(p, 512.0) * vec2(0.1234, 0.4562)); p += dot(p, p + 45.32); return fract(p.x * p.y * 95.4); } // mod: stays exact after hours of flowing
float rNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rHash(i), rHash(i + vec2(1, 0)), f.x), mix(rHash(i + vec2(0, 1)), rHash(i + vec2(1, 1)), f.x), f.y);
}
`;
// vUv: metres downstream, metres from the middle. Long ripples, and finer, faster ones where a pixel is small enough to show them.
const RIPPLES = `
  if (vWPos.x < uBlock.x || vWPos.x > uBlock.y || -vWPos.z < uBlock.z || -vWPos.z > uBlock.w) discard;
  float px = length(fwidth(vWPos));
  float broad = rNoise(vec2((vUv.x - flow * 4.0) / 24.0, vUv.y / 5.0));
  float fine = mix(0.5, rNoise(vec2((vUv.x - flow * 6.0) / 8.0, vUv.y / 1.6 + 40.0)), 1.0 - smoothstep(0.6, 1.8, px));
  float crest = 0.6 * broad + 0.4 * fine;
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.82 + 0.3 * crest), c_foam, 0.7 * smoothstep(0.52, 0.8, crest));
`;

export function buildRiver(line, hf) {
  const { pos, uv, index } = ribbon(line, 4); // 4 m: the terrain's own grid
  const xyz = new Float32Array(pos.length / 2 * 3);
  for (let i = 0, k = 0; i < pos.length; i += 2, k += 3) {
    xyz[k] = pos[i]; xyz[k + 1] = hf.at(pos[i], pos[i + 1]) + LIFT; xyz[k + 2] = -pos[i + 1];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(xyz.length).map((_, i) => +(i % 3 === 1)), 3)); // water is level, whatever the bed does
  geo.setIndex(index);
  const mat = new THREE.MeshStandardMaterial({ color: P.river, roughness: 0.5, metalness: 0 });
  mat.defines.USE_UV = '';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { flow, c_foam: { value: new THREE.Color(P.foam) }, uBlock: { value: new THREE.Vector4(BLOCK.x0, BLOCK.x1, BLOCK.y0, BLOCK.y1) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', RIPPLES);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'river';
  mesh.receiveShadow = true;
  return mesh;
}
