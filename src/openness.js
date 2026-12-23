import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const CELL = 2; // m per texel

// How much of the sky each point of the ground sees, 0–1 over the block, north up: dark in the clefts and at the
// foot of the pillars. Drawn once on the GPU from the heights; the terrain shader dims the sky's light with it.
export function bakeOpenness(renderer, hf) {
  const w = (hf.nx - 1) * hf.step / CELL, h = (hf.ny - 1) * hf.step / CELL;
  const heights = new Float32Array(w * h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++) heights[k++] = hf.at(hf.x0 + (i + 0.5) * CELL, hf.y0 + (j + 0.5) * CELL);
  const map = new THREE.DataTexture(heights, w, h, THREE.RedFormat, THREE.FloatType);
  map.needsUpdate = true;

  const target = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // Per compass direction the steepest rise h/d hides the sky below it; what stays open is cos² of that angle.
    fragmentShader: `
      uniform highp sampler2D map;
      float at(ivec2 p) { return texelFetch(map, clamp(p, ivec2(0), textureSize(map, 0) - 1), 0).r; }
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        float h = at(p), open = 0.0;
        for (int i = 0; i < 24; i++) {
          float a = 6.28319 * (float(i) + 0.5) / 24.0, rise = 0.0;
          for (float d = 1.0; d < 260.0; d *= 1.6) rise = max(rise, (at(p + ivec2(round(d * vec2(cos(a), sin(a))))) - h) / (d * ${CELL}.0));
          open += 1.0 / (1.0 + rise * rise);
        }
        gl_FragColor = vec4(open / 24.0);
      }`,
  });
  const quad = new FullScreenQuad(mat);
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  quad.dispose(); mat.dispose(); map.dispose();
  return target.texture;
}
