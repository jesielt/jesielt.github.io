// Flat plane following the player; ripples, whitecaps and sun glint are shaded per pixel in world space.
// Island lagoons reuse this material with a per-vertex seabed depth (m) and distance seaward of the
// rock line (m, for surf at rocky shores) with the surf strength; the open plane reads as deep, no surf.
const OCEAN_SIZE = 30000;

// Value noise and the surf cycle, shared with the surf mist (surf.js) so foam on the water and the
// mist rise together.
const NOISE_GLSL = `
  float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float noise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ),
                mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
  // Wave cycle at world xz p: 0 at impact, every 5.5 s, offset along the coast.
  // Plain sines so surf.js computes the same phase on the CPU for the sound.
  float surfPhase( vec2 p, float t ) {
    float off = 0.5 + 0.25 * sin( p.x * 0.011 + 1.7 ) + 0.25 * sin( p.y * 0.013 + 0.4 );
    return fract( ( t + off * 11.0 ) / 5.5 );
  }
  // Foam strength over the cycle: sharp rise, fade over ~2.5 s.
  float surfHit( float ph ) { return smoothstep( 0.0, 0.05, ph ) * ( 1.0 - smoothstep( 0.12, 0.45, ph ) ); }
`;

const oceanUniforms = {
  ...SKY_UNIFORMS,
  time: { value: 0 },
  seaDeep: { value: srgb(CONFIG.colors.seaDeep) },
  seaBody: { value: srgb(CONFIG.colors.seaBody) },
  seaShallow: { value: srgb(CONFIG.colors.seaShallow) },
  seaSand: { value: srgb(CONFIG.colors.seaSand) },
  fogColor: { value: srgb(CONFIG.colors.horizon) },
  fogNear: { value: CONFIG.fogNear },
  fogFar: { value: CONFIG.fogFar },
  // Jet ski lamp (headlight.js): position, unit beam direction, strength 0..1.
  lampPos: { value: new THREE.Vector3() },
  lampDir: { value: new THREE.Vector3(0, 0, -1) },
  lampOn: { value: 0 },
};

const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE);
oceanGeo.setAttribute('depth', new THREE.BufferAttribute(new Float32Array(4).fill(1000), 1));
oceanGeo.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(4).fill(1000), 1));
oceanGeo.setAttribute('surfMix', new THREE.BufferAttribute(new Float32Array(4), 1));

const ocean = new THREE.Mesh(
  oceanGeo,
  new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float depth;
      attribute float surf;
      attribute float surfMix;
      varying vec3 vWorld;
      varying float vDepth;
      varying float vSurf;
      varying float vSurfMix;
      void main() {
        vDepth = depth;
        vSurf = surf;
        vSurfMix = surfMix;
        vec4 w = modelMatrix * vec4( position, 1.0 );
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      ${SKY_GLSL}
      uniform float time;
      uniform vec3 seaDeep;
      uniform vec3 seaBody;
      uniform vec3 seaShallow;
      uniform vec3 seaSand;
      uniform vec3 fogColor;
      uniform vec3 lampPos;
      uniform vec3 lampDir;
      uniform float lampOn;
      uniform float fogNear;
      uniform float fogFar;
      varying vec3 vWorld;
      varying float vDepth;
      varying float vSurf;
      varying float vSurfMix;
      ${NOISE_GLSL}
      vec2 wave( vec2 p, vec2 d, float k, float w, float a ) {
        return d * cos( dot( p, d ) * k + time * w ) * a;
      }
      void main() {
        #include <logdepthbuf_fragment>
        #ifdef USE_LOGDEPTHBUF
          // Multisampled pixels on the far edge, a fraction of a pixel below the horizon, extrapolate
          // w past the vanishing line (w < 0); the log depth would then occlude everything nearer.
          if ( vFragDepth < 1.0 ) gl_FragDepth = 1.0;
        #endif
        vec3 toCam = cameraPosition - vWorld;
        float dist = length( toCam );
        vec3 V = toCam / dist;
        vec2 p = vWorld.xz;

        // Slope of summed ripples (wavelengths ~1 to 12 m); fades with distance to avoid shimmer.
        vec2 g = wave( p, vec2( 0.80, 0.60 ), 0.55, 1.1, 1.0 )
               + wave( p, vec2( -0.45, 0.89 ), 0.93, 1.5, 0.7 )
               + wave( p, vec2( 0.97, -0.24 ), 1.7, 2.1, 0.45 )
               + wave( p, vec2( -0.70, -0.71 ), 3.1, 2.9, 0.3 )
               + wave( p, vec2( 0.20, -0.98 ), 5.3, 3.8, 0.2 );
        float k = 0.12 * ( 1.0 - smoothstep( 10.0, 160.0, dist ) );
        vec3 N = normalize( vec3( -g.x * k, 1.0, -g.y * k ) );

        // Underside: plain water blue, slightly lighter than the fog.
        if ( cameraPosition.y < 0.0 ) {
          gl_FragColor = vec4( mix( fogColor * 1.15, fogColor, smoothstep( fogNear, fogFar, dist ) ), 1.0 );
          return;
        }
        float ndv = max( dot( N, V ), 0.0 );
        float fres = 0.02 + 0.98 * pow( 1.0 - ndv, 5.0 );
        vec3 R = reflect( -V, N );
        R.y = abs( R.y );

        // Steep view shows the lit turquoise body; grazing view goes deep blue and mirrors the sky.
        vec3 body = mix( seaDeep, seaBody, smoothstep( 0.05, 0.9, ndv ) );
        float patches = noise( p * 0.02 + time * 0.01 ) * 0.6 + noise( p * 0.07 ) * 0.4;
        body *= 1.0 + 0.2 * ( patches - 0.5 ) * ( 1.0 - smoothstep( 300.0, 1200.0, dist ) );
        // Shallows: turquoise over light sand, fading out by ~15 m depth.
        // Depth is negative where the lagoon mesh runs onto the beach; exp() would blow up to white.
        float wet = max( vDepth, 0.0 );
        float shallow = exp( -wet / 4.5 );
        vec3 lagoon = mix( seaShallow, seaSand, exp( -wet / 0.9 ) * 0.7 );
        lagoon *= 1.0 + 0.12 * ( noise( p * 0.15 ) - 0.5 );
        body = mix( body, lagoon, shallow ) * lightTint;
        vec3 col = mix( body, skyColor( R ), fres * ( 0.85 - 0.35 * shallow ) );

        // Sparse whitecaps: give a sense of speed on open sea.
        float caps = smoothstep( 0.72, 0.8, noise( p * 0.09 + vec2( time * 0.05, 0.0 ) ) )
                   * smoothstep( 0.45, 0.75, noise( p * 0.9 - time * 0.3 ) );
        col = mix( col, vec3( 0.95, 0.98, 1.0 ) * lightTint, caps * 0.55 * ( 1.0 - shallow ) * ( 1.0 - smoothstep( 40.0, 250.0, dist ) ) );

        // Swash foam at the waterline.
        float swash = 0.35 + 0.2 * sin( time * 0.9 + noise( p * 0.3 ) * 6.0 );
        float foam = smoothstep( swash, swash * 0.4, vDepth ) * ( 0.6 + 0.4 * noise( p * 1.7 + time * 0.4 ) );
        col = mix( col, vec3( 0.97, 0.99, 1.0 ) * lightTint, foam * 0.8 );

        // Surf against rock: thin lace at the foot, plus a wave hitting every ~5.5 s (phase shifts along
        // the coast): foam spreads out to ~12 m, then thins and fades over ~3.5 s (a second longer
        // than the mist and the sound, which use surfHit).
        float ph = surfPhase( p, time );
        float hit = smoothstep( 0.0, 0.05, ph ) * ( 1.0 - smoothstep( 0.12, 0.63, ph ) );
        float reach = 3.0 + 9.0 * smoothstep( 0.0, 0.35, ph );
        float n1 = noise( p * 1.3 + vec2( time * 0.3, -time * 0.2 ) );
        float n2 = noise( p * 3.1 - vec2( time * 0.5 ) );
        float lace = ( 1.0 - smoothstep( 0.5, 3.0, vSurf ) ) * smoothstep( 0.3, 0.65, n1 ) * 0.75;
        float burst = ( 1.0 - smoothstep( reach * 0.5, reach, vSurf ) ) * hit * 0.85
                    * smoothstep( 0.2, 0.6 - 0.3 * hit, n1 * 0.6 + n2 * 0.4 );
        float edge = smoothstep( 0.6, 0.0, abs( vSurf - reach ) ) * hit * n2;
        col = mix( col, vec3( 0.97, 0.99, 1.0 ) * lightTint, clamp( lace + burst + edge * 0.7, 0.0, 1.0 ) * vSurfMix );

        float s = max( dot( R, sunDir ), 0.0 );
        // Glint fades out within a few metres: a swimmer's eye sits just above the water.
        vec3 glintCol = ( sunGlow + vec3( 0.0, 0.05, 0.13 ) ) * smoothstep( -0.02, 0.05, sunDir.y );
        col += glintCol * ( pow( s, 700.0 ) * 1.6 + pow( s, 50.0 ) * 0.12 ) * smoothstep( 1.5, 6.0, dist );
        float m = max( dot( R, moonDir ), 0.0 );
        col += vec3( 0.75, 0.8, 0.95 ) * ( pow( m, 500.0 ) * 0.9 + pow( m, 40.0 ) * 0.06 ) * night * smoothstep( 1.5, 6.0, dist );

        // Lamp beam on the water: cone with soft edge, falling off with distance.
        if ( lampOn > 0.0 ) {
          vec3 toP = vWorld - lampPos;
          float ld = length( toP );
          float cone = smoothstep( 0.86, 0.96, dot( toP / ld, lampDir ) );
          col += vec3( 1.0, 0.95, 0.82 ) * lampOn * cone * 0.4 * ( 0.3 + 0.7 * ndv ) / ( 1.0 + ld * ld * 0.004 );
        }

        col = mix( col, fogColor, smoothstep( fogNear, fogFar, dist ) );
        gl_FragColor = vec4( col, 1.0 );
      }`,
  }),
);
ocean.material.side = THREE.DoubleSide; // seen from below while diving
ocean.rotation.x = -Math.PI / 2;
ocean.frustumCulled = false;
ocean.renderOrder = -1;
scene.add(ocean);

function updateOcean(dt, eye) {
  oceanUniforms.time.value += dt;
  ocean.position.set(eye.x, 0, eye.z);
}
