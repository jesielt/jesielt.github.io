// Colours are set by daylight.js; values here are raw sRGB.
const SKY_UNIFORMS = {
  sunDir: { value: SUN_DIR },
  moonDir: { value: new THREE.Vector3() },
  skyTop: { value: srgb(CONFIG.colors.skyTop) },
  skyHorizon: { value: srgb(CONFIG.colors.horizon) },
  sunGlow: { value: new THREE.Color(1, 0.92, 0.75) }, // halo colour, black once the sun is down
  lightTint: { value: new THREE.Color(1, 1, 1) },     // multiplier for unlit white surfaces (foam, spray)
  night: { value: 0 },                                // 0 day .. 1 full night: stars and moon
};

// Shared with the ocean for reflections. Output is raw sRGB.
const SKY_GLSL = `
  uniform vec3 sunDir;
  uniform vec3 moonDir;
  uniform vec3 skyTop;
  uniform vec3 skyHorizon;
  uniform vec3 sunGlow;
  uniform vec3 lightTint;
  uniform float night;
  vec3 skyColor( vec3 d ) {
    float h = clamp( d.y, 0.0, 1.0 );
    vec3 c = mix( skyHorizon, skyTop, pow( h, 0.5 ) );
    float s = max( dot( d, sunDir ), 0.0 );
    c += sunGlow * ( pow( s, 6.0 ) * 0.16 + pow( s, 90.0 ) * 0.35 );
    float m = max( dot( d, moonDir ), 0.0 );
    c += vec3( 0.55, 0.62, 0.8 ) * pow( m, 60.0 ) * 0.25 * night;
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
      float hash3( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
      void main() {
        #include <logdepthbuf_fragment>
        vec3 d = normalize( vDir );
        vec3 c = skyColor( d );
        // Stars: one in ~1.5% of the cells of a 3D grid on the unit sphere; fade near the horizon.
        if ( night > 0.0 ) {
          vec3 q = d * 160.0, cell = floor( q );
          float r = hash3( cell );
          if ( r > 0.985 ) {
            vec3 o = vec3( hash3( cell + 1.3 ), hash3( cell + 2.7 ), hash3( cell + 5.1 ) ) * 0.5 + 0.25;
            float b = ( r - 0.985 ) / 0.015;
            float star = smoothstep( 0.2 + 0.15 * b, 0.0, length( q - cell - o ) ) * ( 0.4 + 1.2 * b * b );
            c += vec3( 0.9, 0.93, 1.0 ) * star * night * smoothstep( 0.02, 0.2, d.y );
          }
        }
        // Moon disk with faint maria.
        float md = dot( d, moonDir );
        float moon = smoothstep( 0.99962, 0.99974, md ) * smoothstep( -0.02, 0.03, d.y );
        vec3 off = ( d - moonDir ) * 40.0; // ~1 at the rim
        float maria = 0.1 * ( smoothstep( 0.5, 0.1, length( off - vec3( 0.3, 0.25, 0.0 ) ) )
                            + smoothstep( 0.4, 0.1, length( off + vec3( 0.2, 0.3, 0.1 ) ) ) );
        c = mix( c, vec3( 0.93, 0.94, 0.88 ) - maria, moon * ( 0.25 + 0.75 * night ) );
        // Sun disk, orange near the horizon.
        vec3 disk = mix( vec3( 1.0, 0.6, 0.3 ), vec3( 1.0, 0.99, 0.94 ), smoothstep( 0.0, 0.2, sunDir.y ) );
        c = mix( c, disk, smoothstep( 0.99955, 0.9997, dot( d, sunDir ) ) );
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
