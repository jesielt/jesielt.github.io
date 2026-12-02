// White trail behind a coconut kicked faster than TRAIL.speed: a camera-facing ribbon through its
// recent positions, tapering and fading toward the tail. Shrinks away once the nut slows down.
const TRAIL = { speed: 9, keep: 1.2, max: 90, step: 0.25, width: 0.16, shrink: 0.025 };

const trailMat = new THREE.ShaderMaterial({
  uniforms: { lightTint: SKY_UNIFORMS.lightTint },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float alpha;
    varying float vAlpha;
    void main() {
      vAlpha = alpha;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform vec3 lightTint;
    varying float vAlpha;
    void main() {
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4( lightTint, vAlpha );
    }`,
});

const nutTrails = new Map(); // nut -> { pts, mesh, timer }
const _trC = new THREE.Vector3(), _trD = new THREE.Vector3(), _trV = new THREE.Vector3(), _trS = new THREE.Vector3();

function makeTrail(n) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL.max * 2 * 3), 3));
  geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(TRAIL.max * 2), 1));
  const idx = [];
  for (let i = 0; i < TRAIL.max - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, trailMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const t = { pts: [n.pos.clone()], mesh, timer: 0 };
  nutTrails.set(n, t);
  return t;
}

function dropTrail(n, t) {
  scene.remove(t.mesh);
  t.mesh.geometry.dispose();
  nutTrails.delete(n);
}

// Rebuilds the ribbon from the head back to the oldest point; each vertex pair spans the width
// across the trail, facing the camera.
const _trailList = [];
function drawTrail(t, head) {
  const L = _trailList;
  L.length = 0;
  if (head) L.push(head);
  for (let i = t.pts.length - 1; i >= 0; i--) L.push(t.pts[i]);
  const k = L.length, pos = t.mesh.geometry.attributes.position, al = t.mesh.geometry.attributes.alpha;
  camera.getWorldPosition(_trC);
  for (let i = 0; i < TRAIL.max; i++) {
    if (i >= k) { pos.setXYZ(2 * i, 0, 0, 0); pos.setXYZ(2 * i + 1, 0, 0, 0); al.setX(2 * i, 0); al.setX(2 * i + 1, 0); continue; }
    const p = L[i];
    if (i < k - 1) _trD.subVectors(L[i + 1], p); else _trD.subVectors(p, L[i - 1]);
    _trS.crossVectors(_trD, _trV.subVectors(_trC, p)).normalize();
    const f = 1 - i / (k - 1), w = TRAIL.width * (0.2 + 0.8 * f) / 2;
    pos.setXYZ(2 * i, p.x + _trS.x * w, p.y + _trS.y * w, p.z + _trS.z * w);
    pos.setXYZ(2 * i + 1, p.x - _trS.x * w, p.y - _trS.y * w, p.z - _trS.z * w);
    al.setX(2 * i, 0.85 * f);
    al.setX(2 * i + 1, 0.85 * f);
  }
  pos.needsUpdate = true;
  al.needsUpdate = true;
}

function updateNutTrails(dt) {
  for (const n of awakeNuts) {
    if (!nutTrails.has(n) && n.vel.length() > TRAIL.speed) makeTrail(n);
  }
  for (const [n, t] of nutTrails) {
    const moving = awakeNuts.has(n) && n.mesh && n.vel.length() > TRAIL.keep;
    if (moving && n.pos.distanceTo(t.pts[t.pts.length - 1]) > TRAIL.step) {
      t.pts.push(n.pos.clone());
      if (t.pts.length > TRAIL.max - 1) t.pts.shift();
    }
    if (!moving) {
      t.timer += dt;
      while (t.timer > TRAIL.shrink) { t.timer -= TRAIL.shrink; t.pts.shift(); }
      if (t.pts.length < 2) { dropTrail(n, t); continue; }
    }
    drawTrail(t, moving ? n.pos : null);
  }
}
