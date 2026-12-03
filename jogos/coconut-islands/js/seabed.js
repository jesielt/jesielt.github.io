// Seabed: a grid patch around the swimmer, only built while swimming (from above the sea is opaque).
// Island slopes and rocks come from surfaceHeight; the open-sea floor undulates around -38 m.

function openFloor(x, z) {
  return -38 + 5 * fbm2(x / 220, z / 220, 0x5eab) + 1.2 * noise2(x / 30, z / 30, 0x5eac);
}

function seabedHeight(x, z) {
  return Math.max(surfaceHeight(x, z), openFloor(x, z));
}

// Sand grain: sparse round specks of varied size, mostly tan, some white, at a random spot in
// 4 cm cells (~40% filled); faded out with distance (further out they would only shimmer).
// Applied before lighting, so specks take the shade.
// With sandColors (THREE.Color list), only fragments near one of those vertex colours get specks.
function addSandSpeckles(sh, sandColors) {
  const v = c => `normalize( vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} ) )`; // hue only: faces vary ±7% in brightness
  const mask = sandColors
    ? `1.0 - smoothstep( 0.02, 0.05, min( ${sandColors.map(c => `distance( normalize( diffuseColor.rgb + 1e-4 ), ${v(c)} )`).reduce((a, b) => `min( ${a}, ${b} )`)}, 1.0 ) )`
    : '1.0';
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      varying vec3 vBedPos;`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      vBedPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vBedPos;
      float bedHash( vec2 p ) {
        vec3 p3 = fract( vec3( p.xyx ) * 0.1031 );
        p3 += dot( p3, p3.yzx + 33.33 );
        return fract( ( p3.x + p3.y ) * p3.z );
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float near = 1.0 - smoothstep( 2.0, 9.0, distance( cameraPosition, vBedPos ) );
        vec2 q = vBedPos.xz * 25.0; // 4 cm cells
        vec2 c = mod( floor( q ), 4096.0 ), f = fract( q ); // mod keeps float precision far out
        vec2 at = vec2( bedHash( c ), bedHash( c + 71.0 ) ) * 0.6 + 0.2;
        float rad = 0.045 + 0.08 * bedHash( c + 19.0 );
        float aa = fwidth( q.x );
        float speck = ( 1.0 - smoothstep( rad - aa, rad + aa, length( f - at ) ) ) * step( 0.6, bedHash( c + 5.0 ) );
        vec3 tint = bedHash( c + 33.0 ) > 0.75 ? vec3( 1.0 ) : diffuseColor.rgb * vec3( 0.72, 0.62, 0.5 );
        diffuseColor.rgb = mix( diffuseColor.rgb, tint, 0.7 * speck * near * ( ${mask} ) );
      }`);
}

const BED = (() => {
  const S = CONFIG.seabed, n = Math.round(2 * S.radius / S.step) + 1;
  const geo = new THREE.PlaneGeometry(2 * S.radius, 2 * S.radius, n - 1, n - 1);
  geo.rotateX(-Math.PI / 2);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.material.onBeforeCompile = sh => addSandSpeckles(sh);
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
    if (isl.lakeBed && isl.lakeBed(isl, x, z)) out.copy(isl.lakeBedColor);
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
