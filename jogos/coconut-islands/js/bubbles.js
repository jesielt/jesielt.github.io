// Bubbles under water (ported from Namek): drifting around the swimmer, more when moving, plus
// a breath of bubbles from the mouth every few seconds. Fixed in the world, rising and wobbling.
const BUBBLE_MAX = 500;
const bubbles = {
  pos: new Float32Array(BUBBLE_MAX * 3),
  size: new Float32Array(BUBBLE_MAX),  // m
  alpha: new Float32Array(BUBBLE_MAX),
  rise: new Float32Array(BUBBLE_MAX),  // m/s
  phase: new Float32Array(BUBBLE_MAX),
  age: new Float32Array(BUBBLE_MAX),
  next: 0,
  pending: 0,
  breath: 2,
};
const bubbleGeo = new THREE.BufferGeometry();
bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubbles.pos, 3));
bubbleGeo.setAttribute('size', new THREE.BufferAttribute(bubbles.size, 1));
bubbleGeo.setAttribute('alpha', new THREE.BufferAttribute(bubbles.alpha, 1));
const bubbleUniforms = { scale: { value: 1 }, lightTint: SKY_UNIFORMS.lightTint };
const bubblePoints = new THREE.Points(bubbleGeo, new THREE.ShaderMaterial({
  uniforms: bubbleUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float size;
    attribute float alpha;
    uniform float scale;
    varying float vAlpha;
    void main() {
      vAlpha = alpha;
      vec4 mv = modelViewMatrix * vec4( position, 1.0 );
      gl_Position = projectionMatrix * mv;
      gl_PointSize = alpha > 0.0 ? clamp( size * scale / -mv.z, 2.0, 80.0 ) : 0.0;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform vec3 lightTint;
    varying float vAlpha;
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = gl_PointCoord - 0.5;
      float d = length( p ) * 2.0;
      if ( d > 1.0 ) discard;
      // Bright rim, clear core and a small highlight.
      float rim = smoothstep( 0.55, 0.8, d ) * ( 1.0 - smoothstep( 0.85, 1.0, d ) );
      float glint = 1.0 - smoothstep( 0.0, 0.2, length( p - vec2( -0.17, -0.17 ) ) );
      gl_FragColor = vec4( vec3( 0.9, 0.97, 1.0 ) * lightTint, ( rim * 0.85 + 0.1 + glint * 0.7 ) * vAlpha );
    }`,
}));
bubblePoints.frustumCulled = false;
bubblePoints.renderOrder = 2;
scene.add(bubblePoints);

function releaseBubble(x, y, z, size, rise) {
  const i = bubbles.next;
  bubbles.next = (i + 1) % BUBBLE_MAX;
  bubbles.pos[i * 3] = x; bubbles.pos[i * 3 + 1] = Math.min(y, -0.1); bubbles.pos[i * 3 + 2] = z;
  bubbles.size[i] = size;
  bubbles.rise[i] = rise;
  bubbles.phase[i] = Math.random() * 6.3;
  bubbles.age[i] = 0;
  bubbles.alpha[i] = 0.001;
}

const _bbF = new THREE.Vector3(), _bbS = new THREE.Vector3(), _bbU = new THREE.Vector3(), _bbQ = new THREE.Quaternion();

function updateBubbles(dt, eye, under) {
  bubbleUniforms.scale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  if (under) {
    // Camera axes, so spawns spread evenly looking straight, up or down.
    camera.getWorldQuaternion(_bbQ);
    _bbF.set(0, 0, -1).applyQuaternion(_bbQ);
    _bbS.set(1, 0, 0).applyQuaternion(_bbQ);
    _bbU.set(0, 1, 0).applyQuaternion(_bbQ);
    const r = Math.min(1, Math.hypot(player.vel.x, player.vel.z, player.vy) / CONFIG.swim.speedUnder);
    bubbles.pending += (4 + 30 * r) * dt;
    while (bubbles.pending >= 1) {
      bubbles.pending -= 1;
      const ahead = 0.6 + Math.random() * (5 + 4 * r);
      const s = (Math.random() - 0.5) * (1.5 + ahead * 0.8), u = (Math.random() - 0.5) * (1.2 + ahead * 0.6);
      releaseBubble(eye.x + _bbF.x * ahead + _bbS.x * s + _bbU.x * u, eye.y + _bbF.y * ahead + _bbS.y * s + _bbU.y * u,
        eye.z + _bbF.z * ahead + _bbS.z * s + _bbU.z * u, 0.006 + Math.random() ** 2 * 0.03, 0.15 + Math.random() * 0.3);
    }
    // Breath: a burst just below and ahead of the face.
    bubbles.breath -= dt;
    if (bubbles.breath <= 0) {
      bubbles.breath = 3 + Math.random() * 2;
      for (let k = 0; k < 14; k++) {
        releaseBubble(eye.x + _bbF.x * 0.35 + (Math.random() - 0.5) * 0.12, eye.y - 0.12 + Math.random() * 0.1,
          eye.z + _bbF.z * 0.35 + (Math.random() - 0.5) * 0.12, 0.008 + Math.random() * 0.03, 0.5 + Math.random() * 0.5);
      }
    }
  } else {
    bubbles.pending = 0;
    bubbles.breath = 1.5;
  }
  for (let i = 0; i < BUBBLE_MAX; i++) {
    if (bubbles.alpha[i] <= 0) continue;
    if (!under) { bubbles.alpha[i] = 0; continue; }
    const t = (bubbles.age[i] += dt), k = i * 3;
    bubbles.pos[k + 1] += bubbles.rise[i] * dt;
    bubbles.pos[k] += Math.sin(t * 3 + bubbles.phase[i]) * 0.04 * dt;
    bubbles.pos[k + 2] += Math.cos(t * 2.6 + bubbles.phase[i]) * 0.04 * dt;
    const y = bubbles.pos[k + 1];
    const far = Math.hypot(bubbles.pos[k] - eye.x, y - eye.y, bubbles.pos[k + 2] - eye.z) > 14;
    if (y > -0.03 || far || t > 10) { bubbles.alpha[i] = 0; continue; }
    bubbles.alpha[i] = Math.min(1, t * 3) * Math.min(1, -y * 8);
  }
  bubbleGeo.attributes.position.needsUpdate = true;
  bubbleGeo.attributes.size.needsUpdate = true;
  bubbleGeo.attributes.alpha.needsUpdate = true;
}
