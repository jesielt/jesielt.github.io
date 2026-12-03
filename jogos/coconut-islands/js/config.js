const GAME_TITLE = 'Coconut Islands';

const CONFIG = {
  fov: 72,
  eyeHeight: 1.3,         // m, seated eye above the waterline
  eyeBack: 0.55,          // m, eye behind the jet ski origin
  lookSensitivity: 0.0022,
  lookYawMax: 1.9,        // rad, head turn limit
  lookPitchMax: 1.1,
  lookRecenter: 1.5,      // s without mouse input before the head eases back while moving
  jetski: {
    speedMax: 17,         // m/s (~61 km/h)
    speedDash: 25,        // m/s (~90 km/h)
    accel: 6,             // m/s²
    dashAccel: 9,
    brake: 24,            // m/s², S slows down to a stop (no reverse)
    debugSpeed: 250,      // m/s (900 km/h), G toggles
    debugAccel: 60,
    drag: 0.45,           // 1/s when coasting
    grip: 3.2,            // 1/s, velocity alignment with heading; lower = more drift
    turnRate: 1.5,        // rad/s at full lock
    leanMax: 0.09,        // rad
  },
  walk: {
    eyeHeight: 1.65,      // m above the feet
    speed: 3.2,           // m/s
    stepTime: 0.5,        // s per step at walking speed (head bob and footsteps)
    runStepTime: 0.3,     // s per step at running speed (Shift)
    maxStepRate: 5,       // steps/s cap, only reached at debug speed (G)
    run: 7.5,             // m/s, Shift
    jump: 8.6,            // m/s upward (~1.7 m, ~0.75 s in the air)
    debugRun: 10,         // run speed factor while G (debug) is on
    debugJump: Math.sqrt(10), // jump speed factor while G is on: 10× the height
    accel: 10,            // 1/s, velocity easing
    slowSlope: 0.6,       // rise per metre (~31°) where climbing starts to slow down
    maxSlope: 1.4,        // rise per metre (~54°); steeper ground blocks the step uphill
    steepSpeed: 0.35,     // speed fraction at maxSlope
    wadeMax: 0.9,         // m, deepest water to stand in; a swimmer stands up here
    radius: 0.35,         // m, body radius against trunks and coconuts
    gravity: 22,          // m/s², heavier than real for a snappy jump
    boardDist: 3.2,       // m from the jet ski for E to board
    beachStop: -0.04,     // m, ground height ahead of the nose where the jet ski beaches
    pitchMax: 1.45,
  },
  swim: {
    enterDepth: 1.1,      // m of water where walking turns into swimming
    speed: 1.6,           // m/s at the surface
    speedUnder: 1.9,      // m/s submerged
    accel: 3,             // 1/s, velocity easing
    dive: 1.9,            // m/s down, Shift held
    rise: 1.1,            // m/s up near the surface; no buoyancy deeper down
    riseFast: 2.6,        // m/s up, Space held or out of air
    eye: 0.22,            // m, eye above the water at the surface
    floorClear: 0.5,      // m, eye kept above the seabed
    air: 40,              // s of breath
    airRefill: 10,        // s of breath regained per s at the surface
    airResume: 0.25,      // fraction of air needed to dive again after running out
  },
  seabed: {
    radius: 100,          // m, half-size of the seabed patch around the swimmer
    step: 2,              // m, grid spacing
    rebuild: 10,          // m moved before the patch is laid out again
    plantRadius: 80,      // m
    plantCell: 1.6,       // m, at most one plant per cell
  },
  underwater: {
    fogNear: 6,           // m
    fogFar: 85,
    fogTop: '#2a9ec8',    // fog colour just under the surface
    fogDeep: '#0b3a6a',   // at fogDeepAt metres
    fogDeepAt: 35,
  },
  grass: {
    radius: 45,           // m around the eye
    cell: 1.1,            // m, at most one tuft per cell
    rebuildStep: 6,       // m moved before the field is laid out again
    pocket: 22,           // m, scale of the dense patches
    heightMin: 0.06,      // m
    heightMax: 0.22,
  },
  coconut: {
    radius: 0.21,         // m, semi-axes of the ellipsoid: radius × radius × length (green nut ~42 × 54 cm)
    length: 0.27,
    perTree: [0.3, 0.3, 0.22, 0.18], // chance of 0..3 nuts under an adult coconut tree
    gravity: 9.8,
    kickRadius: 0.6,      // m, foot reach against nuts (wider than the body against trunks)
    kick: 2.1,            // velocity gained per m/s of approach
    kickLift: 0.35,
    simDist: 30,          // m, coconuts tested against the player
    drawDist: 260,        // m
    tile: 60,             // m, lookup and culling tile
  },
  islands: {
    cliffMin: 0.5,        // m, cliff height; low ledges to walls
    shelfBeach: 0.05,     // seabed slope off beaches; low = wide shallows
    shelfCliff: 0.4,
    loadDist: 2800,       // m from the player to the island's outer shore
    unloadDist: 3600,
    stopDepth: 0.2,       // m, the jet ski stops where the ground is shallower
  },
  shore: {
    blend: 2,             // angle samples softened at each join
    shelfBush: 0.15,      // seabed slope off bush banks
    bushRise: 0.3,        // bank slope above the water
  },
  trees: {
    spacing: 220,         // m² of land per placement attempt
    spacingGiant: 330,
    maxAttempts: 4000,
    maxAttemptsGiant: 30000,
    tile: 250,            // m, culling tile
    drawDist: 1400,       // m
    treeline: 75,         // m
  },
  colors: {
    seaDeep: '#075c9a',
    seaBody: '#17a9d2',
    seaShallow: '#4ae0d2',
    seaSand: '#b4f0de',
    sand: '#f6e4b8',
    sandWet: '#dcc597',
    grass: '#9cc65a',     // low ground; tone shifts toward grassHigh with height
    grass2: '#90bc52',
    grassHigh: '#c3d27a', // upper slopes, lighter and warmer
    grassSteep: '#7fa94e', // steep faces, darker
    grassDry: '#d6cf88',
    rock: '#bd8a76',
    rockDark: '#a2725f',
    dirt: '#a5835e',
    dirtWet: '#6c5236',
    bush: '#5e9e36',
    bush2: '#76b043',
    bedSand: '#f0e4c0',   // seabed: white sand in the shallows
    bedSandDeep: '#c8c3a4',
    bedDeep: '#8e9f9c',   // open-sea floor
    bedGrass: '#7c9a4c',  // seagrass meadows
    bedRock: '#8c7b70',
    skyTop: '#4b98e0',
    horizon: '#e3f1ee',   // also the fog colour; a touch warm
    hull: '#f3ead6',      // jet ski, retro palette
    stripe: '#ef7b5c',
    deck: '#8ccfbd',
    seat: '#8a5a44',
    chrome: '#d3d6d2',
    grip: '#3b2a24',
    glass: '#a8dde0',
  },
  fogNear: 400,
  fogFar: 3500,
  time: {
    start: 8,             // h on a new game
    sunrise: 6,           // h
    sunset: 18,
    dayMinutes: 14,       // real minutes from sunrise to sunset
    nightMinutes: 6,      // real minutes from sunset to sunrise
    debugRate: 60,        // clock speed factor while T is held
    sunPeak: 1.15,        // rad, noon sun elevation; the arc leans to -z
  },
};

// Hex -> Color holding raw sRGB values, for shaders that write gl_FragColor directly.
function srgb(hex) {
  return new THREE.Color(hex).convertLinearToSRGB();
}

function smoothTo(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
