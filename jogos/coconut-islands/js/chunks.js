// Instanced props split into square tiles, one instanced mesh per tile and geometry.
// updateIslands hides tiles farther than their reach; giants would otherwise draw every tree.

// items: { geo, m: Matrix4, c: Color | undefined, x, z }. Tiles are recorded in isl.tiles.
function chunkedInstances(isl, items, tile, reach, material) {
  const tiles = new Map();
  for (const it of items) {
    const key = `${Math.floor(it.x / tile)},${Math.floor(it.z / tile)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push(it);
  }
  const g = new THREE.Group();
  for (const list of tiles.values()) {
    const tg = new THREE.Group(), byGeo = new Map();
    let sx = 0, sz = 0;
    for (const it of list) {
      sx += it.x; sz += it.z;
      if (!byGeo.has(it.geo)) byGeo.set(it.geo, []);
      byGeo.get(it.geo).push(it);
    }
    for (const [geo, arr] of byGeo) {
      const mesh = new THREE.InstancedMesh(geo, material, arr.length);
      arr.forEach((it, i) => {
        mesh.setMatrixAt(i, it.m);
        if (it.c) mesh.setColorAt(i, it.c);
      });
      mesh.castShadow = !!SHADOW.cast[material.userData.shadow];
      mesh.computeBoundingSphere();
      tg.add(mesh);
    }
    tg.userData = { x: sx / list.length, z: sz / list.length, reach: reach + tile * 0.75 };
    isl.tiles.push(tg);
    g.add(tg);
  }
  return g;
}
