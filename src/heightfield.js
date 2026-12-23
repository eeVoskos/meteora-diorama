// Pure heights lookup over the decimetre grid (no three.js, so Node can test it).
export const FINE = 4; // a refined rock cell is split this many times each way

// `rocks` (optional): what the grid misses on the rocks, { cells: Uint32Array of cell numbers (index of the south-west
// node), diff: Int16Array of FINE × FINE differences per cell, in the grid's unit, rows south → north }.
export function makeHeightfield(header, uint16, rocks = { cells: [], diff: [] }) {
  const { nx, ny, step, x0, y0, min, max } = header;
  const unit = header.unit ?? 0.1;
  const clamp = (v, hi) => (v < 0 ? 0 : v > hi ? hi : v);
  const h = (i, j) => uint16[j * nx + i] * unit;

  const slot = new Int32Array(nx * ny).fill(-1); // cell number -> its place in `rocks`, -1 where the grid is all there is
  rocks.cells.forEach((k, n) => { slot[k] = n; });
  // The difference at sub-node (a, b) of a cell. The far edges belong to the next cell; at the edge of the rock it is zero.
  function diffAt(k, a, b) {
    if (a === FINE) { k += 1; a = 0; }
    if (b === FINE) { k += nx; b = 0; }
    const n = slot[k];
    return n < 0 ? 0 : rocks.diff[(n * FINE + b) * FINE + a];
  }
  function detail(k, u, v) {
    const a = Math.min(Math.floor(u), FINE - 1), b = Math.min(Math.floor(v), FINE - 1), tx = u - a, ty = v - b;
    return unit * ((diffAt(k, a, b) * (1 - tx) + diffAt(k, a + 1, b) * tx) * (1 - ty)
      + (diffAt(k, a, b + 1) * (1 - tx) + diffAt(k, a + 1, b + 1) * tx) * ty);
  }

  // Bilinear in metres; points outside the grid take the nearest edge value.
  function at(x, y) {
    const fx = clamp((x - x0) / step, nx - 1);
    const fy = clamp((y - y0) / step, ny - 1);
    const i = Math.min(Math.floor(fx), nx - 2);
    const j = Math.min(Math.floor(fy), ny - 2);
    const tx = fx - i, ty = fy - j;
    const s = h(i, j) * (1 - tx) + h(i + 1, j) * tx;
    const n = h(i, j + 1) * (1 - tx) + h(i + 1, j + 1) * tx;
    const k = j * nx + i;
    return s * (1 - ty) + n * ty + (slot[k] < 0 ? 0 : detail(k, tx * FINE, ty * FINE));
  }

  return { nx, ny, step, x0, y0, min, max, at, rockCells: rocks.cells, isRock: (k) => slot[k] >= 0 };
}
