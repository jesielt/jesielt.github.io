// Swash on beaches: a thin water sheet laid over the first terrain bands (waterline to sand edge).
// Each wave rushes up the sand in ~1.3 s with foam at its edge, drains back over ~5.5 s and leaves
// darker wet sand that dries as it retreats. Distances in m up the sand from the waterline (height
// over the beach grade), so steep and gentle beaches show the same run-up; waves arrive out of step
// along the shore only by a fraction of a second, so a stretch of beach takes each wave together.
const SWASH = {
  period: 7,        // s per wave
  rush: 0.18,       // fraction of the period spent climbing
  reachMin: 3,      // m up the sand
  reachMax: 9,
  lift: 0.015,      // m above the sand faces
};

const swashMat = new THREE.ShaderMaterial({
  uniforms: {
    time: oceanUniforms.time,
    sandWet: { value: srgb(CONFIG.colors.sandWet) },
    fogColor: oceanUniforms.fogColor,
    lightTint: SKY_UNIFORMS.lightTint,
    fogNear: oceanUniforms.fogNear,
    fogFar: oceanUniforms.fogFar,
  },
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float beach;
    attribute float grade;
    varying vec3 vWorld;
    varying float vBeach;
    varying float vGrade;
    void main() {
      vBeach = beach;
      vGrade = grade;
      vec4 w = modelMatrix * vec4( position, 1.0 );
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform float time;
    uniform vec3 sandWet;
    uniform vec3 fogColor;
    uniform vec3 lightTint;
    uniform float fogNear;
    uniform float fogFar;
    varying vec3 vWorld;
    varying float vBeach;
    varying float vGrade;
    ${NOISE_GLSL}
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = vWorld.xz;
      float y = vWorld.y - ${SWASH.lift.toFixed(3)};
      float up = y / vGrade; // m up the sand
      // Wave index and phase; the offset sweeps slowly along the shore.
      float c = time / ${SWASH.period.toFixed(1)} + noise( p * 0.004 ) * 0.05 + noise( p * 0.05 ) * 0.04;
      float n = floor( c ), u = fract( c );
      float reach = mix( ${SWASH.reachMin.toFixed(3)}, ${SWASH.reachMax.toFixed(3)}, hash( vec2( n, 3.7 ) ) );
      reach *= 0.8 + 0.4 * noise( p * 0.35 + n * 7.3 ); // lobed tongue
      float rushing = 1.0 - step( ${SWASH.rush.toFixed(2)}, u );
      float climb = sin( min( u / ${SWASH.rush.toFixed(2)}, 1.0 ) * 1.5708 );
      float drain = pow( clamp( 1.0 - ( u - ${SWASH.rush.toFixed(2)} ) / 0.78, 0.0, 1.0 ), 1.6 );
      float front = reach * mix( drain, climb, rushing ) - 0.5;
      float depth = front - up; // m of sheet behind the edge

      // Wet sand only where the draining water has already left: each spot darkens when the edge
      // passes it on the way down, then dries, so the stain follows the water back to the sea.
      float d = clamp( ( up + 0.5 ) / reach, 0.0, 1.0 );
      float left = ${SWASH.rush.toFixed(2)} + 0.78 * ( 1.0 - pow( d, 1.0 / 1.6 ) ); // phase when the edge passed
      float age = u - left;
      float wetA = ( 1.0 - rushing ) * step( 0.0, age ) * step( up, reach - 0.5 ) * smoothstep( -0.01, 0.02, y )
                 * 0.38 * ( 1.0 - smoothstep( 0.0, 0.55, age ) );
      vec3 col = sandWet * 0.85;
      float a = wetA;

      // Running water is white foam: dense at the leading edge, breaking into lace behind it and
      // thinning while it drains; fades under the open sea.
      float lace = smoothstep( 0.35, 0.7, noise( p * 1.6 + vec2( time * 0.3, 0.0 ) ) * 0.6 + noise( p * 4.3 - time * 0.5 ) * 0.4 );
      float edge = smoothstep( -0.05, 0.15, depth ) * ( 1.0 - smoothstep( 0.15, 0.9 + 0.8 * rushing, depth ) );
      float body = smoothstep( 0.0, 0.3, depth ) * mix( 0.35 + 0.45 * lace, 0.6 + 0.3 * lace, rushing );
      float fade = mix( 1.0 - smoothstep( 0.25, 0.95, u ), 1.0, rushing );
      float foam = clamp( max( edge * ( 0.85 + 0.15 * lace ), body ) * fade, 0.0, 1.0 ) * smoothstep( -0.15, -0.05, y );
      col = mix( col, vec3( 0.96, 0.98, 1.0 ), foam / max( a + foam * ( 1.0 - a ), 1e-3 ) );
      a = a + foam * ( 1.0 - a );
      col *= lightTint;

      a *= smoothstep( 0.3, 0.7, vBeach );
      if ( a < 0.005 ) discard;
      float dist = length( cameraPosition - vWorld );
      col = mix( col, fogColor, smoothstep( fogNear, fogFar, dist ) );
      gl_FragColor = vec4( col, a );
    }`,
  transparent: true,
  depthWrite: false,
});

// Same vertices and diagonals as the terrain's first two bands (see buildTerrain), lifted a little.
function buildSwash(isl) {
  const A = isl.terrainA, rows = 3;
  const pos = new Float32Array(A * rows * 3), beach = new Float32Array(A * rows), grade = new Float32Array(A * rows);
  for (let a = 0; a < A; a++) {
    const th = a / A * TAU, r = tabAt(isl.rTab, th), c = Math.cos(th), s = Math.sin(th);
    const e = 1.6 + (tabAt(isl.wTab, th) - 1.6) * tabAt(isl.bTab, th);
    const ds = [r + 3, r, r - e];
    for (let k = 0; k < rows; k++) {
      const i = a * rows + k, x = isl.cx + c * ds[k], z = isl.cz + s * ds[k];
      pos[i * 3] = x; pos[i * 3 + 1] = probeIsland(isl, x, z) + SWASH.lift; pos[i * 3 + 2] = z;
      beach[i] = probe.b;
    }
    const g = Math.max(0.01, (pos[(a * rows + 2) * 3 + 1] - pos[(a * rows + 1) * 3 + 1]) / Math.max(1, e));
    for (let k = 0; k < rows; k++) grade[a * rows + k] = g;
  }
  const idx = [];
  for (let a = 0; a < A; a++) {
    const a1 = (a + 1) % A;
    if (Math.max(beach[a * rows], beach[a * rows + 1], beach[a1 * rows], beach[a1 * rows + 1]) < 0.25) continue;
    for (let k = 0; k < rows - 1; k++) {
      const o = a * rows + k, o1 = a1 * rows + k;
      idx.push(o, o + 1, o1, o1, o + 1, o1 + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('beach', new THREE.BufferAttribute(beach, 1));
  geo.setAttribute('grade', new THREE.BufferAttribute(grade, 1));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, swashMat);
  mesh.renderOrder = 1;
  return mesh;
}
