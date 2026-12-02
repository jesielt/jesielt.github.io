// Low grass tufts in patches, only within CONFIG.grass.radius of the eye: one instanced mesh (one
// draw call), laid out again each time the eye moves a few metres. Placement is seeded per cell, so
// tufts stay put. Normals point up, so tufts take the ground's light; the tips sway in the breeze.
const GRASS_MAX = Math.ceil(Math.PI * (CONFIG.grass.radius / CONFIG.grass.cell) ** 2);

function buildTuftGeo() {
  const pos = [], col = [];
  const base = new THREE.Color('#78ad40'), tip = new THREE.Color('#bdd666');
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + 0.4 * Math.sin(i * 2.3);
    const r = 0.05, w = 0.055, lean = 0.2 + 0.15 * ((i * 7) % 3) / 2;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    const h = 0.7 + 0.3 * ((i * 5) % 4) / 3; // blades of different heights; proto height ~1
    pos.push(cx - sx, 0, cz - sz, cx + sx, 0, cz + sz, cx + Math.cos(a) * lean, h, cz + Math.sin(a) * lean);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

const grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
grassMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float time;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 root = ( instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
      float sway = sin( time * 1.8 + root.x * 0.35 + root.z * 0.27 ) + 0.5 * sin( time * 3.1 + root.x * 1.3 );
      transformed.xz += vec2( 0.1, 0.05 ) * sway * position.y * position.y;`);
  // Back faces keep the upward normal instead of flipping it (they would light as if facing down).
  sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
    THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
};

const grass = new THREE.InstancedMesh(buildTuftGeo(), grassMat, GRASS_MAX);
grass.count = 0;
grass.frustumCulled = false;
scene.add(grass);
const grassAt = { x: Infinity, z: Infinity, t: 0 };

const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gp = new THREE.Vector3(), _gs = new THREE.Vector3();
const _gc = new THREE.Color(), _gUp = new THREE.Vector3(0, 1, 0);

// Grass ground at (x, z): inland of the sand and dry strip, gentle slope, below the rocky peaks.
function grassyAt(isl, x, z) {
  const h = probeIsland(isl, x, z);
  if (probe.s < probe.e + 4 || h < 0.5 || (isl.mountainH > 0 && h > isl.mountainH * 0.7)) return false;
  const gx = islandHeight(isl, x + 1, z) - h, gz = islandHeight(isl, x, z + 1) - h;
  return gx * gx + gz * gz < 0.5;
}

function layOutGrass(ex, ez) {
  const G = CONFIG.grass, c = G.cell, R = G.radius, n0 = Math.ceil(R / c);
  const ix0 = Math.floor(ex / c), iz0 = Math.floor(ez / c);
  let n = 0;
  for (let dz = -n0; dz <= n0; dz++) {
    for (let dx = -n0; dx <= n0; dx++) {
      const ix = ix0 + dx, iz = iz0 + dz;
      const h0 = hash3(ix, iz, 0x6a55 ^ WORLD_SEED);
      const r1 = (h0 & 0xffff) / 65536, r2 = (h0 >>> 16) / 65536;
      const x = (ix + r1) * c, z = (iz + r2) * c;
      const d = Math.hypot(x - ex, z - ez);
      if (d > R) continue;
      const isl = islandAt(x, z);
      if (!isl || !isl.terrainPos) continue;
      // Patches from noise; a thin scatter elsewhere keeps open ground from looking bare.
      const patch = smooth01(-0.15, 0.35, fbm2(x / G.pocket, z / G.pocket, isl.salt + 21));
      const r3 = (hash3(ix, iz, 0x91c3) & 0xffff) / 65536;
      if (r3 > 0.12 + 0.88 * patch) continue;
      if (!grassyAt(isl, x, z) || n >= GRASS_MAX) continue;
      const r4 = (hash3(iz, ix, 0x2f7) & 0xffff) / 65536;
      const edge = smooth01(R, R - 8, d); // shrinks toward the rim instead of popping
      const hgt = (G.heightMin + (G.heightMax - G.heightMin) * Math.min(1, 0.35 * patch + 0.65 * r4 * patch + 0.2 * r4)) * edge;
      if (hgt < 0.03) continue;
      _gq.setFromAxisAngle(_gUp, r1 * 40);
      _gm.compose(_gp.set(x, surfaceHeight(x, z) - 0.02, z), _gq, _gs.set(hgt * (1 + 0.5 * r2), hgt, hgt * (1 + 0.5 * r2))); // spread follows height
      grass.setMatrixAt(n, _gm);
      grass.setColorAt(n, _gc.setScalar(0.85 + 0.25 * r3));
      n++;
    }
  }
  grass.count = n;
  grass.instanceMatrix.needsUpdate = true;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
}

function updateGrass(eye) {
  const G = CONFIG.grass, now = oceanUniforms.time.value;
  if (Math.hypot(eye.x - grassAt.x, eye.z - grassAt.z) < G.rebuildStep || now - grassAt.t < 0.25) return;
  grassAt.x = eye.x;
  grassAt.z = eye.z;
  grassAt.t = now;
  layOutGrass(eye.x, eye.z);
}
