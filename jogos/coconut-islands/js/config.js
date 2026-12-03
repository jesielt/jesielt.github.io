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
    cell: 1400,           // m, world grid; at most one island per cell
    chance: 0.8,          // probability of an island in a cell
    jitter: 0.1,          // centre offset from the cell centre, fraction of a cell
    radiusMin: 140,       // m, mean shore radius
    radiusMax: 420,
    shapeAmp: 0.32,       // max radial deviation of the shore, fraction of the radius
    beachWidthMin: 7.5,   // m
    beachWidthMax: 42,
    cliffMin: 0.5,        // m, cliff height; low ledges to walls
    cliffMax: 22,
    hillMin: 3,           // m, rolling ground
    hillMax: 14,
    hillPeakMin: 10,      // m, every island has 1–3 hills
    hillPeakMax: 30,
    mountainChance: 0.35,
    extraMountainChance: 0.15, // each further mountain
    miniChance: 0.1,      // islet: small, all rock, no beach
    miniRadiusMin: 18,    // m
    miniRadiusMax: 45,
    mountainMin: 60,      // m
    mountainMax: 190,
    shelfBeach: 0.05,     // seabed slope off beaches; low = wide shallows
    shelfCliff: 0.4,
    loadDist: 2800,       // m from the player to the island's outer shore
    unloadDist: 3600,
    stopDepth: 0.2,       // m, the jet ski stops where the ground is shallower
  },
  shore: {
    weights: [0.4, 0.35, 0.25],             // beach, cliff, bush
    lengths: [[0.05, 0.35], [0.04, 0.3], [0.04, 0.3]], // run length, fraction of the perimeter (cliff and bush capped at 0.3)
    giantScale: 0.5,      // shorter cliff and bush runs on giants
    blend: 2,             // angle samples softened at each join
    shelfBush: 0.15,      // seabed slope off bush banks
    bushRise: 0.3,        // bank slope above the water
  },
  giant: {
    region: 9000,         // m, grid of regions holding at most one giant island
    chance: 0.45,
    jitter: 0.12,         // centre offset from the region centre, fraction of a region
    radiusMin: 1100,      // m, mean shore radius
    radiusMax: 2100,
    shapeAmp: 0.45,       // bays and peninsulas
    mountainMin: 120,     // m, ranges and lone mountains
    mountainMax: 420,
    hillsMin: 8,
    hillsMax: 18,
    spawnGap: 900,        // m from the spawn point to the forced giant's shore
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
    seaShallow: '#2fd8cc',
    seaSand: '#b4f0de',
    sand: '#efdcae',
    sandWet: '#cdb689',
    grass: '#8cbf4a',     // low ground; tone shifts toward grassHigh with height
    grass2: '#80b444',
    grassHigh: '#a9c95c', // upper slopes, lighter and warmer
    grassSteep: '#66a03f', // steep faces, darker
    grassDry: '#bcc06c',
    rock: '#a27160',
    rockDark: '#8a5e4e',
    dirt: '#8b6b47',
    dirtWet: '#6c5236',
    bush: '#5e9e36',
    bush2: '#76b043',
    bedSand: '#f0e4c0',   // seabed: white sand in the shallows
    bedSandDeep: '#c8c3a4',
    bedDeep: '#8e9f9c',   // open-sea floor
    bedGrass: '#7c9a4c',  // seagrass meadows
    bedRock: '#8c7b70',
    skyTop: '#2a78cf',
    horizon: '#cfeaf6',   // also the fog colour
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
