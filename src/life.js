// Nature layer: drifting clouds, wheeling birds, cars, walkers, swaying trees and the flowing river, behind a "Nature" toggle in the control bar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeBirds, birdAt, clearance, makeClouds, cloudAt } from './lifeplan.js';
import { makeTraffic, stepAgent } from './traffic.js';
import { icon, toggle } from './controls.js';
import { treeWind } from './trees.js';
import { riverFlow } from './river.js';
import { night } from './night.js';
import { gloom } from './weather.js';
import { P } from './palette.js';

// Wingspans in metres: real ones (1–2 m) vanish from the diorama view, so these read as specks from above
// and as large birds, not monsters, from the ground.
const SMALL_SPAN = 4, SOAR_SPAN = 9;
const CLOUD_OPACITY = 0.88;
// Cars and people are drawn a little larger than life so they still read from a neighbourhood view.
const CAR_SCALE = 1.3, PERSON_SCALE = 1.8;
const CAR_COLOURS = ['#8a8d91', '#d8d6d0', '#3f4a5a', '#7a3b34', '#2f3133', '#6d7560', '#b9ac8f'];
const CLOTHES = ['#3c5a7a', '#7d3c3c', '#e2ddd0', '#4d5b3a', '#2d2d33', '#a8783f', '#6c4f7a'];
const SKIN = '#c99a78';

export function createLife({ view, hf, bar, osm }) {
  let layer = null, stop = null, t = 0;
  view.onBeforeRender((mpp) => {
    treeWind(t, stop ? mpp : Infinity); // trees sway only while the layer is on and zoomed in
    riverFlow(t);
  });
  const on = !matchMedia('(prefers-reduced-motion: reduce)').matches; // starts on, except for people who ask for less motion
  bar.append(toggle({ en: 'Nature', el: 'Φύση' }, show, { id: 'nature-toggle', lead: icon('leaf'), on }));
  if (on) show(true);

  function show(on) {
    if (on) {
      layer ??= build(hf, osm); // built on first use, kept for the next toggle
      view.scene.add(layer.group);
      stop = view.animate((dt) => { t += dt; layer.update(t, dt); });
    } else {
      stop?.(); stop = null;
      view.scene.remove(layer.group);
      view.render();
    }
  }
}

// Fades each cloud puff out towards its outline, so the puffs melt into one another and into the sky; noise frays the edges.
function softRim(sh) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 rim;\nvarying vec3 vRim, vAt;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim = normalMatrix * rim;\nvAt = position;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
varying vec3 vRim, vAt;
float cHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 o = vec2(0, 1);
  return mix(mix(mix(cHash(i), cHash(i + o.yxx), f.x), mix(cHash(i + o.xyx), cHash(i + o.yyx), f.x), f.y),
    mix(mix(cHash(i + o.xxy), cHash(i + o.yxy), f.x), mix(cHash(i + o.xyy), cHash(i + 1.0), f.x), f.y), f.z);
}`)
    .replace('#include <map_fragment>', `
      float facing = dot(normalize(vRim), isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition));
      float fray = 0.65 * cNoise(vAt / 22.0) + 0.35 * cNoise(vAt / 8.0);
      diffuseColor.a *= smoothstep(0.1, 1.0, facing + 0.7 * (fray - 0.5));`);
}

// A car's lamps and the light it throws on the road, in the car model's frame. Drawn additively, so the alpha of a corner is its brightness.
function carLights() {
  const lit = (g, hex, alpha) => {
    const c = new THREE.Color(hex), p = g.attributes.position, a = [];
    for (let i = 0; i < p.count; i++) a.push(c.r, c.g, c.b, alpha(i));
    return g.setAttribute('color', new THREE.Float32BufferAttribute(a, 4));
  };
  const lamp = (x, z, hex) => lit(new THREE.BoxGeometry(0.12, 0.24, 0.4).translate(x, 0.6, z).toNonIndexed(), hex, () => 1);
  const L = 14, beam = new THREE.PlaneGeometry(1, 2, 7, 6).rotateX(-Math.PI / 2).translate(0.5, 0, 0).toNonIndexed(), p = beam.attributes.position, k = [];
  for (let i = 0; i < p.count; i++) {
    const f = p.getX(i), s = p.getZ(i); // f: 0 at the nose to 1 at the far end, s: −1 to 1 across
    k.push(0.6 * Math.min(1, 0.4 + 4 * f) * (1 - f) ** 1.5 * (1 - s * s));
    p.setXYZ(i, 2.1 + L * f, 0.25, s * (1 + 2.6 * f)); // a little above the road, or bumps would swallow it
  }
  return mergeGeometries([lit(beam, P.headLight, (i) => k[i]), ...[-0.62, 0.62].flatMap((z) => [lamp(2.12, z, P.headLight), lamp(-2.12, z, P.tailLight)])]);
}

function build(hf, osm) {
  const group = new THREE.Group();
  group.name = 'nature';

  // Clouds: one merged mesh of round puffs per clump, each with its own material so it can fade at the block's edges.
  const clouds = makeClouds(hf).map((c) => {
    const geo = mergeGeometries(c.blobs.map(([dx, dy, dz, r]) => new THREE.IcosahedronGeometry(r, 4).scale(1, 0.75, 0.9).translate(dx, dz, -dy)));
    const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3(), whole = new THREE.Vector3();
    geo.setAttribute('rim', n.clone()); // the puff's own normal: where it turns away from the eye, the puff thins out
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.4); // flat underneath
      whole.set(p.getX(i) * 0.6, p.getY(i) * 2 + c.size * 0.1, p.getZ(i)).normalize();
      v.fromBufferAttribute(n, i).lerp(whole, 0.6).normalize(); // shaded mostly as one body, not as separate balls
      n.setXYZ(i, v.x, v.y, v.z);
    }
    // Self-lit a little so the shaded undersides read grey-white, not dark; fog off so the far camera keeps them white.
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9aa4ae', transparent: true, opacity: CLOUD_OPACITY, depthWrite: false, fog: false });
    mat.onBeforeCompile = softRim;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
    return { c, mesh };
  });

  // Birds: each wing is its own instance, hinged at the body, so flapping is just a roll per instance.
  const birds = makeBirds(hf), ground = clearance(hf);
  const wing = (side) => { // unit span, swept back a little; body at the origin, +x forward
    const g = new THREE.BufferGeometry();
    const s = side;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.18, 0, 0, -0.15, 0, 0, -0.1, 0, 0.5 * s, 0.18, 0, 0, -0.1, 0, 0.5 * s, 0.02, 0, 0.42 * s], 3));
    g.computeVertexNormals();
    return g;
  };
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }); // tinted per instance
  const wings = [1, -1].map((side) => {
    const mesh = new THREE.InstancedMesh(wing(side), mat, birds.length);
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.frustumCulled = false; // instances move every frame; the base geometry's bounds say nothing about them
    birds.forEach((b, i) => mesh.setColorAt(i, new THREE.Color(b.soar ? '#6b4f36' : '#2e2d2c')));
    group.add(mesh);
    return { mesh, side };
  });

  // Cars and walkers: low-poly instances following the road graph (traffic.js). +x is forward in both models.
  const traffic = makeTraffic(osm);
  const { cars, walkers, carGraph, walkGraph } = traffic;
  const box = (w, h, d, x, y, shade) => { // w along x (length), d across; vertex colour shades the instance colour
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, 0).toNonIndexed();
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(shade), 3));
    return g;
  };
  const carGeo = mergeGeometries([box(4.2, 0.75, 1.75, 0, 0.2, 1), box(2.2, 0.6, 1.6, -0.25, 0.95, 0.45)]).scale(CAR_SCALE, CAR_SCALE, CAR_SCALE);
  const carMesh = new THREE.InstancedMesh(carGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), cars.length);
  cars.forEach((c, i) => carMesh.setColorAt(i, new THREE.Color(CAR_COLOURS[c.r % CAR_COLOURS.length])));
  const bodyMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.27, 0.22, 1.45, 5).translate(0, 0.725, 0).scale(PERSON_SCALE, PERSON_SCALE, PERSON_SCALE),
    new THREE.MeshLambertMaterial({ flatShading: true }), walkers.length);
  walkers.forEach((w, i) => bodyMesh.setColorAt(i, new THREE.Color(CLOTHES[w.r % CLOTHES.length])));
  const headMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 0).translate(0, 1.6, 0).scale(PERSON_SCALE, PERSON_SCALE, PERSON_SCALE),
    new THREE.MeshLambertMaterial({ color: SKIN, flatShading: true }), walkers.length);
  for (const mesh of [carMesh, bodyMesh, headMesh]) {
    mesh.castShadow = false; mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const lights = new THREE.InstancedMesh(carLights().scale(CAR_SCALE, CAR_SCALE, CAR_SCALE),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), cars.length);
  lights.instanceMatrix = carMesh.instanceMatrix; // they move with the cars
  lights.frustumCulled = false;
  group.add(lights);
  window.__life = traffic; // debug handle: agents' x, y are local metres

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(1, 0, 0), SIDE = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1);
  const HALF = 1.8 * CAR_SCALE; // m from a car's centre to its nose
  function update(t, dt = 0) {
    lights.visible = night.value > 0;
    cars.forEach((c, i) => {
      stepAgent(carGraph, c, dt);
      const cx = Math.cos(c.h) * HALF, cy = Math.sin(c.h) * HALF;
      const zf = hf.at(c.x + cx, c.y + cy), zb = hf.at(c.x - cx, c.y - cy);
      // Pitched along the slope and lifted to the higher of centre and the two ends' midpoint, so no end sinks in.
      pos.set(c.x, Math.max(hf.at(c.x, c.y), (zf + zb) / 2) + 0.05, -c.y);
      q.setFromAxisAngle(UP, c.h).multiply(roll.setFromAxisAngle(SIDE, Math.atan2(zf - zb, 2 * HALF)));
      carMesh.setMatrixAt(i, m.compose(pos, q, ONE));
    });
    walkers.forEach((w, i) => {
      stepAgent(walkGraph, w, dt);
      pos.set(w.x, hf.at(w.x, w.y) + 0.04 * Math.abs(Math.sin(t * 7 + i)), -w.y); // a slight bob in step
      q.setFromAxisAngle(UP, w.h);
      m.compose(pos, q, ONE);
      bodyMesh.setMatrixAt(i, m);
      headMesh.setMatrixAt(i, m);
    });
    for (const mesh of [carMesh, bodyMesh, headMesh]) mesh.instanceMatrix.needsUpdate = true;

    for (const { c, mesh } of clouds) {
      const p = cloudAt(c, t, hf);
      mesh.position.set(p.x, c.z, -p.y);
      mesh.material.opacity = CLOUD_OPACITY * p.fade;
      mesh.material.emissiveIntensity = (1 - 0.85 * night.value) * (1 - 0.5 * gloom.value); // moonlit, not glowing
      mesh.material.color.setScalar((1 - 0.5 * night.value) * (1 - 0.3 * gloom.value));
      mesh.visible = p.fade > 0;
    }
    birds.forEach((b, i) => {
      const p = birdAt(b, t, ground);
      pos.set(p.x, p.z, -p.y);
      const span = b.soar ? SOAR_SPAN : SMALL_SPAN;
      sc.set(span, span, span);
      for (const { mesh, side } of wings) {
        // Yaw to the heading (wing +x is forward, +z its right side), then roll: bank into the turn and lift this
        // wing by the flap angle (a negative roll raises the right, +z, wing).
        q.setFromAxisAngle(UP, p.heading).multiply(roll.setFromAxisAngle(FWD, p.bank - side * p.flap));
        mesh.setMatrixAt(i, m.compose(pos, q, sc));
      }
    });
    for (const { mesh } of wings) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group, update };
}
