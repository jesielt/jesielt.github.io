// Foam trail: ribbon of recent stern positions, widening and fading with age.
const WAKE = {
  points: 120,
  interval: 0.06,  // s between samples
  life: 6,         // s
  width: 0.9,      // m at birth
  spread: 1.1,     // m/s of widening
  minSpeed: 2,
  stern: 1.5,      // m behind the origin
};
const wakePts = Array.from({ length: WAKE.points }, () => ({ x: 0, z: 0, sx: 0, sz: 0, age: 1e9, power: 0, gap: true }));
let wakeHead = 0, wakeTimer = 0, wakeBroken = true;

const wakeGeo = new THREE.BufferGeometry();
wakeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WAKE.points * 2 * 3), 3));
wakeGeo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(WAKE.points * 2), 1));
wakeGeo.setAttribute('side', new THREE.BufferAttribute(new Float32Array(WAKE.points * 2).map((_, i) => i % 2 ? 1 : -1), 1));
const wakeIndex = new Uint16Array((WAKE.points - 1) * 6);
wakeGeo.setIndex(new THREE.BufferAttribute(wakeIndex, 1));

const wake = new THREE.Mesh(wakeGeo, new THREE.ShaderMaterial({
  uniforms: { time: oceanUniforms.time, lightTint: SKY_UNIFORMS.lightTint },
  transparent: true,
  depthWrite: false,
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float alpha;
    attribute float side;
    varying float vAlpha;
    varying float vSide;
    varying vec2 vWorld;
    void main() {
      vAlpha = alpha;
      vSide = side;
      vWorld = position.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform float time;
    uniform vec3 lightTint;
    varying float vAlpha;
    varying float vSide;
    varying vec2 vWorld;
    float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float noise( vec2 p ) {
      vec2 i = floor( p ), f = fract( p );
      f = f * f * ( 3.0 - 2.0 * f );
      return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ),
                  mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
    }
    void main() {
      #include <logdepthbuf_fragment>
      float n = noise( vWorld * 1.6 + time * 0.4 ) * 0.6 + noise( vWorld * 4.5 ) * 0.4;
      float edge = 1.0 - smoothstep( 0.55, 1.0, abs( vSide ) + ( n - 0.5 ) * 0.5 );
      float a = vAlpha * edge * smoothstep( 0.25, 0.6, n + vAlpha * 0.3 );
      if ( a < 0.01 ) discard;
      gl_FragColor = vec4( vec3( 0.94, 0.98, 1.0 ) * lightTint, a );
    }`,
}));
wake.frustumCulled = false;
wake.renderOrder = 0.5;
scene.add(wake);

const _wf = new THREE.Vector3();
function updateWake(dt) {
  const speed = jetski.vel.length();
  for (const p of wakePts) p.age += dt;
  wakeTimer += dt;
  if (speed > WAKE.minSpeed) {
    if (wakeTimer >= WAKE.interval) {
      wakeTimer = 0;
      jetskiForward(_wf);
      wakeHead = (wakeHead + 1) % WAKE.points;
      const p = wakePts[wakeHead];
      p.x = jetski.group.position.x - _wf.x * WAKE.stern;
      p.z = jetski.group.position.z - _wf.z * WAKE.stern;
      p.sx = -_wf.z; p.sz = _wf.x;
      p.age = 0;
      p.power = Math.min(1, speed / CONFIG.jetski.speedMax);
      p.gap = wakeBroken; // no segment back to points from an earlier run
      wakeBroken = false;
    }
  } else {
    wakeBroken = true;
  }

  const pos = wakeGeo.attributes.position.array;
  const alpha = wakeGeo.attributes.alpha.array;
  let n = 0;
  for (let k = 0; k < WAKE.points; k++) {
    const p = wakePts[(wakeHead - k + WAKE.points) % WAKE.points];
    const half = (WAKE.width + p.age * WAKE.spread) / 2;
    const a = p.age < WAKE.life ? p.power * Math.pow(1 - p.age / WAKE.life, 1.5) : 0;
    for (const s of [-1, 1]) {
      const v = k * 2 + (s > 0 ? 1 : 0);
      pos[v * 3] = p.x + p.sx * half * s;
      pos[v * 3 + 1] = 0.03;
      pos[v * 3 + 2] = p.z + p.sz * half * s;
      alpha[v] = a * 0.85;
    }
    if (k < WAKE.points - 1 && !p.gap && a > 0) {
      const a0 = k * 2, b0 = a0 + 2;
      wakeIndex.set([a0, b0, a0 + 1, a0 + 1, b0, b0 + 1], n);
      n += 6;
    }
  }
  wakeGeo.setDrawRange(0, n);
  wakeGeo.attributes.position.needsUpdate = true;
  wakeGeo.attributes.alpha.needsUpdate = true;
  wakeGeo.index.needsUpdate = true;
}
