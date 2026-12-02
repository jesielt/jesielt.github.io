// Seabed: a grid patch around the swimmer, only built while swimming (from above the sea is opaque).
// Island slopes and rocks come from surfaceHeight; the open-sea floor undulates around -38 m.

function openFloor(x, z) {
  return -38 + 5 * fbm2(x / 220, z / 220, 0x5eab) + 1.2 * noise2(x / 30, z / 30, 0x5eac);
}

function seabedHeight(x, z) {
  return Math.max(surfaceHeight(x, z), openFloor(x, z));
}

const BED = (() => {
  const S = CONFIG.seabed, n = Math.round(2 * S.radius / S.step) + 1;
  const geo = new THREE.PlaneGeometry(2 * S.radius, 2 * S.radius, n - 1, n - 1);
  geo.rotateX(-Math.PI / 2);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const col = {};
  for (const k of ['bedSand', 'bedSandDeep', 'bedDeep', 'bedGrass', 'bedRock']) col[k] = new THREE.Color(CONFIG.colors[k]);
  return { mesh, geo, n, col, x: NaN, z: NaN };
})();

const _bc = new THREE.Color();

// Seabed tint: white sand shallow, greyer with depth, seagrass meadows mid-depth, rock off cliffs.
function seabedColor(x, z, h, out) {
  const C = BED.col, depth = -h;
  out.copy(C.bedSand).lerp(C.bedSandDeep, smooth01(2, 14, depth)).lerp(C.bedDeep, smooth01(14, 34, depth));
  const meadow = smooth01(0.05, 0.35, fbm2(x / 45, z / 45, 0x5ea9)) * smooth01(1.2, 3, depth) * (1 - smooth01(12, 20, depth));
  out.lerp(C.bedGrass, meadow * 0.8);
  const isl = islandAt(x, z);
  if (isl) {
    probeIsland(isl, x, z);
    const cliff = Math.max(0, 1 - probe.b - probe.u) * smooth01(-70, -10, probe.s);
    out.lerp(C.bedRock, cliff * 0.75);
  }
  out.multiplyScalar(0.92 + 0.16 * (noise2(x / 3, z / 3, 0x5ead) * 0.5 + 0.5));
  return out;
}

// Lays the grid out around (cx, cz), snapped to the rebuild step so the faces stay put.
function buildSeabed(cx, cz) {
  const S = CONFIG.seabed;
  const ox = Math.round(cx / S.rebuild) * S.rebuild, oz = Math.round(cz / S.rebuild) * S.rebuild;
  if (ox === BED.x && oz === BED.z) return false;
  BED.x = ox; BED.z = oz;
  const pos = BED.geo.attributes.position, col = BED.geo.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const x = ox + pos.getX(i), z = oz + pos.getZ(i);
    const h = seabedHeight(x, z);
    // Sinks under the shore terrain so the two never fight.
    pos.setY(i, h - 0.12 - 0.4 * smooth01(-3, 0, h));
    seabedColor(x, z, h, _bc);
    col.setXYZ(i, _bc.r, _bc.g, _bc.b);
  }
  BED.mesh.position.set(ox, 0, oz);
  pos.needsUpdate = true;
  col.needsUpdate = true;
  BED.geo.computeVertexNormals();
  return true;
}

function updateSeabed(active, at) {
  BED.mesh.visible = active;
  if (!active) { BED.x = NaN; return false; }
  return buildSeabed(at.x, at.z);
}
