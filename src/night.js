// What lights up after dark: the switch every lit material reads, the street lamps and the monasteries' floodlights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { P } from './palette.js';

export const night = { value: 0 }; // uniform: 1 at night, 0 at other times; scene.js sets it with the time of day

// Lets a material be floodlit from below at night. Geometry needs a `flood` attribute (strength, m above the ground);
// without one it reads as 0 and stays dark. top: the light on level faces, little on roofs and more on paving. Real lights would slow down every material in the scene.
export function floodlit(mat, top = 0.12) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { night, fTop: { value: top }, c_lamp: { value: new THREE.Color(P.lamp) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 flood;\nvarying vec2 vFlood;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlood = flood;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlood;\nuniform float night, fTop;\nuniform vec3 c_lamp;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec3 fN = inverseTransformDirection(normal, viewMatrix);
float fWall = (0.2 + 0.8 * exp(-max(vFlood.y, 0.0) / 7.0)) * (0.8 + 0.2 * fN.x); // one side a touch brighter, so corners show
totalEmissiveRadiance += night * vFlood.x * 0.7 * mix(fTop, fWall, smoothstep(0.9, 0.3, abs(fN.y))) * c_lamp * diffuseColor.rgb;`);
  };
  return mat;
}

const POST = 6; // m

// One post with a glowing head per spot of rules.js lampSpots(). Their light on the ground is painted by ground.js.
export function buildLamps(spots, hf) {
  const part = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count;
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  const geo = mergeGeometries([
    part(new THREE.CylinderGeometry(0.06, 0.1, POST, 4, 1, true).toNonIndexed().translate(0, POST / 2, 0), P.lampPost),
    part(new THREE.IcosahedronGeometry(0.4, 0).translate(0, POST, 0), P.lamp),
  ]);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }), spots.length / 2), m = new THREE.Matrix4();
  for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, m.makeTranslation(spots[2 * i], hf.at(spots[2 * i], spots[2 * i + 1]), -spots[2 * i + 1]));
  mesh.name = 'lamps';
  return mesh;
}
