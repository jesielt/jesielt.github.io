// Flag planted on an island (one per island); model, ground check, prompt and the B key.
const FLAG = {
  pole: 2.8,         // m above the sand
  sink: 0.3,         // m below it
  cloth: [1.2, 0.6], // m, width × height; 2:1 like FLAG_GRID
  gap: 0.075,        // m from the pole axis to the cloth edge
  halyard: 0.045,    // m from the pole axis to the rope
  cleat: 1.1,        // m, lower end of the rope
  ahead: 0.9,        // m in front of the feet
  waveDist: 150,     // m; farther cloths stay still
  hintTime: 4,       // s the prompt stays up
};
const flagMeshes = []; // { group, parts: [cloth], base: [Float32Array], phase }

const flagPoleMat = new THREE.MeshLambertMaterial({ color: '#f2eee4' });
const flagRopeMat = new THREE.MeshLambertMaterial({ color: '#6b6658' });

// Thin rope between two points of the flag group.
function flagRope(a, b) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, len, 4), flagRopeMat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// `d` = design string (flagdesign.js).
function addFlagMesh(x, y, z, d) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, FLAG.pole + FLAG.sink, 6), flagPoleMat);
  pole.position.y = (FLAG.pole - FLAG.sink) / 2;
  const [w, h] = FLAG.cloth;
  const top = FLAG.pole - 0.05, bottom = top - h;
  const geo = new THREE.PlaneGeometry(w, h, 8, 4).translate(w / 2 + FLAG.gap, top - h / 2, 0);
  const cloth = new THREE.Mesh(geo, flagMaterial(d));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), flagPoleMat);
  ball.position.y = FLAG.pole + 0.06;
  const V = (x, y) => new THREE.Vector3(x, y, 0);
  const r = FLAG.halyard;
  g.add(pole, cloth, ball,
    flagRope(V(0.02, FLAG.cleat), V(r, FLAG.cleat + 0.05)), flagRope(V(r, FLAG.cleat + 0.05), V(r, FLAG.pole - 0.01)),
    flagRope(V(r, FLAG.pole - 0.01), V(0.02, FLAG.pole)),
    flagRope(V(r, top), V(FLAG.gap, top)), flagRope(V(r, bottom), V(FLAG.gap, bottom)));
  g.position.set(x, y, z);
  scene.add(castShadows(g));
  const entry = { group: g, parts: [cloth], phase: Math.random() * 10 };
  entry.base = entry.parts.map(m => m.geometry.attributes.position.array.slice());
  flagMeshes.push(entry);
  return entry;
}

// On foot, on the ground and out of the water on any island, islets included.
function onIslandGround() {
  if (!player.onFoot || player.swimming || player.vy !== 0) return false;
  const p = player.pos;
  return !!islandAt(p.x, p.z) && surfaceHeight(p.x, p.z) > -0.1;
}

function canPlantFlag() {
  if (ui.modal || !onIslandGround()) return false;
  const isl = islandAt(player.pos.x, player.pos.z), e = atlasEntry(isl);
  return !isl.fixedName && (!e || !e.flag);
}

// The prompt shows once per island, for a few seconds.
const flagHint = { seen: new Set(), left: 0 };

function flagPromptShown() {
  return flagHint.left > 0 && canPlantFlag();
}

function updateFlagHint(dt) {
  flagHint.left -= dt;
  if (!canPlantFlag()) return;
  const id = islandId(islandAt(player.pos.x, player.pos.z));
  if (flagHint.seen.has(id)) return;
  flagHint.seen.add(id);
  flagHint.left = FLAG.hintTime;
}

function plantFlag() {
  const p = player.pos, isl = islandAt(p.x, p.z);
  const x = p.x - Math.sin(look.yaw) * FLAG.ahead, z = p.z - Math.cos(look.yaw) * FLAG.ahead;
  const y = surfaceHeight(x, z);
  const entry = sightIsland(isl);
  entry.flag = { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), d: activeFlag() };
  entry.day = gameTime.day;
  addFlagMesh(x, y, z, entry.flag.d);
  saveSoon();
  startNaming(isl, entry);
}

keyActions.KeyB = () => {
  if (canPlantFlag()) plantFlag();
  else if (player.onFoot && !player.swimming) {
    const isl = islandAt(player.pos.x, player.pos.z), e = isl && atlasEntry(isl);
    showNotice(t(isl && (isl.fixedName || e && e.flag) ? 'flagAlready' : 'flagOnlyLand'));
  }
};

// Gives every planted flag the design `d`.
function restyleFlags(d) {
  for (const e of Object.values(atlas.islands)) if (e.flag) e.flag.d = d;
  for (const f of flagMeshes) f.parts[0].material = flagMaterial(d);
}

// Cloth flutter: a travelling wave growing toward the free edge.
function updateFlags(dt, eye) {
  updateFlagHint(dt);
  const time = oceanUniforms.time.value;
  for (const f of flagMeshes) {
    if (f.group.position.distanceTo(eye) > FLAG.waveDist) continue;
    f.parts.forEach((m, k) => {
      const pos = m.geometry.attributes.position, base = f.base[k];
      for (let i = 0; i < pos.count; i++) {
        const u = (base[i * 3] - FLAG.gap) / FLAG.cloth[0];
        pos.array[i * 3 + 2] = base[i * 3 + 2] + 0.12 * u * Math.sin(time * 5 + f.phase - u * 5);
      }
      pos.needsUpdate = true;
    });
  }
}
