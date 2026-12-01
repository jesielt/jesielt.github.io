// Flat plane following the player; ripples, whitecaps and sun glint are shaded per pixel in world space.
const OCEAN_SIZE = 30000;

const oceanUniforms = {
  ...SKY_UNIFORMS,
  time: { value: 0 },
  seaDeep: { value: srgb(CONFIG.colors.seaDeep) },
  seaBody: { value: srgb(CONFIG.colors.seaBody) },
  fogColor: { value: srgb(CONFIG.colors.horizon) },
  fogNear: { value: CONFIG.fogNear },
  fogFar: { value: CONFIG.fogFar },
};

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE),
  new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorld;
      void main() {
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
      uniform vec3 fogColor;
      uniform float fogNear;
      uniform float fogFar;
      varying vec3 vWorld;
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float noise( vec2 p ) {
        vec2 i = floor( p ), f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ),
                    mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
      }
      vec2 wave( vec2 p, vec2 d, float k, float w, float a ) {
        return d * cos( dot( p, d ) * k + time * w ) * a;
      }
      void main() {
        #include <logdepthbuf_fragment>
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

        float ndv = max( dot( N, V ), 0.0 );
        float fres = 0.02 + 0.98 * pow( 1.0 - ndv, 5.0 );
        vec3 R = reflect( -V, N );
        R.y = abs( R.y );

        // Steep view shows the lit turquoise body; grazing view goes deep blue and mirrors the sky.
        vec3 body = mix( seaDeep, seaBody, smoothstep( 0.05, 0.9, ndv ) );
        float patches = noise( p * 0.02 + time * 0.01 ) * 0.6 + noise( p * 0.07 ) * 0.4;
        body *= 1.0 + 0.2 * ( patches - 0.5 ) * ( 1.0 - smoothstep( 300.0, 1200.0, dist ) );
        vec3 col = mix( body, skyColor( R ), fres * 0.85 );

        // Sparse whitecaps: give a sense of speed on open sea.
        float caps = smoothstep( 0.72, 0.8, noise( p * 0.09 + vec2( time * 0.05, 0.0 ) ) )
                   * smoothstep( 0.45, 0.75, noise( p * 0.9 - time * 0.3 ) );
        col = mix( col, vec3( 0.95, 0.98, 1.0 ), caps * 0.55 * ( 1.0 - smoothstep( 40.0, 250.0, dist ) ) );

        float s = max( dot( R, sunDir ), 0.0 );
        col += vec3( 1.0, 0.97, 0.88 ) * ( pow( s, 700.0 ) * 1.6 + pow( s, 50.0 ) * 0.12 );

        col = mix( col, fogColor, smoothstep( fogNear, fogFar, dist ) );
        gl_FragColor = vec4( col, 1.0 );
      }`,
  }),
);
ocean.rotation.x = -Math.PI / 2;
ocean.frustumCulled = false;
ocean.renderOrder = -1;
scene.add(ocean);

function updateOcean(dt, eye) {
  oceanUniforms.time.value += dt;
  ocean.position.set(eye.x, 0, eye.z);
}
