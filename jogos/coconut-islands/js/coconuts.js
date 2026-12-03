// Loose coconuts: oval nuts that roll, wobble and float. Physics adapted from Namek (esferas.js)
// to an ellipsoid: the centre height follows the support of the long axis, so rolling end over
// end bumps and veers, and the nut drifts toward rolling on its side.
// State lives on isl.coconuts and survives the island being unloaded while its cell stays registered.
const NUT_AXIS = new THREE.Vector3(0, 0, 1); // long axis, local
// Vertex colours: white takes the per-nut tint; faces marked `raw` keep their own colour (the stem scar).
const nutMat = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true });
nutMat.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float raw;')
    .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz = mix(vColor.xyz, color.xyz, raw);');
};
let nutGeo = null;
const awakeNuts = new Set();

function ensureNutGeo() {
  if (nutGeo) return;
  const C = CONFIG.coconut;
  const g = new THREE.SphereGeometry(1, 10, 7);
  g.rotateX(Math.PI / 2); // poles on the long axis (z); +z is the stem end
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), taper = z > 0 ? 1 - 0.12 * z * z : 1; // stem end slightly narrower
    p.setXYZ(i, p.getX(i) * C.radius * taper, p.getY(i) * C.radius * taper, z * C.length);
  }
  // Stem end: a straw-coloured calyx of alternating light and dark sepals, ringed by a darker band.
  const f = g.toNonIndexed(), fp = f.attributes.position, n = fp.count;
  const col = new Float32Array(n * 3), raw = new Float32Array(n);
  const straw = new THREE.Color('#cdb274'), husk = new THREE.Color('#7b5c30');
  for (let t = 0; t < n; t += 3) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += fp.getX(t + k); cy += fp.getY(t + k); cz += fp.getZ(t + k); }
    const h = cz / 3 / C.length, seg = Math.floor((Math.atan2(cy, cx) / (Math.PI * 2) + 1) * 10) % 2;
    let c = null, r = 0, shade = 1;
    if (h > 0.88) { c = seg ? straw : husk; r = 1; } // calyx
    else if (h > 0.6) shade = 0.78; // band around it
    for (let k = 0; k < 3; k++) {
      const i = t + k;
      if (c) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      else col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = shade;
      raw[i] = r;
    }
  }
  f.setAttribute('color', new THREE.BufferAttribute(col, 3));
  f.setAttribute('raw', new THREE.BufferAttribute(raw, 1));
  f.computeVertexNormals();
  nutGeo = f;
}

// Height of the centre above flat ground for a nut whose long axis has vertical component u.
function nutSupport(u) {
  const C = CONFIG.coconut;
  return Math.sqrt(C.radius * C.radius * (1 - u * u) + C.length * C.length * u * u);
}

const _nm = new THREE.Matrix4(), _nq = new THREE.Quaternion(), _ns = new THREE.Vector3(1, 1, 1);
const _nl = new THREE.Vector3(), _na = new THREE.Vector3(), _nd = new THREE.Vector3();
const NUT_COLORS = ['#6f9a2e', '#7da637', '#5f8c2a', '#86a83c', '#6f8a2e', '#8d6a3c', '#7a5a33']; // mostly green, some dry

function seedCoconuts(isl) {
  const C = CONFIG.coconut;
  const rng = makeRng(hash3(isl.ix, isl.iz, 0xc0c0 ^ WORLD_SEED));
  isl.coconuts = [];
  for (const s of isl.nutSpots || []) {
    let n = 0;
    for (let r = rng(), acc = C.perTree[0]; r > acc && n < 3; acc += C.perTree[++n]);
    for (let i = 0; i < n; i++) {
      // Under the crown: bent trees drop nuts toward their lean.
      const a = rng() * Math.PI * 2, d = 0.4 + 2.2 * rng(), off = s.lean * (1 + 2.5 * rng());
      let x = s.x + Math.cos(a) * d + s.ox * off, z = s.z + Math.sin(a) * d + s.oz * off;
      forTrunksNear(isl, x, z, t => { // keeps nuts outside trunks
        const dx = x - t.x, dz = z - t.z, dd = Math.hypot(dx, dz), min = t.r + C.radius * 1.5;
        if (dd < min) { const k = dd > 1e-4 ? min / dd : 0; x = dd > 1e-4 ? t.x + dx * k : t.x + min; z = dd > 1e-4 ? t.z + dz * k : z; }
      });
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * Math.PI * 2, 0));
      const c = new THREE.Color(NUT_COLORS[Math.floor(rng() * NUT_COLORS.length)]).multiplyScalar(0.9 + 0.2 * rng());
      isl.coconuts.push({
        isl, pos: new THREE.Vector3(x, Math.max(0, surfaceHeight(x, z)) + C.radius, z), vel: new THREE.Vector3(),
        q, c, mesh: null, idx: 0, key: '', heard: 0, floating: false,
      });
    }
  }
}

function nutKey(x, z) {
  const T = CONFIG.coconut.tile;
  return `${Math.floor(x / T)},${Math.floor(z / T)}`;
}

// Instanced tiles of the island's nuts; also rebuilds the lookup grid.
function buildIslandCoconuts(isl) {
  ensureNutGeo();
  if (!isl.coconuts) seedCoconuts(isl);
  isl.nutGrid = new Map();
  const tiles = new Map();
  for (const n of isl.coconuts) {
    n.key = nutKey(n.pos.x, n.pos.z);
    if (!isl.nutGrid.has(n.key)) isl.nutGrid.set(n.key, []);
    isl.nutGrid.get(n.key).push(n);
    if (!tiles.has(n.key)) tiles.set(n.key, []);
    tiles.get(n.key).push(n);
  }
  const g = new THREE.Group();
  for (const list of tiles.values()) {
    const mesh = new THREE.InstancedMesh(nutGeo, nutMat, list.length);
    let sx = 0, sz = 0;
    list.forEach((n, i) => {
      n.mesh = mesh;
      n.idx = i;
      mesh.setColorAt(i, n.c);
      placeNut(n);
      sx += n.pos.x; sz += n.pos.z;
    });
    mesh.frustumCulled = false; // nuts roll out of the initial bounds
    mesh.castShadow = true;
    const tg = new THREE.Group();
    tg.add(mesh);
    tg.userData = { x: sx / list.length, z: sz / list.length, reach: CONFIG.coconut.drawDist };
    isl.tiles.push(tg);
    g.add(tg);
  }
  return g;
}

function placeNut(n) {
  _nl.copy(NUT_AXIS).applyQuaternion(n.q);
  if (!n.floating) {
    const g = surfaceHeight(n.pos.x, n.pos.z), h = g + nutSupport(_nl.y);
    if (n.pos.y < h) n.pos.y = h;
  }
  _nm.compose(n.pos, n.q, _ns);
  n.mesh.setMatrixAt(n.idx, _nm);
  n.mesh.instanceMatrix.needsUpdate = true;
}

// Nuts near (x, z) on the island there.
function nutsNear(isl, x, z, out) {
  if (!isl || !isl.nutGrid) return out;
  const T = CONFIG.coconut.tile, cx = Math.floor(x / T), cz = Math.floor(z / T);
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const list = isl.nutGrid.get(`${cx + dx},${cz + dz}`);
    if (list) for (const n of list) out.push(n);
  }
  return out;
}

function wakeNut(n) {
  awakeNuts.add(n);
}

// Body pushing nuts: the walker or the jet ski hull.
// Contact is tested along the body's path this frame (from px, pz), so fast runs cannot skip a nut.
function kickNuts(list, px, pz, bx, bz, by, radius, vx, vz) {
  const C = CONFIG.coconut, sx = bx - px, sz = bz - pz, len2 = sx * sx + sz * sz;
  for (const n of list) {
    if (n.pos.y > by + 1.2 || n.pos.y < by - 0.6) continue;
    const u = len2 > 1e-8 ? Math.max(0, Math.min(1, ((n.pos.x - px) * sx + (n.pos.z - pz) * sz) / len2)) : 1;
    const cx = px + sx * u, cz = pz + sz * u;
    const dx = n.pos.x - cx, dz = n.pos.z - cz, d = Math.hypot(dx, dz), min = radius + C.radius;
    if (d >= min) continue;
    const lv = Math.hypot(vx, vz);
    const nx = d > 1e-4 ? dx / d : (lv > 1e-4 ? vx / lv : 1), nz = d > 1e-4 ? dz / d : (lv > 1e-4 ? vz / lv : 0);
    n.pos.x = cx + nx * min;
    n.pos.z = cz + nz * min;
    const approach = (vx - n.vel.x) * nx + (vz - n.vel.z) * nz;
    if (approach > 0) {
      n.vel.x += nx * approach * C.kick;
      n.vel.z += nz * approach * C.kick;
      if (!n.floating) n.vel.y += approach * C.kickLift;
      nutThud(n, approach);
    }
    wakeNut(n);
  }
}

function stepNut(n, dt) {
  const C = CONFIG.coconut, p = n.pos, v = n.vel;
  _nl.copy(NUT_AXIS).applyQuaternion(n.q);
  const g = surfaceHeight(p.x, p.z);

  if (g + nutSupport(_nl.y) < 0.02 && p.y < 0.1) {
    // Floats low in the water and drifts to a stop.
    if (!n.floating && v.y < -1) nutThud(n, -v.y * 0.4);
    n.floating = true;
    v.y = 0;
    p.y = smoothTo(p.y, -0.04 + 0.03 * Math.sin(oceanUniforms.time.value * 1.3 + p.x), 4, dt);
    v.x *= Math.exp(-0.9 * dt);
    v.z *= Math.exp(-0.9 * dt);
    p.x += v.x * dt;
    p.z += v.z * dt;
  } else {
    n.floating = false;
    v.y -= C.gravity * dt;
    p.addScaledVector(v, dt);
    const gn = surfaceHeight(p.x, p.z), h = gn + nutSupport(_nl.y);
    if (p.y <= h) {
      p.y = h;
      if (v.y < -2) { nutThud(n, -v.y * 0.5); v.y = -v.y * 0.25; } else v.y = Math.max(0, v.y);
      // Downhill pull and rolling loss; sand and grass both drag.
      const e = 0.5;
      const gx = (surfaceHeight(p.x + e, p.z) - surfaceHeight(p.x - e, p.z)) / (2 * e);
      const gz = (surfaceHeight(p.x, p.z + e) - surfaceHeight(p.x, p.z - e)) / (2 * e);
      const k = 0.7 * C.gravity / (1 + gx * gx + gz * gz);
      v.x -= gx * k * dt;
      v.z -= gz * k * dt;
      const vh = Math.hypot(v.x, v.z);
      if (vh > 1e-4) {
        _nd.set(v.x / vh, 0, v.z / vh);
        _na.set(_nd.z, 0, -_nd.x); // rolling axis
        const along = _nl.dot(_nd), side = _nl.dot(_na);
        const tumble = along * along; // 0 rolling on its side, 1 end over end
        const loss = 0.8 + 1.6 * tumble;
        const nv = Math.max(0, vh - (0.35 + 0.25 * tumble) * dt) * Math.exp(-loss * dt);
        // An egg rolling off its side veers and turns its long axis toward the rolling axis.
        const turn = 2 * along * side;
        const veer = 0.9 * turn * Math.min(1, vh) * dt;
        const c = Math.cos(veer), s = Math.sin(veer);
        const dx = _nd.x * c + _nd.z * s, dz = -_nd.x * s + _nd.z * c;
        v.x = dx * nv;
        v.z = dz * nv;
        _nq.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, 1.5 * turn * Math.min(2, vh) * dt);
        n.q.premultiply(_nq);
        _nq.setFromAxisAngle(_na, (vh * dt) / nutSupport(_nl.y));
        n.q.premultiply(_nq);
      }
    }
  }

  // Trunks bounce the nut back.
  forTrunksNear(n.isl, p.x, p.z, t => {
    const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), min = t.r + C.radius;
    if (d >= min || d < 1e-4) return;
    const nx = dx / d, nz = dz / d;
    p.x = t.x + nx * min;
    p.z = t.z + nz * min;
    const into = v.x * nx + v.z * nz;
    if (into < 0) { v.x -= 1.5 * into * nx; v.z -= 1.5 * into * nz; nutThud(n, -into); }
  });

  // Sleeps once slow on gentle ground (the oval shape holds it on mild slopes) or after 2 s of creeping.
  const vh = Math.hypot(v.x, v.z);
  n.slow = vh < 0.2 && Math.abs(v.y) < 0.3 ? (n.slow || 0) + dt : 0;
  if (n.slow > 0) {
    const e = 0.5;
    const slope = Math.hypot(surfaceHeight(p.x + e, p.z) - surfaceHeight(p.x - e, p.z),
      surfaceHeight(p.x, p.z + e) - surfaceHeight(p.x, p.z - e)) / (2 * e);
    if (n.slow > 2 || (vh < 0.06 && (n.floating || slope < 0.3))) {
      n.slow = 0;
      v.set(0, 0, 0);
      settleNut(n);
      awakeNuts.delete(n);
    }
  }
  rehomeNut(n);
  placeNut(n);
}

// Lays the long axis flat.
function settleNut(n) {
  _nl.copy(NUT_AXIS).applyQuaternion(n.q);
  if (Math.abs(_nl.y) > 0.02) {
    _na.set(_nl.x, 0, _nl.z);
    if (_na.lengthSq() < 1e-6) _na.set(1, 0, 0);
    _nq.setFromUnitVectors(_nl, _na.normalize());
    n.q.premultiply(_nq);
  }
  rehomeNut(n);
}

// Moves the nut to the lookup tile under it, so kicks find it wherever it rolled.
function rehomeNut(n) {
  const key = nutKey(n.pos.x, n.pos.z), grid = n.isl.nutGrid;
  if (key === n.key || !grid) return;
  const old = grid.get(n.key);
  const i = old ? old.indexOf(n) : -1;
  if (i >= 0) old.splice(i, 1);
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push(n);
  n.key = key;
}

// Touching nuts push apart and share momentum along the contact.
function separateNuts(list) {
  const min = CONFIG.coconut.radius * 2.2;
  for (let a = 0; a < list.length; a++) {
    for (let b = a + 1; b < list.length; b++) {
      const na = list[a], nb = list[b];
      _nd.subVectors(na.pos, nb.pos);
      const d = _nd.length();
      if (d >= min) continue;
      if (d < 1e-4) _nd.set(1, 0, 0); else _nd.divideScalar(d);
      const over = (min - d) / 2;
      na.pos.addScaledVector(_nd, over);
      nb.pos.addScaledVector(_nd, -over);
      const approach = na.vel.dot(_nd) - nb.vel.dot(_nd);
      if (approach < 0) {
        na.vel.addScaledVector(_nd, -approach * 0.7);
        nb.vel.addScaledVector(_nd, approach * 0.7);
        nutThud(na, -approach * 0.7);
      }
      wakeNut(na);
      wakeNut(nb);
    }
  }
}

const _near = [];
const _kickFrom = { x: NaN, z: NaN, foot: false }; // body position last frame
function updateCoconuts(dt) {
  const C = CONFIG.coconut;
  _near.length = 0;
  const foot = player.onFoot, p = foot ? player.pos : jetski.group.position;
  // A jump (teleport, boarding) restarts the path.
  if (foot !== _kickFrom.foot || !(Math.hypot(p.x - _kickFrom.x, p.z - _kickFrom.z) < 30)) { _kickFrom.x = p.x; _kickFrom.z = p.z; }
  nutsNear(islandAt(p.x, p.z), p.x, p.z, _near);
  if (foot) kickNuts(_near, _kickFrom.x, _kickFrom.z, p.x, p.z, p.y, C.kickRadius, player.vel.x, player.vel.z);
  else kickNuts(_near, _kickFrom.x, _kickFrom.z, p.x, p.z, p.y, 0.9, jetski.vel.x, jetski.vel.z);
  _kickFrom.x = p.x; _kickFrom.z = p.z; _kickFrom.foot = foot;
  for (const n of awakeNuts) {
    if (!n.mesh || !n.isl.group) { awakeNuts.delete(n); continue; }
    if (!_near.includes(n)) _near.push(n);
  }
  const live = _near.filter(n => awakeNuts.has(n) || n.pos.distanceToSquared(player.onFoot ? player.pos : jetski.group.position) < C.simDist * C.simDist);
  separateNuts(live);
  const h = Math.min(dt, 1 / 30) / 2; // two substeps keep kicks from tunnelling
  for (const n of awakeNuts) { stepNut(n, h); if (awakeNuts.has(n)) stepNut(n, h); }
}

// Dull, muffled knock: a falling sine thump plus a short low-passed noise tap.
function nutThud(n, strength) {
  if (!audio || audio.ctx.state !== 'running' || strength < 0.25) return;
  const ctx = audio.ctx, t = ctx.currentTime;
  if (t - n.heard < 0.12) return;
  n.heard = t;
  const ear = eyePosition(), d = ear.distanceTo(n.pos);
  const vol = Math.min(1, strength / 4) * 0.35 / (1 + d * d / 25);
  if (vol < 0.004) return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(vol, t);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  out.connect(audio.out);
  const o = ctx.createOscillator();
  o.type = 'sine';
  const f = (n.floating ? 140 : 190) * (0.9 + 0.2 * Math.random());
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.12);
  o.connect(out);
  o.start(t);
  o.stop(t + 0.18);
  if (!audio.nutNoise) {
    const len = Math.floor(ctx.sampleRate * 0.1), buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d0 = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d0[i] = (Math.random() * 2 - 1) * (1 - i / len);
    audio.nutNoise = buf;
  }
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), ng = ctx.createGain();
  src.buffer = audio.nutNoise;
  lp.type = 'lowpass';
  lp.frequency.value = n.floating ? 500 : 900;
  ng.gain.value = 0.5;
  src.connect(lp).connect(ng).connect(out);
  src.start(t);
}
