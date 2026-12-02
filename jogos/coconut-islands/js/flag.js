// Default flag planted on an island (one per island); model, ground check, prompt and the B key.
const FLAG = {
  pole: 2.8,         // m above the sand
  sink: 0.3,         // m below it
  cloth: [1.1, 0.7], // m, width × height
  ahead: 0.9,        // m in front of the feet
  waveDist: 150,     // m; farther cloths stay still
  hintTime: 4,       // s the prompt stays up
};
const flagMeshes = []; // { group, cloth, base: Float32Array, phase }

const flagPoleMat = new THREE.MeshLambertMaterial({ color: '#f2eee4' });
const flagClothMat = new THREE.MeshLambertMaterial({ color: '#e8452c', side: THREE.DoubleSide });
const flagStripeMat = new THREE.MeshLambertMaterial({ color: '#ffd23f', side: THREE.DoubleSide });

function addFlagMesh(x, y, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, FLAG.pole + FLAG.sink, 6), flagPoleMat);
  pole.position.y = (FLAG.pole - FLAG.sink) / 2;
  const [w, h] = FLAG.cloth;
  const geo = new THREE.PlaneGeometry(w, h, 8, 4).translate(w / 2 + 0.03, FLAG.pole - h / 2 - 0.05, 0);
  const cloth = new THREE.Mesh(geo, flagClothMat);
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 0.22, 8, 1).translate(w / 2 + 0.03, FLAG.pole - h / 2 - 0.05, 0.002), flagStripeMat);
  g.add(pole, cloth, stripe);
  g.position.set(x, y, z);
  scene.add(g);
  const entry = { group: g, parts: [cloth, stripe], phase: Math.random() * 10 };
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
  const e = atlasEntry(islandAt(player.pos.x, player.pos.z));
  return !e || !e.flag;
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
  entry.flag = { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) };
  entry.day = gameTime.day;
  addFlagMesh(x, y, z);
  saveSoon();
  startNaming(isl, entry);
}

keyActions.KeyB = () => {
  if (canPlantFlag()) plantFlag();
  else if (player.onFoot && !player.swimming) {
    const isl = islandAt(player.pos.x, player.pos.z), e = isl && atlasEntry(isl);
    showNotice(t(e && e.flag ? 'flagAlready' : 'flagOnlyLand'));
  }
};

// Cloth flutter: a travelling wave growing toward the free edge.
function updateFlags(dt, eye) {
  updateFlagHint(dt);
  const time = oceanUniforms.time.value;
  for (const f of flagMeshes) {
    if (f.group.position.distanceTo(eye) > FLAG.waveDist) continue;
    f.parts.forEach((m, k) => {
      const pos = m.geometry.attributes.position, base = f.base[k];
      for (let i = 0; i < pos.count; i++) {
        const u = (base[i * 3] - 0.03) / FLAG.cloth[0];
        pos.array[i * 3 + 2] = base[i * 3 + 2] + 0.12 * u * Math.sin(time * 5 + f.phase - u * 5);
      }
      pos.needsUpdate = true;
    });
  }
}
