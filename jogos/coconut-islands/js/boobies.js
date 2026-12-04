// Brown boobies on tall cliffs. Seeded colonies of ground nests on the cliff top; the birds sit by
// them, fly off when the walker comes close, and now and then fly out to sea, plunge-dive from high
// up, surface, float a while (swallowing the catch) and come back. Honking calls. Only colonies near
// the eye are simulated.

const BOOBY = {
  max: 220,           // birds at once (a booby island keeps ~15 colonies awake)
  wake: 400,          // m from the eye to a colony: colonies show from a jet ski passing offshore
  sleep: 460,
  // Tame like real boobies: within `scare` (m, tame and wary islands) the sitter stays on the eggs,
  // turns to stare and honks; its partner makes a short hop and circles back.
  scare: [1.2, 2],
  hop: [3, 6],        // s circling after a hop
  hopRadius: 5,       // m
  speed: 9,           // m/s in flight
  fish: [15, 50],     // s between fishing trips
  call: [2, 8],       // s between calls of a colony
  callDist: 80,       // m
  callVol: 0.16,
  scale: 1.6,         // model size factor (~0.7 m standing)
  launch: [6, 4],     // m out and up to the first waypoint (~34°): clears the cliff lip
  trip: [30, 90],     // m out to sea for fishing
  diveFrom: [12, 18], // m above the water where the plunge starts
  diveSpeed: 16,      // m/s
  under: [1, 2],      // s under water
  float: [2, 5],      // s afloat after surfacing, swallowing the catch
  egg: 0.2,           // chance of eggs at a nest
  nestBack: [0.5, 7], // m behind the shore line where nests go, on the rock tops
  nestTries: 8,       // spots tried per nest for a rock top
  clearance: 0.6,     // m, lowest flight above the ground away from the nest
};

// Booby ~0.45 units tall. Built along a body axis `a` (feet to crown) with `f` toward the belly:
// sitting maps a to +y and f to +z; flying lays a along +z (head first) with the belly down, the
// head turned so the bill points forward.
function buildBoobyGeo(flying) {
  const pos = [], col = [], wing = [];
  const map = !flying ? (x, a, f) => [x, a, f]
    : (x, a, f) => (a < 0.3 ? [x, -f, a - 0.18] : [x, -0.25 * f, a - 0.18 + 0.9 * f]);
  const tri = (p, q, r, k, w = 0) => {
    for (const v of [p, q, r]) { pos.push(...map(...v)); col.push(k.r, k.g, k.b); wing.push(w); }
  };
  const C = h => new THREE.Color(h);
  const white = C('#f3efe6'), brown = C('#5a3b26'), dark = C('#45301f'), bill = C('#e7d47e'),
    feet = C('#d6cb58'), iris = C('#f1e9b0'), pupil = C('#1c1712');
  // Body, neck and head: 8-sided loft. [a, radius, belly offset]
  const rings = [[0.02, 0.02, 0], [0.08, 0.075, 0.01], [0.17, 0.085, 0.015], [0.26, 0.07, 0.01], [0.32, 0.045, 0.005],
    [0.37, 0.05, 0.008], [0.42, 0.045, 0.006], [0.45, 0.012, 0]];
  const pt = (rg, k) => { const p = k / 8 * TAU; return [Math.sin(p) * rg[1], rg[0], Math.cos(p) * rg[1] + rg[2]]; };
  // White belly below the chest line, brown everywhere else.
  const shade = (a, phi) => {
    const side = Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi)));
    return a < 0.26 && side < 1.3 ? white : side > 2.4 ? dark : brown;
  };
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < 8; k++) {
      const p0 = pt(rings[i], k), p1 = pt(rings[i], k + 1), q0 = pt(rings[i + 1], k), q1 = pt(rings[i + 1], k + 1);
      const c = shade((rings[i][0] + rings[i + 1][0]) / 2, (k + 0.5) / 8 * TAU);
      tri(p0, p1, q1, c);
      tri(p0, q1, q0, c);
    }
  }
  // Bill: long cone from the face, pale yellow.
  const bt = [0, 0.396, 0.175], b0 = [-0.017, 0.41, 0.04], b1 = [0.017, 0.41, 0.04], b2 = [0, 0.383, 0.042];
  tri(b0, b1, bt, bill); tri(b1, b2, bt, bill); tri(b2, b0, bt, bill);
  // Eyes laid flat on the head facets (sector 1 and its mirror 7, between head rings 5 and 6),
  // nudged out along the facet normal so they never stand off the head.
  const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  for (const k of [1, 7]) {
    const k1 = k === 1 ? 2 : 8, p0 = pt(rings[5], k), p1 = pt(rings[5], k1), q0 = pt(rings[6], k), q1 = pt(rings[6], k1);
    const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const at = (u, v) => lerp3(lerp3(p0, p1, u), lerp3(q0, q1, u), v);
    const e1 = V(p1, p0), e2 = V(q0, p0);
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const len = Math.hypot(...n), c0 = at(0.5, 0.5);
    n = n.map(v => v / len);
    if (n[0] * c0[0] + n[2] * (c0[2] - 0.007) < 0) n = n.map(v => -v); // outward
    const on = (u, v, lift) => at(u, v).map((x, i) => x + n[i] * lift);
    tri(on(0.25, 0.3, 0.002), on(0.75, 0.3, 0.002), on(0.5, 0.85, 0.002), iris);
    tri(on(0.42, 0.42, 0.003), on(0.58, 0.42, 0.003), on(0.5, 0.65, 0.003), pupil);
  }
  // Tail: pointed wedge out the back.
  tri([-0.035, 0.08, -0.06], [0.035, 0.08, -0.06], [0, 0.0, -0.2], dark);
  for (const s of [1, -1]) {
    tri([s * 0.03, 0.005, -0.01], [s * 0.055, 0.005, 0.07], [s * 0.01, 0.005, 0.07], feet);
    // Long narrow wings, swept back at the tip.
    if (flying) {
      tri([s * 0.06, 0.25, 0], [s * 0.06, 0.15, 0], [s * 0.3, 0.19, -0.01], brown, 1);
      tri([s * 0.3, 0.19, -0.01], [s * 0.3, 0.23, -0.01], [s * 0.48, 0.15, -0.02], brown, 1);
      tri([s * 0.06, 0.25, 0], [s * 0.3, 0.19, -0.01], [s * 0.3, 0.23, -0.01], brown, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  if (flying) {
    g.setAttribute('wing', new THREE.Float32BufferAttribute(wing, 1));
    g.setAttribute('aWing', new THREE.InstancedBufferAttribute(new Float32Array(BOOBY.max * 2), 2)); // phase, beat
  }
  return g;
}

// Ground nest: a low cup of twigs, sticks crossing over its rim. With `eggs`, two pale bluish eggs
// lie in the hollow. Origin at the base centre; the base is flat at y = 0.
function buildNestGeo(eggs) {
  const pos = [], col = [];
  const tri = (p, q, r, k) => { for (const v of [p, q, r]) { pos.push(...v); col.push(k.r, k.g, k.b); } };
  const quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  const C = h => new THREE.Color(h);
  const twigs = [C('#7a5a36'), C('#957047'), C('#a8865a'), C('#86653f')], straw = C('#c2a466'), hollow = C('#5a4029'), stick = C('#5e4329');
  const N = 12;
  // Cross-section from the outer foot over the rim into the hollow: [radius, height] (m).
  const prof = [[0.36, 0], [0.34, 0.07], [0.29, 0.12], [0.22, 0.11], [0.17, 0.06], [0.0, 0.035]];
  const at = (i, k) => { const a = k / N * TAU, [r, y] = prof[i]; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let k = 0; k < N; k++) {
    for (let i = 0; i < prof.length - 1; i++) {
      const c = i >= 3 ? hollow : i === 2 ? straw : twigs[(k + i) % twigs.length];
      if (i === prof.length - 2) tri(at(i, k), at(i, k + 1), at(i + 1, 0), c);
      else quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), c);
    }
  }
  // Closed base, seen from below when the nest sits on a ledge.
  for (let k = 0; k < N; k++) tri(at(0, k + 1), at(0, k), [0, 0, 0], twigs[3]);
  // Loose sticks across the rim.
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU + 0.4, b = a + 0.9 + 0.3 * (k % 3), w = 0.012;
    const p = [Math.cos(a) * 0.33, 0.1, Math.sin(a) * 0.33], q = [Math.cos(b) * 0.3, 0.12, Math.sin(b) * 0.3];
    tri([p[0], p[1] + w, p[2]], [q[0], q[1] + w, q[2]], [q[0], q[1] - w, q[2]], stick);
    tri([p[0], p[1] + w, p[2]], [q[0], q[1] - w, q[2]], [p[0], p[1] - w, p[2]], stick);
  }
  if (eggs) {
    // Ellipsoid eggs: 3 rings of 6 between the two poles, lying on their side.
    const shell = C('#e3ebe8'), shade = C('#c9d3d0');
    for (const [ex, ez, yaw] of [[-0.04, 0.01, 0.4], [0.045, -0.02, -0.8]]) {
      const L = 0.042, R = 0.03, cy = 0.065, c = Math.cos(yaw), sn = Math.sin(yaw);
      const P = (t, a) => {
        const along = L * Math.cos(t), r = R * Math.sin(t) * (1 - 0.15 * Math.cos(t));
        const lx = along, ly = Math.sin(a) * r, lz = Math.cos(a) * r;
        return [ex + lx * c - lz * sn, cy + ly, ez + lx * sn + lz * c];
      };
      const T = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI];
      for (let i = 0; i < T.length - 1; i++) {
        for (let k = 0; k < 6; k++) {
          const a0 = k / 6 * TAU, a1 = (k + 1) / 6 * TAU, kk = Math.sin((k + 0.5) / 6 * TAU) > 0 ? shell : shade;
          tri(P(T[i], a0), P(T[i + 1], a0), P(T[i + 1], a1), kk);
          tri(P(T[i], a0), P(T[i + 1], a1), P(T[i], a1), kk);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const boobyMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const boobyFlyMat = boobyMat.clone();
boobyFlyMat.onBeforeCompile = sh => {
  sh.uniforms.time = oceanUniforms.time;
  sh.vertexShader = 'uniform float time;\nattribute float wing;\nattribute vec2 aWing;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    transformed.y += sin( time * 9.0 + aWing.x ) * ( abs( position.x ) - 0.05 ) * 0.7 * aWing.y * wing;
  `);
};

const boobySitMesh = new THREE.InstancedMesh(buildBoobyGeo(false), boobyMat, BOOBY.max);
const boobyFlyMesh = new THREE.InstancedMesh(buildBoobyGeo(true), boobyFlyMat, BOOBY.max);
const nestMesh = new THREE.InstancedMesh(buildNestGeo(false), boobyMat, BOOBY.max);
const nestEggMesh = new THREE.InstancedMesh(buildNestGeo(true), boobyMat, BOOBY.max);

// Dry branch holding each nest, grown out of the rock behind it (nest space, before the nest scale;
// local -z points back into the rock). Seen from above it is a Y: the stem comes level from behind
// and forks under the nest. The stem is a unit-length prism stretched per nest to reach the rock.
const NEST_FORK = [0, -0.06, -0.2]; // m, fork point under the back of the nest
function buildBranchGeo(part) {
  const pos = [], col = [];
  const C = h => new THREE.Color(h), bark = [C('#8c7b66'), C('#76664f'), C('#a1917a'), C('#6a5b47')];
  // Four-sided limb from a to b, radius ra tapering to rb.
  const limb = (a, b, ra, rb) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const up = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const u = up.clone().cross(d).normalize(), v = d.clone().cross(u);
    const ring = (p, r, k) => { const t = k / 4 * TAU + 0.4; return [p[0] + (u.x * Math.cos(t) + v.x * Math.sin(t)) * r, p[1] + (u.y * Math.cos(t) + v.y * Math.sin(t)) * r, p[2] + (u.z * Math.cos(t) + v.z * Math.sin(t)) * r]; };
    for (let k = 0; k < 4; k++) {
      const c = bark[k], p0 = ring(a, ra, k), p1 = ring(a, ra, k + 1), q0 = ring(b, rb, k), q1 = ring(b, rb, k + 1);
      for (const v3 of [p0, q0, q1, p0, q1, p1]) { pos.push(...v3); col.push(c.r, c.g, c.b); }
    }
  };
  if (part === 'fork') {
    const f = NEST_FORK;
    limb(f, [-0.2, -0.02, 0.16], 0.03, 0.018);
    limb(f, [0.21, -0.02, 0.14], 0.03, 0.018);
    limb([0.08, -0.04, -0.05], [0.24, -0.03, -0.02], 0.012, 0.006); // side twig
  } else {
    limb([0, 0, 0], [0, 0, -1], 0.032, 0.04);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const nestForkMesh = new THREE.InstancedMesh(buildBranchGeo('fork'), boobyMat, BOOBY.max);
const nestTrunkMesh = new THREE.InstancedMesh(buildBranchGeo('trunk'), boobyMat, BOOBY.max);
const BOOBY_PARTS = [boobySitMesh, boobyFlyMesh, nestMesh, nestEggMesh, nestForkMesh, nestTrunkMesh];
for (const m of BOOBY_PARTS) { m.count = 0; m.frustumCulled = false; m.castShadow = true; scene.add(m); }

// Seeded colonies on the island's tall cliff runs: a few at random, or one every
// `isl.boobySpacing` metres of qualifying cliff (themed islands).
function boobyColonies(isl) {
  if (isl.boobyColonies) return isl.boobyColonies;
  const f = islandFauna(isl), list = [], P = FAUNA.booby;
  isl.boobyColonies = list;
  if (!f.boobies) return list;
  const fits = th => cliffShare(isl, th) > 0.85 && tabAt(isl.cTab, th) >= P.minCliff;
  const rng = makeRng(f.salt ^ 0x9f1f), sites = [];
  if (isl.boobySpacing) {
    for (let th = rng() * 0.01; th < TAU;) {
      if (fits(th)) sites.push(th);
      th += isl.boobySpacing * rngRange(rng, 0.75, 1.25) / tabAt(isl.rTab, th);
    }
  } else {
    const spots = [];
    for (let k = 0; k < TAB; k++) if (fits(k / TAB * TAU)) spots.push(k / TAB * TAU);
    const n = spots.length ? Math.floor(rngRange(rng, P.colonies[0], P.colonies[1] + 1)) : 0;
    for (let c = 0; c < n; c++) sites.push(spots[Math.floor(rng() * spots.length)]);
  }
  for (const th of sites) {
    const r = tabAt(isl.rTab, th);
    const count = Math.floor(rngRange(rng, P.size[0], P.size[1] + 1)), nests = [];
    for (let i = 0; i < Math.ceil(count / 2); i++) {
      // On top of the shore rocks at the cliff edge (rocks.js builds them with the island); the
      // cliff-top ground right behind the edge where no rock is found.
      const a = th + (rng() - 0.5) * 14 / r, ca = Math.cos(a), sa = Math.sin(a), edge = tabAt(isl.rTab, a);
      let d = edge - 1.5;
      for (let k = 0; k < BOOBY.nestTries; k++) {
        const t = edge - rngRange(rng, ...BOOBY.nestBack), x = isl.cx + ca * t, z = isl.cz + sa * t;
        if (rockTop(isl, x, z) > islandHeight(isl, x, z) + 0.3) { d = t; break; }
      }
      nests.push({ lip: edge - d, x: isl.cx + ca * d, z: isl.cz + sa * d, y: 0, yaw: rng() * TAU, egg: rng() < BOOBY.egg });
    }
    // Shore normal from the radius slope: off radial where the coast runs at a slant.
    const dr = (tabAt(isl.rTab, th + 0.01) - tabAt(isl.rTab, th - 0.01)) / 0.02;
    const nx = r * Math.cos(th) + dr * Math.sin(th), nz = r * Math.sin(th) - dr * Math.cos(th);
    list.push({ isl, th, sea: Math.atan2(nx, nz), x: isl.cx + Math.cos(th) * r, z: isl.cz + Math.sin(th) * r, count, nests, birds: null, callT: 0 });
  }
  return list;
}

const boobyActive = []; // active
const _boobyIsl = [];
let boobyScan = 0, boobyBirds = 0;

function wakeColony(col) {
  const out = col.sea; // yaw facing the sea
  // Highest ground under the footprint: the base may float a little, never sinks into the slope.
  for (const n of col.nests) {
    n.y = surfaceHeight(n.x, n.z);
    for (const f of [0.33, 0.66, 1]) {
      for (let k = 0; k < 16; k++) {
        const a = (k + f) / 16 * TAU, r = 0.36 * 1.3 * f; // nest base radius × instance scale
        n.y = Math.max(n.y, surfaceHeight(n.x + Math.cos(a) * r, n.z + Math.sin(a) * r));
      }
    }
    // Branch: back toward the island and down, at the slope that meets rock or ground soonest.
    const bx = -Math.sin(col.sea), bz = -Math.cos(col.sea), s = 1.3;
    const fx = n.x - bx * NEST_FORK[2] * s, fz = n.z - bz * NEST_FORK[2] * s, fy = n.y + NEST_FORK[1] * s;
    n.branchYaw = col.sea;
    n.branchPitch = 1.3;
    n.branchLen = 3;
    for (let p = 0.1; p <= 1.31; p += 0.15) {
      for (let t = 0.2; t < n.branchLen - 0.25; t += 0.1) {
        const h = Math.cos(p) * t;
        if (surfaceHeight(fx + bx * h, fz + bz * h) > fy - Math.sin(p) * t) { n.branchPitch = p; n.branchLen = t + 0.25; break; }
      }
    }
  }
  col.birds = Array.from({ length: col.count }, (_, i) => {
    // One bird of each pair sits on the nest, the other beside it.
    const n = col.nests[i % col.nests.length], a = Math.random() * TAU, d = i < col.nests.length ? 0 : 0.45 + Math.random() * 0.3;
    const x = n.x + Math.cos(a) * d, z = n.z + Math.sin(a) * d;
    const home = { x, y: d === 0 ? n.y + 0.06 : surfaceHeight(x, z), z }; // the sitter rests in the cup
    return {
      home, pos: new THREE.Vector3(home.x, home.y, home.z), vel: new THREE.Vector3(), goal: new THREE.Vector3(),
      mode: 'sit', plan: '', t: rngRange(Math.random, 2, (col.isl.boobyFish || BOOBY.fish)[1]), look: out + (Math.random() - 0.5) * 1.2,
      sea: out, ph: Math.random() * TAU, lip: n.lip, // m from the nest to the shore line
      sitter: d === 0, // keeps the nest; its partner does the fishing
    };
  });
  col.callT = rngRange(Math.random, BOOBY.call[0], BOOBY.call[1]);
  boobyBirds += col.count;
  boobyActive.push(col);
}

function scanBoobies(eye) {
  for (let i = boobyActive.length - 1; i >= 0; i--) {
    const c = boobyActive[i];
    if (!c.isl.group || Math.hypot(c.x - eye.x, c.z - eye.z) > BOOBY.sleep) {
      boobyBirds -= c.count;
      c.birds = null;
      boobyActive.splice(i, 1);
    }
  }
  for (const isl of faunaIslandsNear(eye.x, eye.z, BOOBY.wake, _boobyIsl)) {
    for (const c of boobyColonies(isl)) {
      if (c.birds || boobyBirds + c.count > BOOBY.max) continue;
      if (Math.hypot(c.x - eye.x, c.z - eye.z) < BOOBY.wake) wakeColony(c);
    }
  }
}

// Point over the sea off the colony: `dist` m out, `y` m high.
function seaPoint(b, dist, y) {
  const s = b.sea + (Math.random() - 0.5) * 0.6;
  return b.goal.set(b.home.x + Math.sin(s) * dist, y, b.home.z + Math.cos(s) * dist);
}

// Waypoint straight out to sea and above the nest: BOOBY.launch past the cliff lip, higher the
// farther the nest sits behind it (over the shore rocks).
function launchPoint(b) {
  const out = BOOBY.launch[0] + b.lip, up = BOOBY.launch[1] + 0.25 * b.lip;
  return b.goal.set(b.home.x + Math.sin(b.sea) * out, b.home.y + up, b.home.z + Math.cos(b.sea) * out);
}

// Leaves the nest seaward and climbing; the trip (`plan`) starts at the launch point.
function takeOff(b, plan) {
  b.mode = 'fly';
  b.plan = 'launch';
  b.after = plan;
  b.vel.set(Math.sin(b.sea) * 2, 2, Math.cos(b.sea) * 2);
  launchPoint(b);
}

function startTrip(b) {
  b.plan = b.after;
  if (b.plan === 'fish') seaPoint(b, rngRange(Math.random, ...BOOBY.trip), rngRange(Math.random, ...BOOBY.diveFrom));
  else seaPoint(b, rngRange(Math.random, 25, 45), b.home.y + 4);
}

// Back by the launch point, then down to the nest at the same steep angle.
function goHome(b) {
  b.mode = 'fly';
  b.plan = 'approach';
  launchPoint(b);
}

// Steers toward the goal; true on arrival.
function flyTo(b, dt, speed, reach) {
  const dx = b.goal.x - b.pos.x, dy = b.goal.y - b.pos.y, dz = b.goal.z - b.pos.z, d = Math.hypot(dx, dy, dz);
  if (d < reach) return true;
  const v = speed * Math.min(1, 0.35 + d / 6), k = 1 - Math.exp(-3 * dt);
  b.vel.x += (dx / d * v - b.vel.x) * k;
  b.vel.y += (dy / d * v - b.vel.y) * k;
  b.vel.z += (dz / d * v - b.vel.z) * k;
  b.pos.addScaledVector(b.vel, dt);
  return false;
}

// Plume of spray where a diving booby hits the water (droplets from spray.js).
function boobySplash(x, z) {
  for (let i = 0; i < 18; i++) {
    const a = Math.random() * TAU, v = 0.5 + Math.random() * 1.5;
    spawn(drops, x, 0.05, z, Math.cos(a) * v, 2 + Math.random() * 3, Math.sin(a) * v, 0.5 + Math.random() * 0.5, 0.03 + Math.random() * 0.06);
  }
}

function stepBooby(b, dt, col, foot, p, scare) {
  b.t -= dt;
  const near = foot && Math.hypot(b.home.x - p.x, b.home.z - p.z) < scare;
  switch (b.mode) {
    case 'sit':
      if (near && b.sitter) {
        b.look = smoothAngle(b.look, Math.atan2(p.x - b.pos.x, p.z - b.pos.z), 6, dt);
        if (col.callT > 0.9) col.callT = 0.3 + Math.random() * 0.6;
        break;
      }
      if (near) {
        takeOff(b, 'flee');
        if (col.callT > 1) col.callT = Math.random() * 0.4;
      } else if (b.t <= 0 && b.sitter) {
        b.t = 5 + Math.random() * 10;
      } else if (b.t <= 0) {
        if (isDaytime(gameTime.hour)) takeOff(b, 'fish');
        else b.t = rngRange(Math.random, ...(col.isl.boobyFish || BOOBY.fish));
      }
      if (Math.random() < dt * 0.3) b.look = b.sea + (Math.random() - 0.5) * 1.6;
      break;
    case 'fly':
      if (!flyTo(b, dt, BOOBY.speed, b.plan === 'home' ? 0.6 : b.plan === 'launch' || b.plan === 'approach' ? 1 : 2)) break;
      if (b.plan === 'launch') {
        startTrip(b);
      } else if (b.plan === 'fish') {
        // Plunge: wings folded, steep and fast into the water a few metres ahead.
        b.mode = 'dive';
        b.look = Math.atan2(b.vel.x, b.vel.z);
        b.goal.set(b.pos.x + Math.sin(b.look) * 5, -1.5, b.pos.z + Math.cos(b.look) * 5);
      } else if (b.plan === 'flee') {
        b.mode = 'circle';
        b.t = rngRange(Math.random, ...BOOBY.hop);
        b.centre = b.pos.clone();
      } else if (b.plan === 'approach') {
        b.plan = 'home';
        b.goal.set(b.home.x, b.home.y, b.home.z);
      } else {
        b.mode = 'sit';
        b.pos.set(b.home.x, b.home.y, b.home.z);
        b.vel.set(0, 0, 0);
        b.t = rngRange(Math.random, ...(col.isl.boobyFish || BOOBY.fish));
      }
      break;
    case 'circle': {
      const a = oceanUniforms.time.value * 0.5 + b.ph;
      b.goal.set(b.centre.x + Math.cos(a) * BOOBY.hopRadius, b.centre.y + Math.sin(a * 1.7), b.centre.z + Math.sin(a) * BOOBY.hopRadius);
      flyTo(b, dt, BOOBY.speed * 0.8, 0);
      if (b.t <= 0 && !near) goHome(b);
      break;
    }
    case 'dive':
      if (flyTo(b, dt, BOOBY.diveSpeed, 0.5) || b.pos.y < -1.2) {
        boobySplash(b.pos.x, b.pos.z);
        b.mode = 'under';
        b.t = rngRange(Math.random, ...BOOBY.under);
      }
      break;
    case 'under':
      // Brakes under water, then bobs up.
      b.vel.multiplyScalar(Math.exp(-3 * dt));
      if (b.t <= 0) b.vel.y = 1.5;
      b.pos.addScaledVector(b.vel, dt);
      if (b.t <= 0 && b.pos.y > -0.15) { b.mode = 'float'; b.t = rngRange(Math.random, ...BOOBY.float); b.vel.set(0, 0, 0); }
      break;
    case 'float':
      b.pos.y = smoothTo(b.pos.y, -0.07, 6, dt);
      if (b.t <= 0 || near) {
        goHome(b);
        b.vel.set(0, 3, 0);
      }
      break;
  }
}

// Short nasal honk: a sawtooth through a band-pass, its volume rattling ~30 times a second.
function boobyCall(pos, reps) {
  if (!audio || audio.ctx.state !== 'running') return;
  const ctx = audio.ctx, ear = eyePosition(), d = ear.distanceTo(pos);
  const vol = BOOBY.callVol / (1 + d * d / 150);
  if (vol < 0.003) return;
  for (let r = 0; r < reps; r++) {
    const t = ctx.currentTime + r * 0.55 + Math.random() * 0.1, len = 0.25 + Math.random() * 0.15, f = 210 + Math.random() * 60;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 1.1, t);
    o.frequency.linearRampToValueAtTime(f, t + len * 0.3);
    o.frequency.linearRampToValueAtTime(f * 0.85, t + len);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 2.5;
    const rattle = ctx.createGain();
    rattle.gain.value = 0.55;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.type = 'square';
    lfo.frequency.value = 25 + Math.random() * 8;
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(rattle.gain);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    env.gain.setValueAtTime(vol, t + len * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(bp).connect(rattle).connect(env).connect(audio.out);
    o.start(t); lfo.start(t);
    o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  }
}

const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(0, 0, 0, 'YXZ');
const _pts = new THREE.Vector3(), _pt2 = new THREE.Vector3();
const _ps = new THREE.Vector3().setScalar(BOOBY.scale), _pnestScale = new THREE.Vector3().setScalar(1.3), _pn = new THREE.Vector3();

function updateBoobies(dt, eye) {
  boobyScan -= dt;
  if (boobyScan <= 0) { boobyScan = 0.5; scanBoobies(eye); }
  const foot = player.onFoot, p = foot ? player.pos : jetski.group.position;
  const wingAttr = boobyFlyMesh.geometry.attributes.aWing;
  for (const m of BOOBY_PARTS) m.count = 0;
  for (const col of boobyActive) {
    const S = BOOBY.scare, scare = S[0] + (S[1] - S[0]) * col.isl.fauna.shy;
    for (const n of col.nests) {
      _pq.setFromEuler(_pe.set(0, n.yaw, 0));
      const nm = n.egg ? nestEggMesh : nestMesh;
      nm.setMatrixAt(nm.count++, _pm.compose(_pn.set(n.x, n.y, n.z), _pq, _pnestScale));
      // Branch turned to the sea (local +z), so it comes out of the rock behind the nest.
      _pq.setFromEuler(_pe.set(0, n.branchYaw, 0));
      nestForkMesh.setMatrixAt(nestForkMesh.count++, _pm.compose(_pn.set(n.x, n.y, n.z), _pq, _pnestScale));
      _pn.set(NEST_FORK[0], NEST_FORK[1], NEST_FORK[2]).multiplyScalar(_pnestScale.x).applyQuaternion(_pq).add(_pt2.set(n.x, n.y, n.z));
      _pq.setFromEuler(_pe.set(-n.branchPitch, n.branchYaw, 0)); // local -z tilted down by the pitch
      nestTrunkMesh.setMatrixAt(nestTrunkMesh.count++, _pm.compose(_pn, _pq, _pts.set(1.3, 1.3, n.branchLen)));
    }
    for (const b of col.birds) {
      stepBooby(b, dt, col, foot, p, scare);
      if (b.mode === 'fly' || b.mode === 'circle') {
        // Keeps flights above the ground; only the last metre to the nest may touch it.
        const g = surfaceHeight(b.pos.x, b.pos.z);
        const min = g + (Math.hypot(b.pos.x - b.home.x, b.pos.z - b.home.z) < 1.5 ? 0 : BOOBY.clearance);
        if (b.pos.y < min) { b.pos.y = min; if (b.vel.y < 0) b.vel.y = 0; }
      }
      if (b.mode === 'sit' || b.mode === 'float') {
        _pq.setFromEuler(_pe.set(0, b.look, 0));
        boobySitMesh.setMatrixAt(boobySitMesh.count++, _pm.compose(b.pos, _pq, _ps));
      } else {
        const h = Math.hypot(b.vel.x, b.vel.z);
        _pq.setFromEuler(_pe.set(-Math.atan2(b.vel.y, h), Math.atan2(b.vel.x, b.vel.z), 0));
        const i = boobyFlyMesh.count++;
        boobyFlyMesh.setMatrixAt(i, _pm.compose(b.pos, _pq, _ps));
        wingAttr.setXY(i, b.ph, b.mode === 'dive' ? 0.05 : b.mode === 'under' ? 0.3 : 1); // folded in the plunge
      }
    }
    col.callT -= dt;
    if (col.callT <= 0) {
      col.callT = rngRange(Math.random, BOOBY.call[0], BOOBY.call[1]);
      if (Math.hypot(col.x - eye.x, col.z - eye.z) < BOOBY.callDist) {
        const b = col.birds[Math.floor(Math.random() * col.birds.length)];
        if (b.mode !== 'under') boobyCall(b.pos, 1 + Math.floor(Math.random() * 3));
      }
    }
  }
  for (const m of BOOBY_PARTS) m.instanceMatrix.needsUpdate = true;
  wingAttr.needsUpdate = true;
}
