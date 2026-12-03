// Low-poly four-sided dome tent: square base, walls leaning in to a rounded top, yellow fly,
// grey bathtub floor, arched doorway on the front (+z) with rolled flaps, folded sleeping bag,
// two crossing poles and corner stakes with guy lines.
const TENT_MODEL = {
  half: 1.6,        // m, half the base side
  height: 2.05,     // m
  tub: 0.15,        // fraction of the height that is grey floor wall
  fly: 0.6,         // fraction of the height from which the wall is yellow
  doorTop: 0.75,    // fraction of the height
  doorHalf: 0.62,   // m, half the doorway width at its foot
  rings: [0, 0.15, 0.32, 0.48, 0.6, 0.7, 0.75, 0.86, 0.94, 1], // height fractions of the wall rings
  side: 4,          // quads per wall side
};

const tentModelMats = {
  wall: new THREE.MeshLambertMaterial({ color: '#f07a1a', flatShading: true }),
  fly: new THREE.MeshLambertMaterial({ color: '#f07a1a', flatShading: true }),
  tub: new THREE.MeshLambertMaterial({ color: '#45484d', flatShading: true }),
  // Orange fabric in shade; the emissive part keeps it from going black by day (scaled in updateTent).
  inside: new THREE.MeshLambertMaterial({ color: '#d8692a', emissive: '#5e2412', side: THREE.BackSide, flatShading: true }),
  floor: new THREE.MeshLambertMaterial({ color: '#4d5056' }), // same fabric as the grey bathtub skirt
  bag: new THREE.MeshLambertMaterial({ color: '#8a5230', flatShading: true }),
  bagTop: new THREE.MeshLambertMaterial({ color: '#a0643c', flatShading: true }),
  pole: new THREE.MeshLambertMaterial({ color: '#aab3bd' }),
  stake: new THREE.MeshLambertMaterial({ color: '#3d4045' }),
  ring: new THREE.MeshLambertMaterial({ color: '#e8561c' }),
  line: new THREE.LineBasicMaterial({ color: '#4fa3dc' }),
};

// Half-width fraction of the ring at height fraction f: walls lean in, the top rounds off.
const tentShrink = f => (1 - 0.38 * f) * Math.sqrt(1 - Math.pow(f, 4));

// Point on the wall: ring height fraction f, perimeter side 0..3 (front, right, back, left), u in -1..1.
function tentWallPoint(f, side, u, out = new THREE.Vector3()) {
  const s = TENT_MODEL.half * tentShrink(f), y = f * TENT_MODEL.height;
  if (side === 0) return out.set(u * s, y, s);
  if (side === 1) return out.set(s, y, -u * s);
  if (side === 2) return out.set(-u * s, y, -s);
  return out.set(-s, y, u * s);
}

// Doorway half-width as a fraction of the front ring at f (0 outside the doorway rows).
function tentDoorEdge(f) {
  const T = TENT_MODEL;
  if (f < T.tub || f > T.doorTop) return 0;
  const k = (f - T.tub) / (T.doorTop - T.tub);
  return T.doorHalf * Math.sqrt(Math.max(0, 1 - k * k)) / (T.half * tentShrink(f));
}

function buildTentShell() {
  const T = TENT_MODEL, R = T.rings, buckets = { wall: [], fly: [], tub: [] }, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();
  const quad = (list, f0, f1, side, u0a, u1a, u0b, u1b) => {
    // Bottom edge u0a..u1a at f0, top edge u0b..u1b at f1; counter-clockwise seen from outside.
    tentWallPoint(f0, side, u0a, A); tentWallPoint(f0, side, u1a, B);
    tentWallPoint(f1, side, u1b, C); tentWallPoint(f1, side, u0b, D);
    list.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, A.x, A.y, A.z, C.x, C.y, C.z, D.x, D.y, D.z);
  };
  for (let j = 0; j < R.length - 1; j++) {
    const f0 = R[j], f1 = R[j + 1];
    const list = f0 < T.tub ? buckets.tub : f0 >= T.fly ? buckets.fly : buckets.wall;
    for (let side = 0; side < 4; side++) {
      const e0 = side === 0 ? tentDoorEdge(f0) : 0, e1 = side === 0 ? tentDoorEdge(f1) : 0;
      if (side === 0 && f0 >= T.tub && f0 < T.doorTop) {
        // Doorway row: one piece each side, inner edges on the arch.
        for (let i = 0; i < 2; i++) {
          const a = i / 2, b = (i + 1) / 2;
          quad(list, f0, f1, 0, -1 + (1 - e0) * a, -1 + (1 - e0) * b, -1 + (1 - e1) * a, -1 + (1 - e1) * b);
          quad(list, f0, f1, 0, e0 + (1 - e0) * a, e0 + (1 - e0) * b, e1 + (1 - e1) * a, e1 + (1 - e1) * b);
        }
        continue;
      }
      for (let i = 0; i < T.side; i++) {
        const u0 = -1 + 2 * i / T.side, u1 = -1 + 2 * (i + 1) / T.side;
        quad(list, f0, f1, side, u0, u1, u0, u1);
      }
    }
  }
  const g = new THREE.Group();
  for (const [k, v] of Object.entries(buckets)) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, tentModelMats[k]), new THREE.Mesh(geo, tentModelMats.inside));
  }
  return g;
}

// Cylinder from a to b.
function rodBetween(a, b, r0, r1, mat) {
  const len = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 6), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// `drop`: m from the floor down to the lowest ground under the tent; `groundAt(x, z)`: local ground height.
function buildTentMesh(drop, groundAt) {
  const T = TENT_MODEL, M = tentModelMats, H = T.height, g = buildTentShell();
  // Skirt from the floor edge down into the ground.
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(T.half * 2, drop + 0.1, T.half * 2), M.tub);
  skirt.position.y = -(drop + 0.1) / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(T.half * 1.96, T.half * 1.96).rotateX(-Math.PI / 2), M.floor);
  floor.position.y = 0.02;
  g.add(skirt, floor);

  // Folded sleeping bag: two flattened rounded volumes stacked, toward the back.
  const bag = (w, d, mat, y, z) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(d / 2, w - d, 2, 8).rotateZ(Math.PI / 2), mat);
    m.scale.set(1, 0.42, 1);
    m.position.set(0, y, z);
    return m;
  };
  g.add(bag(1.25, 0.75, M.bag, 0.1, -0.45), bag(1.05, 0.62, M.bagTop, 0.25, -0.5));

  // Rolled door flaps along both sides of the arch.
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), fl = T.tub + 0.02, fh = T.doorTop - 0.12;
  for (const s of [-1, 1]) {
    tentWallPoint(fl, 0, s * (tentDoorEdge(fl) + 0.07), P).z += 0.06;
    tentWallPoint(fh, 0, s * (tentDoorEdge(fh) + 0.07), Q).z += 0.06;
    g.add(rodBetween(P.clone(), Q.clone(), 0.085, 0.05, M.fly));
  }

  // Poles corner to opposite corner over the top; stakes and guy lines at the corners.
  const corners = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
  for (let p = 0; p < 2; p++) {
    const [ax, az] = corners[p * 2], pts = [];
    for (let i = 0; i <= 20; i++) {
      const v = -1 + 2 * i / 20, f = 1 - Math.abs(v), s = T.half * tentShrink(f) * 1.03 * Math.sign(v || 1);
      pts.push(new THREE.Vector3(ax * s, f * H + 0.03, az * s));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 5), M.pole));
  }
  for (const [cx, cz] of corners) {
    const sx = cx * T.half * 1.15, sz = cz * T.half * 1.15, gy = groundAt(sx, sz);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.12, 5), M.stake);
    stake.position.set(sx, gy + 0.04, sz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 5, 10), M.ring);
    ring.position.set(sx, gy + 0.15, sz);
    ring.rotation.y = Math.atan2(cx, cz) + Math.PI / 2;
    const f = 0.32, s = T.half * tentShrink(f) * 1.03;
    g.add(stake, ring, new THREE.Line(new THREE.BufferGeometry().setFromPoints(
      [new THREE.Vector3(cx * s, f * H, cz * s), new THREE.Vector3(sx, gy + 0.12, sz)]), M.line));
  }
  return g;
}
