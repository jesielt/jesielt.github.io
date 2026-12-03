// Placeholder village plaza on Coconut: paved square with a fountain in the middle. Marks the village
// centre while the island's size and distances are tuned.

const PLAZA = {
  tile: 2,                  // m, paving stone side
  gap: 0.12,                // m of grout between stones
  lift: 0.06,               // m above the flattened ground
  stone: ['#cdbfa6', '#c2b399', '#d6c9b1', '#b9a98e'],
  grout: '#8d8170',
  basin: { r: 4.5, wall: 0.5, h: 0.7, sides: 8 }, // m
  water: '#5fc6d2',
};

const plazaMats = {
  floor: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  stone: new THREE.MeshLambertMaterial({ color: '#d2c4ab', flatShading: true, side: THREE.DoubleSide }),
  grout: new THREE.MeshLambertMaterial({ color: PLAZA.grout }),
  water: new THREE.MeshLambertMaterial({ color: PLAZA.water, transparent: true, opacity: 0.85 }),
};

// Paving stones as one mesh of flat quads with a little height and colour variation each.
function plazaFloor(size, y) {
  const P = PLAZA, n = Math.round(size / P.tile), half = size / 2;
  const pos = [], col = [], c = new THREE.Color();
  const rng = makeRng(0x91a2a);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x0 = -half + i * P.tile + P.gap / 2, x1 = x0 + P.tile - P.gap;
      const z0 = -half + j * P.tile + P.gap / 2, z1 = z0 + P.tile - P.gap;
      const h = y + 0.02 * rng();
      c.set(P.stone[Math.floor(rng() * P.stone.length)]).multiplyScalar(0.95 + 0.1 * rng());
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z0], [x0, z1], [x1, z1]]) {
        pos.push(x, h, z);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const floor = new THREE.Mesh(geo, plazaMats.floor);
  const grout = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), plazaMats.grout);
  grout.position.y = y - 0.01;
  return [floor, grout];
}

// Octagonal basin, a pedestal with an upper bowl and a finial; water in both.
function plazaFountain(y) {
  const B = PLAZA.basin, g = new THREE.Group();
  const lathe = (pts, sides) => new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), sides);
  g.add(new THREE.Mesh(lathe([
    [0, 0.15], [B.r - B.wall, 0.15], [B.r - B.wall, B.h], [B.r, B.h], [B.r + 0.15, B.h - 0.1], [B.r, 0],
  ], B.sides), plazaMats.stone));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(B.r - B.wall, B.sides).rotateX(-Math.PI / 2), plazaMats.water);
  pool.position.y = B.h - 0.15;
  g.add(pool);
  g.add(new THREE.Mesh(lathe([
    [0, 0], [0.55, 0], [0.4, 0.3], [0.35, 1.6], [0.5, 1.8], [1.7, 1.95], [1.8, 2.2], [1.55, 2.2], [0.3, 2.05], [0, 2.05],
  ], B.sides), plazaMats.stone));
  const bowl = new THREE.Mesh(new THREE.CircleGeometry(1.55, B.sides).rotateX(-Math.PI / 2), plazaMats.water);
  bowl.position.y = 2.12;
  g.add(bowl);
  g.add(new THREE.Mesh(lathe([[0, 2.05], [0.18, 2.1], [0.22, 2.5], [0.12, 2.75], [0, 2.85]], 6), plazaMats.stone));
  g.position.y = y;
  return g;
}

function buildPlaza(isl) {
  const P = COCONUT.plaza, y = P.y + PLAZA.lift, g = new THREE.Group();
  g.add(...plazaFloor(P.size, y), plazaFountain(y));
  g.position.set(isl.cx + P.x, 0, isl.cz + P.z);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
