import * as THREE from 'three';
import { P } from './palette.js';
import { FINE } from './heightfield.js';
import { night } from './night.js';
import { noiseTable } from './geom.js';

// Block and needles: painted ground map plus the procedural rock look (see ROCK_GLSL). Skirts keep their strata.
export const terrainMaterial = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
const skirtMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });

const NOISE = 256; // cells before the noise repeats; a power of two
const noise = new THREE.DataTexture(noiseTable(NOISE), NOISE, NOISE);
noise.needsUpdate = true;

const U = {
  noise: { value: noise },
  masks: { value: null }, // red: rock outlines, green: light of street lamps and churches
  night,
  openness: { value: null },
  uGlow: { value: [] }, // floodlit places: world x, y, z and radius
  uBlock: { value: new THREE.Vector4() }, // x0, y0, width, height of the block in local metres
  ...Object.fromEntries(['rockLight', 'rockMid', 'rockWarm', 'rockOchre', 'rockStreak', 'rockCave', 'scrub', 'moss', 'lamp']
    .map((k) => [`c_${k}`, { value: new THREE.Color(P[k]) }])),
};

// Ground canvases from paintGround(); both map the block rectangle, north up, so UVs come from world x / y.
export function setGround({ ground, masks }, hf, anisotropy) {
  const map = new THREE.CanvasTexture(ground);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  U.masks.value = new THREE.CanvasTexture(masks);
  U.uBlock.value.set(hf.x0, hf.y0, (hf.nx - 1) * hf.step, (hf.ny - 1) * hf.step);
  terrainMaterial.map = map;
  terrainMaterial.needsUpdate = true;
}

// The share of the sky each point sees, from bakeOpenness().
export function setOpenness(texture) { U.openness.value = texture; }

// Light spilling on the rock around the floodlit monasteries, given as [x, y, radius] in map metres.
export function setGlow(places, hf) {
  U.uGlow.value = places.map(([x, y, r]) => new THREE.Vector4(x, hf.at(x, y), -y, r));
  terrainMaterial.defines = { ...terrainMaterial.defines, GLOWS: places.length };
  terrainMaterial.needsUpdate = true;
}

const NOISE_GLSL = `
varying vec3 vWPos;
varying vec3 vWNrm;
uniform sampler2D masks;
uniform sampler2D noise;
uniform float night;
uniform sampler2D openness;
uniform vec4 uBlock;
uniform vec4 uGlow[GLOWS];
uniform vec3 c_rockLight, c_rockMid, c_rockWarm, c_rockOchre, c_rockStreak, c_rockCave, c_scrub, c_moss, c_lamp;
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = texelFetch(noise, ivec2(i) & ${NOISE - 1}, 0); // read, not computed: this runs dozens of times per pixel
  vec2 m = mix(h.xz, h.yw, f.x);
  return mix(m.x, m.y, f.y);
}
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 17.0) + 0.2 * vnoise(p * 4.01 + 31.0); }
// Wall noise: the face is projected on the vertical planes facing x and z and blended by the normal,
// so texture runs along the face and never stretches down a cliff. f = (along the face, along height).
float wall(vec3 p, vec2 w, vec2 f, float o) {
  return w.x * fbm(vec2(p.z * f.x + o, p.y * f.y)) + w.y * fbm(vec2(p.x * f.x - o, p.y * f.y));
}
// A rounded hollow in some cells of a grid laid on the face, 0 outside to 1 at the bottom; few are large, most small.
float hollow(vec2 q) {
  vec2 c = floor(q);
  float r = hash2(c + 7.3), size = 0.12 + 0.34 * r * r;
  vec2 at = mix(vec2(size), vec2(1.0 - size), vec2(hash2(c), hash2(c + 19.7)));
  return step(0.4, hash2(c + 41.1)) * (1.0 - smoothstep(0.1, 1.0, length(fract(q) - at) / size));
}
`;

const ROCK_GLSL = `
float relief = 0.0; // height of the drawn rock detail above the mesh, m; bends the normal below
#ifdef USE_MAP
  vec2 gUv = vec2((vWPos.x - uBlock.x) / uBlock.z, (-vWPos.z - uBlock.y) / uBlock.w);
  diffuseColor.rgb *= texture2D(map, gUv).rgb;
  vec3 wn = normalize(vWNrm);
  float slope = 1.0 - wn.y;
  vec2 maps = texture2D(masks, gUv).rg;
  float mask = maps.r;
  float rock = max(mask, smoothstep(0.55, 0.8, slope)); // steep ground is rock even where unmapped
  float px = length(fwidth(vWPos)); // m of rock per pixel: detail finer than a pixel is left out, or it would flicker
  if (rock > 0.002) { // most of the block is not rock: skip the noise there, it is the costly part of this shader
  vec3 p = vWPos;
  vec2 w = pow(abs(wn.xz), vec2(3.0)) + 1e-3; w /= w.x + w.y; // sharpened: a 50/50 blend doubles every mark
  float steep = smoothstep(0.3, 0.75, slope);

  float low = vnoise(p.xz * 0.012 + vec2(p.y * 0.009, -p.y * 0.006));
  vec3 rc = mix(c_rockMid, c_rockLight, smoothstep(0.0, 0.5, low));
  rc = mix(rc, c_rockWarm, 0.6 * smoothstep(0.45, 0.8, vnoise(p.xz * 0.02 + p.y * 0.012 + 90.0)));
  // Each part below runs only where it shows: they are slow, and fade to nothing on flat ground (steep) or from afar (px).
  if (steep > 0.0) {
  rc = mix(rc, c_rockOchre, 0.4 * steep * smoothstep(0.55, 0.85, wall(p, w, vec2(0.02, 0.012), 50.0)));

  // Bedding: ledges every few metres, uneven in height and strength, the beds gently warped so they never look ruled.
  float bedY = p.y + 9.0 * vnoise(p.xz * 0.013) + 2.0 * vnoise(p.xz * 0.06 + 5.0);
  if (px < 3.0) {
  float strong = smoothstep(0.3, 0.7, vnoise(vec2(bedY * 0.045, 11.0)) * 0.6 + 0.4 * fbm(p.xz * 0.03 + bedY * 0.02));
  float beds = smoothstep(0.3, 0.7, vnoise(vec2(bedY * 0.34, 3.0))) + 0.4 * vnoise(vec2(bedY * 1.1, 7.0));
  strong *= smoothstep(0.3, 0.6, wall(p, w, vec2(0.045, 0.12), 31.0)); // no ledge runs all the way round
  float bedAmt = steep * mix(0.2, 1.0, strong) * (1.0 - smoothstep(0.5, 1.6, px));
  relief += 0.5 * bedAmt * beds;
  rc *= 1.0 - 0.15 * steep * mix(0.15, 1.0, strong) * (1.0 - smoothstep(0.25, 0.75, beds)) * (1.0 - smoothstep(1.0, 3.0, px));
  }

  vec3 ps = p + vec3(1.0, 0.0, 1.0) * 7.0 * (vnoise(vec2(p.y * 0.035, 3.0)) - 0.5); // stains wander as they run down
  float streak = wall(ps, w, vec2(0.13, 0.007), 0.0); // broad water stains, long down the face
  rc = mix(rc, c_rockStreak, 0.45 * steep * smoothstep(0.5, 0.78, streak));
  if (px < 1.2) {
  float thin = wall(ps, w, vec2(0.55, 0.012), 23.0); // and thin ones between them
  rc = mix(rc, c_rockStreak, 0.2 * steep * smoothstep(0.55, 0.8, thin) * (1.0 - smoothstep(0.4, 1.2, px)));
  }

  // Tafoni: shallow hollows, wider than tall, in rows along the beds and only on some stretches of a face.
  if (px < 1.5) {
  float some = smoothstep(0.52, 0.66, vnoise(p.xz * 0.018 + bedY * 0.03 + 8.0));
  vec3 q = p + 1.4 * (vnoise(vec2(p.x + p.z, p.y) * 0.5) - 0.5); // ragged rims
  float row = (bedY + q.y - p.y) / 3.6, shift = 3.7 * floor(row);
  float pock = w.x * hollow(vec2(q.z / 7.5 + shift, row)) + w.y * hollow(vec2(q.x / 7.5 + shift, row));
  pock *= steep * some * (1.0 - smoothstep(0.5, 1.5, px));
  relief -= 0.2 * pock;
  rc = mix(rc, c_rockCave, 0.6 * pock);
  }
  }

  // Pebbly conglomerate, seen up close only.
  float near = 1.0 - smoothstep(0.08, 0.35, px);
  if (near > 0.0) {
    float pebble = mix(vnoise(p.xz * 1.7), wall(p, w, vec2(1.3), 9.0), steep);
    relief += 0.1 * near * pebble;
    rc *= 1.0 + 0.22 * near * (pebble - 0.5);
  }

  float level = 1.0 - smoothstep(0.06, 0.3, slope);
  if (mask * level > 0.0) {
  float green = mask * level * smoothstep(0.42, 0.6, fbm(p.xz * 0.07) + 0.15 * (vnoise(p.xz * 0.5) - 0.5));
  rc = mix(rc, mix(c_scrub, c_moss, vnoise(p.xz * 0.11)), 0.8 * green);
  }

  diffuseColor.rgb = mix(diffuseColor.rgb, rc, rock);
  relief *= rock;
  }
#endif
`;

// Tilts the normal by the slope of the relief, in metres per metre, taken from the neighbouring pixels.
const RELIEF_GLSL = `
{
  vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 tilt = (dFdx(relief) * r1 + dFdy(relief) * r2) / (abs(det) < 1e-9 ? 1e-9 : det);
  normal = normalize(normal + tilt * min(1.0, 0.9 / max(length(tilt), 1e-6))); // capped: seen edge-on the slope runs away
}
`;

// A slope sees less sky just by facing away from it, which the sky light already counts: divide that out.
const OPEN_GLSL = `
#ifdef USE_MAP
  reflectedLight.indirectDiffuse *= min(1.0, texture2D(openness, gUv).r / (0.5 + 0.5 * wn.y));
  // The lamps' colour more than the ground's: half grey, and never as dark as asphalt. Brighter from afar, where the lamp heads are too small to see.
  vec3 lampGround = 0.06 + mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))), 0.5);
  totalEmissiveRadiance += night * mix(1.6, 5.0, smoothstep(0.8, 4.0, px)) * maps.g * c_lamp * lampGround;
  if (night > 0.0) {
    float spill = 0.0;
    for (int i = 0; i < GLOWS; i++) { float s = max(0.0, 1.0 - distance(vWPos, uGlow[i].xyz) / (1.3 * uGlow[i].w)); spill += s * s; }
    totalEmissiveRadiance += 1.2 * night * spill * c_lamp * lampGround;
  }
#endif
`;

terrainMaterial.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, U);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * objectNormal);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + NOISE_GLSL)
    .replace('#include <map_fragment>', ROCK_GLSL)
    .replace('#include <normal_fragment_maps>', RELIEF_GLSL)
    .replace('#include <aomap_fragment>', OPEN_GLSL);
};

const SKIRT_DEPTH = 60;
const SOIL = [6, 20]; // m below the surface where the soil and ploughed-earth bands end

export function buildTerrain(hf, needles = []) {
  const group = new THREE.Group();
  group.name = 'terrain';
  const block = blockMesh(hf);
  const rocks = rockMesh(hf, block.geometry.attributes.normal.array);
  block.renderOrder = rocks.renderOrder = 1; // after trees and buildings: ground they hide is then skipped, not shaded and painted over
  group.add(block, rocks, skirtMesh(hf), ...needles.map((n) => needleMesh(hf, n)));
  return group;
}

function blockMesh(hf) {
  const { nx, ny, step, x0, y0 } = hf;
  const pos = new Float32Array(nx * ny * 3);
  for (let j = 0, k = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++, k += 3) {
      const x = x0 + i * step, y = y0 + j * step;
      pos[k] = x; pos[k + 1] = hf.at(x, y); pos[k + 2] = -y;
    }
  }
  const index = new Uint32Array((nx - 1) * (ny - 1) * 6);
  for (let j = 0, k = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      if (hf.isRock(a)) continue; // drawn by rockMesh
      index.set([a, b, c, b, d, c], k); k += 6; // counter-clockwise from above (Z = −y)
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  gridNormals(geo, hf);
  if (step < 8) smoothNormals(geo, nx, ny, 2);

  const mesh = new THREE.Mesh(geo, terrainMaterial);
  mesh.name = 'block';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Normals from the slope across each node: the triangles alone would leave the nodes inside the rocks without one.
function gridNormals(geo, hf) {
  const p = geo.attributes.position.array, n = new Float32Array(p.length), s = hf.step;
  for (let k = 0; k < p.length; k += 3) slopeNormal(hf, p[k], -p[k + 2], s, n, k);
  geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
}

function slopeNormal(hf, x, y, d, out, k) {
  const gx = (hf.at(x + d, y) - hf.at(x - d, y)) / (2 * d), gy = (hf.at(x, y + d) - hf.at(x, y - d)) / (2 * d), l = Math.hypot(gx, gy, 1);
  out[k] = -gx / l; out[k + 1] = 1 / l; out[k + 2] = gy / l;
}

// The rocks on the 1 m grid. Where the patch ends both the height and the normal are the block's own, so no seam shows.
function rockMesh(hf, blockNormals) {
  const { nx, step, x0, y0, rockCells } = hf, N = FINE + 1, d = step / FINE;
  const pos = new Float32Array(rockCells.length * N * N * 3), nrm = new Float32Array(pos.length);
  const index = new Uint32Array(rockCells.length * FINE * FINE * 6);
  const inside = (k) => hf.isRock(k) && hf.isRock(k - 1) && hf.isRock(k - nx) && hf.isRock(k - nx - 1); // node with rock all round
  let v = 0, q = 0;
  for (const k of rockCells) {
    const i = k % nx, j = (k - i) / nx, corners = [k, k + 1, k + nx, k + nx + 1], own = corners.map((c) => +inside(c));
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++, v++) {
      const u = a / FINE, w = b / FINE, x = x0 + i * step + a * d, y = y0 + j * step + b * d, o = v * 3;
      pos[o] = x; pos[o + 1] = hf.at(x, y); pos[o + 2] = -y;
      const f = [(1 - u) * (1 - w), u * (1 - w), (1 - u) * w, u * w], mix = f[0] * own[0] + f[1] * own[1] + f[2] * own[2] + f[3] * own[3];
      if (mix) slopeNormal(hf, x, y, 1.5 * d, nrm, o);
      for (let c = 0; c < 3; c++) {
        nrm[o + c] = mix * nrm[o + c] + (1 - mix) * (f[0] * blockNormals[corners[0] * 3 + c] + f[1] * blockNormals[corners[1] * 3 + c]
          + f[2] * blockNormals[corners[2] * 3 + c] + f[3] * blockNormals[corners[3] * 3 + c]);
      }
      if (a < FINE && b < FINE) { index.set([v, v + 1, v + N, v + 1, v + N + 1, v + N], q); q += 6; }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(geo, terrainMaterial);
  mesh.name = 'rocks';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// A fine grid stair-steps along cliffs and its normals flip from one step to the next, which shows as stripes
// in the lighting and in the rock marks. Averaging the normals (3 x 3 per pass) evens both out; the shape stays.
function smoothNormals(geo, nx, ny, passes) {
  const n = geo.attributes.normal.array, t = new Float32Array(n.length), row = nx * 3;
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3, a = i > 0 ? k - 3 : k, b = i < nx - 1 ? k + 3 : k;
      for (let c = 0; c < 3; c++) t[k + c] = n[a + c] + n[k + c] + n[b + c];
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3, a = j > 0 ? k - row : k, b = j < ny - 1 ? k + row : k;
      for (let c = 0; c < 3; c++) n[k + c] = t[a + c] + t[k + c] + t[b + c];
    }
  }
  for (let k = 0; k < n.length; k += 3) {
    const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
    n[k] /= l; n[k + 1] /= l; n[k + 2] /= l;
  }
}

// Four walls from the block edge down to a flat base, plus the base. Bands follow the surface: a thin soil
// band, a ploughed-earth band, then rock down to the base.
function skirtMesh(hf) {
  const { nx, ny, step, x0, y0 } = hf;
  const x1 = x0 + (nx - 1) * step, y1 = y0 + (ny - 1) * step;
  const base = hf.min - SKIRT_DEPTH;
  const bands = P.strata.map((s) => new THREE.Color(s));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const pos = [], col = [];

  // One edge sample list per side, as local (x, y).
  const sides = [[], [], [], []];
  for (let i = 0; i < nx; i++) { sides[0].push([x0 + i * step, y0]); sides[1].push([x0 + i * step, y1]); }
  for (let j = 0; j < ny; j++) { sides[2].push([x0, y0 + j * step]); sides[3].push([x1, y0 + j * step]); }

  const tri = (a, b, c, color) => {
    // Flip the winding if the face normal (x, z of (b−a)×(c−a)) would point into the block.
    const nxv = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const nzv = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const v = nxv * (a[0] - cx) + nzv * (a[2] + cy) >= 0 ? [a, b, c] : [a, c, b];
    for (const p of v) { pos.push(...p); color.toArray(col, col.length); }
  };

  for (const side of sides) {
    for (let s = 0; s < side.length - 1; s++) {
      const [ax, ay] = side[s], [bx, by] = side[s + 1];
      const ta = hf.at(ax, ay), tb = hf.at(bx, by);
      // Levels from top to base; each band is a quad between two levels.
      const la = [ta, ta - SOIL[0], ta - SOIL[1], base];
      const lb = [tb, tb - SOIL[0], tb - SOIL[1], base];
      for (let k = 0; k < 3; k++) {
        if (la[k] - la[k + 1] <= 0 && lb[k] - lb[k + 1] <= 0) continue;
        const A = [ax, la[k], -ay], B = [bx, lb[k], -by], C = [bx, lb[k + 1], -by], D = [ax, la[k + 1], -ay];
        tri(A, B, C, bands[k]);
        tri(A, C, D, bands[k]);
      }
    }
  }
  // Flat base facing down.
  const b = bands[2];
  const c00 = [x0, base, -y0], c10 = [x1, base, -y0], c11 = [x1, base, -y1], c01 = [x0, base, -y1];
  for (const p of [c00, c11, c10, c00, c01, c11]) { pos.push(...p); b.toArray(col, col.length); }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, skirtMaterial);
  mesh.name = 'skirts';
  mesh.receiveShadow = true;
  return mesh;
}

// Tapered four-sided column from the ground up to `top`, w × d at the base.
function needleMesh(hf, n) {
  // Start 1 m below the lowest ground under the footprint (corners and edge midpoints) so no side floats.
  let low = Infinity;
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (i || j) low = Math.min(low, hf.at(n.x + i * n.w / 2, n.y + j * n.d / 2));
  const ground = low - 1;
  const height = n.top - ground;
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.6, Math.SQRT1_2, height, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.scale(n.w, 1, n.d);
  geo.translate(n.x, ground + height / 2, -n.y);
  const mesh = new THREE.Mesh(geo, terrainMaterial);
  mesh.name = `needle:${n.name}`;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
