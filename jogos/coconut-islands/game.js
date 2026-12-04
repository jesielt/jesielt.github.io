// Coconut Islands: first-person exploration of a procedural tropical archipelago.
// Axes: y up, sea surface at y = 0. Units: metres, seconds, radians.

// Bumped on every push; mirror it in index.html (ASSET_STAMP and the style.css query string). See CHANGELOG.md.
const VERSION = '2.0.0-alpha';
console.log(`Coconut Islands v${VERSION}`);

// Plain scripts sharing globals, loaded in order: at load time a part may only use
// earlier parts; inside functions it may use any. Parts after 'title' wait for its choice.
const PARTS = [
  'config', // GAME_TITLE, tunable sizes, speeds and colours
  'i18n',   // pt/en strings
  'savefile', // localStorage slot, versioned format
  'title',  // title screen: language, Continue / New game, seed
  'clock',  // game day and hour, sun path
  'scene',  // renderer, scene, camera, lights
  'shadows', // sun shadow map around the player
  'sky',    // sky dome, sun, shared sky GLSL
  'ocean',  // sea surface
  'rng',    // WORLD_SEED, hashes, PRNG, value noise
  'islands', // seeded islands and giants: shape, relief, shore, streaming
  'coconut', // Coconut, the home island, from a fixed plan
  'plaza',  // placeholder village plaza and fountain on Coconut
  'islanddata', // every island but Coconut, as fixed data
  'archipelago', // builds the islands from data, world edge
  'terrain', // island terrain and shallows meshes
  'ground', // height of the drawn terrain, for feet and coconuts
  'swash',  // waves running up and down the beaches
  'chunks', // instanced props in culling tiles
  'trees',  // coconut trees and palms
  'rocks',  // rock masses on rocky shores
  'boulders', // loose boulders on land, for islands that ask for them
  'bushes', // shrubs on bush banks
  'grass',  // low grass tufts in patches around the player
  'surf',   // surf mist and the wave cycle for the sound
  'clouds', // cumulus drifting east to west
  'daylight', // sky, fog, sea and light colours by hour; moon light
  'input',  // keyboard, pointer lock, mouse look
  'jetski', // physics, rider camera
  'jetskimodel', // retro hull, seat, handlebar, windshield, speed screen, lamp
  'player', // walking, landing and boarding
  'swim',   // swimming, diving and breath
  'coconuts', // loose nuts: oval rolling physics and thud
  'nuttrail', // white trail behind fast-kicked coconuts
  'wake',   // foam trail on the water
  'spray',  // side spray, droplets and mist (ported from Namek)
  'sound',  // engine, foam and surf audio (foam ported from Namek)
  'breeze', // wind on land
  'shore',  // wave sound on beaches
  'seasound', // open-sea ambience at low speed
  'music',  // generative ukulele, marimba and bass
  'waterstepdata', // recorded splash for steps in water (base64)
  'footsteps', // steps on soil, sand, rock and water
  'seabed', // sea floor patch around the swimmer
  'seaplants', // seagrass, algae, fans and coral
  'searocks', // loose stones and boulders on the seabed
  'fish',   // schools and lone fish around the swimmer
  'fauna',  // per-island species from the seed
  'sandpuff', // sand grains thrown up by digging crabs
  'crabs',  // red beach crabs
  'boobies', // brown booby colonies on cliff tops: nests, plunge-diving trips, calls
  'migrants', // V flocks crossing the sky
  'sharks', // calm and angry sharks; fins at the surface, bites
  'leash',  // cord from the ankle to the jet ski
  'headlight', // jet ski lamp at night
  'bubbles', // bubbles under water (ported from Namek)
  'underwater', // fog, muffled sound, screen tint and air bar
  'opensea', // past the world edge: dark sea, fog, warning, waking on a beach
  'atlas',  // sighted islands, names and flags (save-ready state)
  'flagdesign', // flag designs: palette, patterns, materials
  'flag',   // flag model and planting on beach sand
  'islandbanner', // island title over the naming orbit
  'naming', // orbit around the island and the name box
  'hud',    // help panel, prompts, speed, touch notice
  'timehud', // day and hour corner, dusk notice
  'badge',  // reward card: new stickers, later achievements
  'vitals', // health, its bar, death
  'journal', // explorer's journal
  'faunapics', // sticker pictures rendered from the models
  'faunabook', // fauna album: species, discovery, pages
  'flageditor', // flag editor panel (K)
  'tentmodel', // four-sided dome tent mesh
  'tent',   // pitching and packing the tent
  'bonfire', // campfire beside the tent
  'clothesline', // clothesline with a towel beside the tent
  'drink',  // coconut water
  'sleep',  // sleep near the tent at night
  'relief', // shaded relief images of sighted islands
  'chart',  // top-down drawing shared by the minimap and the map
  'minimap', // corner minimap
  'worldmap', // full map: pan, zoom, journal hook
  'save',   // collect / restore, autosave, death, back to the title
  'options', // pause menu (Esc): volume, music, shadow quality
  'devpanel', // local-server shortcuts: jet ski to each giant or the world edge
  'loop',   // main loop (always last)
];

// Resolves once the last of `names` has run.
function loadParts(names) {
  return new Promise(done => names.forEach((name, i) => {
    const s = document.createElement('script');
    s.src = `js/${name}.js?v=${ASSET_STAMP}`; // index.html: VERSION, or a fresh stamp on a local server
    s.async = false;
    const last = i === names.length - 1;
    s.onerror = () => {
      console.error(`Coconut Islands: failed to load js/${name}.js`);
      if (last) done();
    };
    if (last) s.onload = done;
    document.body.appendChild(s);
  }));
}

import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js').then(async THREE => {
  window.THREE = THREE;
  const split = PARTS.indexOf('title') + 1;
  await loadParts(PARTS.slice(0, split));
  await titleChoice;
  loadParts(PARTS.slice(split));
});
