const SKY_UNIFORMS = {
  sunDir: { value: SUN_DIR },
  skyTop: { value: srgb(CONFIG.colors.skyTop) },
  skyHorizon: { value: srgb(CONFIG.colors.horizon) },
};

// Shared with the ocean for reflections. Output is raw sRGB.
const SKY_GLSL = `
  uniform vec3 sunDir;
  uniform vec3 skyTop;
  uniform vec3 skyHorizon;
  vec3 skyColor( vec3 d ) {
    float h = clamp( d.y, 0.0, 1.0 );
    vec3 c = mix( skyHorizon, skyTop, pow( h, 0.5 ) );
    float s = max( dot( d, sunDir ), 0.0 );
    c += vec3( 1.0, 0.92, 0.75 ) * ( pow( s, 6.0 ) * 0.16 + pow( s, 90.0 ) * 0.35 );
    return c;
  }
`;

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(15000, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: SKY_UNIFORMS,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      ${SKY_GLSL}
      varying vec3 vDir;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 d = normalize( vDir );
        vec3 c = skyColor( d );
        c = mix( c, vec3( 1.0, 0.99, 0.94 ), smoothstep( 0.99955, 0.9997, dot( d, sunDir ) ) );
        gl_FragColor = vec4( c, 1.0 );
      }`,
  }),
);
sky.renderOrder = -2;
sky.frustumCulled = false;
scene.add(sky);

function updateSky(eye) {
  sky.position.copy(eye);
}
