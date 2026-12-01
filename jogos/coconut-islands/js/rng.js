// Seeded randomness: integer hashes, a small PRNG and 2D value noise. Same seed, same world.

// Random for now; the start screen will let the player set it.
let WORLD_SEED = (Math.random() * 0x100000000) >>> 0;

function hash3(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// Mulberry32: returns a function giving floats in [0, 1).
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rngRange(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

// Lattice value in [-1, 1].
function lattice(ix, iz, salt) {
  return hash3(ix, iz, salt ^ WORLD_SEED) / 2147483648 - 1;
}

// Smooth value noise in [-1, 1], unit lattice spacing.
function noise2(x, z, salt) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);
  const a = lattice(ix, iz, salt), b = lattice(ix + 1, iz, salt);
  const c = lattice(ix, iz + 1, salt), d = lattice(ix + 1, iz + 1, salt);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

// Fractal sum, roughly [-1, 1].
function fbm2(x, z, salt, octaves = 3) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x, z, salt + i * 101) * amp;
    norm += amp;
    x *= 2.03; z *= 2.03; amp *= 0.5;
  }
  return sum / norm;
}
