# Changelog

## v2.0.0-alpha — A fixed world

**World**
- The world is no longer generated from a seed: every island has a fixed shape, shore and relief, the same in every game. The seed box is gone from the title screen, and saves from earlier versions are discarded.
- Coconut Island (Ilha do Coco), the home island, drawn from a plan: a ~2.8 × 1.8 km oval with a sandy front to the south, tall cliffs at the back, a bush bank, a mountain range, a freshwater lake and a placeholder village square with a fountain. New games start on its front beach beside the jet ski.
- Five more large islands around it, four of them with their own character so far: a misty forest island with a tall central range and dense woods; a brown booby island ringed by cliffs, with a landing beach in a cove; a reef island with rugged hills, loose boulders and a fringing reef (a shallow sandy lagoon, a coral crest just under the surface with passes through it, and a steep drop outside); and a dune island far to the south-east, with sand inland and dune ridges.
- 28 smaller islands scattered around the large ones and in open sea, 34 in all.
- The map has an edge: past it the water darkens and fog closes in, a notice says to turn back, and further out the screen fades and the player wakes on the nearest beach.

**Animals**
- Brown boobies replace the puffins (and their sticker). They nest on the cliff-edge rocks in twig cups held by a dry forked branch; one bird of each pair sits on the nest, and 20% of nests have two pale bluish eggs. They plunge-dive from 12–18 m with a splash, surface, float a while and fly back. They are tame: the sitting bird stays on its eggs, turns to look and honks, and its partner makes only a short loop. The booby island has a colony every ~50 m of cliff.
- Red crabs follow the day: busy in the morning and late afternoon, quieter in the midday heat, mostly buried at night. Sand flies up when they dig in or out.
- The lake has no sea life; corals grow thick on the reef crest.

**Look and feel**
- Warmer, softer colours: cream sand, yellow-green grass, rosy rock, a lighter sky and lilac shade; the golden light of morning and evening lasts longer.
- Light music played by the game itself (ukulele, marimba and bass), slower and quieter at night.
- Pause menu on Esc: overall and music volume, music on or off, mute, shadow quality; the world stops while it is open.
- Menus, notices and buttons in frosted glass with rounded letters; the start prompt is a small clicking mouse.
- New title logo in Baloo 2; the title screen shows a live view from a random beach facing the sunset, without the old still picture.
- No trees grow on cliff walls or on the shore rocks; tall cliffs get thicker rock masses with no gaps; sand only shows at beach height.

**Other**
- Sun shadows from trees, rocks and the player's surroundings; looking at the sun no longer dazzles.
- Reward card when a new sticker is found.
- Footsteps on foot, in step with the head bob and alternating left and right: a soft crunch on soil and grass, a light hiss on sand, a hard knock on rock, a splash in shallow water (recorded, CC0). Separate step rates for walking and running, with a cap for debug speed.
- Loose stones and a few boulders on the seabed, more and larger on the reef.
- Sand speckles up close, on the seabed and on beaches: sparse round grains, mostly tan, some white.
- Trees and bushes on steep slopes sit on the drawn ground instead of floating above it.

## v1.2.0-alpha — Fauna and sticker album

- Island fauna from a closed catalogue: the island seed decides which species live there, how many and how wary they are.
- Red crabs on beaches: chunky low-poly crabs that walk sideways, wander into the shallows and bury themselves in the sand now and then. They run from the walker; coconuts bounce off their shell, and a hard hit makes them raise their claws and flee.
- Puffins on cliffs 4 m or taller: seeded colonies with burrow nests on the cliff top. They fly off when the walker comes close and come back later; by day they fly out to sea, plunge in to fish, float a while and return. Take-off and landing follow a ~34° ramp out to sea, and flights keep clear of the ground. Low, grunting "arr" call.
- Migrating birds: dark V flocks crossing the sky. One every late afternoon (16:30–17:48); before that, a 12% chance of a smaller flock each daylight hour.
- Sharks in water 8 m or deeper: at most two around the player. They swim straight and curve, trail fish schools and cruise under the surface with the dorsal fin out. 40% are angry: inside 5 m of a swimmer they lunge and bite (−20% health, red screen for 2 s, "Get away from the shark!"), every 2.5 s while the swimmer stays in range.
- Journal tabs over the right page: "Islands" and "Fauna". The fauna album holds 50 sticker slots (land 16, sea 18, air 16); coming close to an animal fills its slot with a picture rendered from its model and its name, with a "New sticker" notice. Seven species so far: red crab; sardine, yellow tang, grouper, shark; puffin, migrating bird. Discovered stickers go into the save.
- The journal grows on large windows (up to 1.4×); the page-turn buttons sit at the bottom corners beside the spine, and the key hint is gone.
- Diving has no buoyancy: a still swimmer keeps its depth; Space rises, and running out of air still brings the swimmer up.
- The text check also runs on journal notes, at the end of each word and when leaving the box.
- The jet ski's racing number follows the hull curve.

## v1.1.1-alpha

- The sand notice now shows when the nose gets about 3 m from a cliff, bush bank or rocks: "Prefira desembarcar na faixa de areia." / "Better to land on a stretch of sand.", at the top for 4 s, once per island.
- Island names go through a check; a name that fails it becomes the default name.
- Esc during the island circle ends it at once, even when the same key releases the mouse.

## v1.1.0-alpha — Retro jet ski

- Jet ski redrawn in a retro style: narrower V hull with a raised, pointed bow and a low transom; cream hull with a wide coral stripe, mint deck, brown saddle seat with raised rails beside the footwells.
- Coral cowling rising from the seat to the handlebar; the steering column now holds a swept-back chrome handlebar with rounded grips.
- Tall three-panel tinted windshield with a chrome edge, round chrome headlamp at the cowling front (the headlight beam starts there and the lens glows at night), and a "7" racing roundel on each side.
- Digital speed screen on the cowling: three seven-segment digits in km/h and a bar graph, redrawn only when the shown speed changes.
- Hitting a cliff or a bush bank at speed shows a notice that landing only works on sand (at most every 15 s).
- Tent: the inside no longer stays lit at night; the fabric's shade glow fades with the daylight.

## v1.0.2-alpha — Flag editor

- Flag editor on K or the flag icon beside the journal: a 16 × 8 grid of big cells, a 16-colour palette, 14 patterns laid over the grid in the chosen colour (fill, halves, quarter, bands, cross, stripes, diagonal, saltire, triangle, disc, border, checker) and Clear. Five saved flags as tabs on the left; the one marked ★ goes on new flags. An option also restyles the flags already planted.
- Each world starts with a flag picked by the seed: one pattern in red or blue on white.
- Some designs are not allowed; they go back to the seeded flag, in the editor, the save and planted flags.
- Flags use the drawn design as a texture on a 2:1 cloth; the pole has a ball on top and a halyard tied to the cloth corners.
- Planting a flag opens the name box first; then the camera circles the island under its title ("Ilha [nome]" / "[name] Island"), with letters popping in and waving among sparkles. Esc cuts the circle short.
- R next to a planted flag renames the island.
- Save format v2: flag designs, the flag in use and each planted flag's design. Older saves load with the seeded flag.

## v1.0.1-alpha

- Clothesline beside the pitched tent: two wooden posts, a cord and a light blue towel with a dark band near each end, held by two pegs and swaying in the wind. It stands on the right of the door seen from outside, or on the left when the right side is wet; it goes away with the tent.
- Journal: the title sits on the first rule, with one blank line before the text.
- Tent: no grass grows through the floor, and the inside of the walls is orange fabric in shade instead of near black; the floor is dark grey like the bathtub skirt.
- Journal icon redrawn as a closed, softcover red notebook, larger and lower in the corner; it moves up above the speed readout while riding.
- Sound starts as soon as the title screen or the game loads, when the browser allows it (arriving by a click on the site); otherwise on the first click or key. It still pauses while the window is in the background.

## v1.0.0-alpha — First release

First build: open sea, jet ski, islands, vegetation and walking on land.

- Caribbean open sea: deep blue at a distance, turquoise when looking down; ripples, whitecaps, sky reflection and sun glint.
- Endless sea following the player; sky dome with sun.
- Low-poly jet ski in first person. The camera is fixed to the hull, so both lean and pitch together.
- Throttle, strong brake (~0.7 s from top speed, down to a stop; no reverse), steering, drift in hard turns and Shift dash.
- Free mouse look; the view eases back to centre while moving.
- Side spray, droplets and mist at speed, ported from the Namek simulator.
- Foam trail behind the jet ski.
- Synthesized two-stroke engine sound with a wide sub-octave low end and foam sound (foam ported from the Namek simulator). The speaker button toggles sound.
- Endless seeded archipelago: one island at most per 1.4 km cell, shrunk to fit so neighbours never overlap, built and dropped as the player moves. The seed comes from the title screen.
- Large irregular islands, never flat: one to three hills each, sometimes a mountain, rarely several. Low-poly terrain with sand, dry grass, grass and rock; grass in warm, light yellow-greens (stylized rather than realistic, like the terracotta rock), darker low and on steep faces, lighter up the slopes.
- Shore in runs of three kinds: beach (sand strip 7.5–42 m wide), cliff (0.5 m ledges, most common, to 22 m walls, lined with terraced, grooved rock masses in warm terracotta tones reaching below the waterline) and bush bank (earth slope with shrubs). A cliff or bush run never covers more than 30% of the island's perimeter; beach runs are free. Every island except islets has at least one beach.
- Islets (~10%): small, all rock, no beach.
- Giant islands (1.1–2.1 km radius) on a 9 km region grid, one always ahead of the spawn point: deep bays and peninsulas, mountain ranges whose peaks merge into ridges, lone mountains and many hills. Regular cells touching a giant stay empty.
- Terrain rings halve their vertex count toward the centre; trees and rocks are drawn in tiles hidden beyond their range. `shoreIsBeach()` answers per shore point.
- Turquoise shallows over light sand around islands, wider off beaches, with swash foam at the waterline.
- Swash on beaches: each wave runs 3–9 m up the sand in about 1.3 s as a sheet of white foam with a lobed, denser edge, drains back over ~5.5 s breaking into lace, and leaves darker wet sand behind its edge on the way down, which then dries; a stretch of beach takes each wave together, with only slight offsets.
- Surf where the sea meets rocky shores: foam on the water spreading ~12 m out from the rocks' waterline and fading over ~3.5 s, and two layers of soft white mist thrown up on each wave hit: a spray burst at impact, mostly below ~2 m, then a thicker low foam that follows ~0.5–0.9 s later and lingers (every ~5.5 s, fading over ~2.5 s, out of step along the coast). A low, muffled surf sound swells with each nearby hit.
- The jet ski also stops against rock masses that reach farther out than the shore apron.
- Low-poly cumulus drifting east to west with the trade winds, from small puffs to large banks, often in groups.
- The jet ski stops on contact with the shore, the seabed or the rocks off rocky shores.
- Low grass tufts (6–22 cm, spread in proportion) on every green grass face of the terrain, mountain flanks included, in seeded patches with a thin scatter between them, within 45 m of the player: one instanced mesh laid out again every few metres, lit like the ground, tips swaying in the breeze.
- Procedural coconut trees (curved trunk with deep rough rings and dark ring bands; few long, narrow, deeply arched yellow-green fronds; coconut cluster; lean seaward near beaches) and palms (straighter trunk with thin dark rings, green crownshaft; more, shorter, broader fronds held stiff and high, darker green), in three growth stages, as instanced meshes in seeded groves. Fronds start inside the trunk top, so the crown meets the trunk.
- Landing: the jet ski glides over beach shallows until its nose touches the sand, stops there and the rider steps off. Cliffs, bush banks and islets still stop it without landing.
- On foot in first person: WASD to walk (3.2 m/s), Shift to run (7.5 m/s), Space to jump (~1.7 m, quick and weighty, no head bob in the air, from the ground or shallow water), free mouse look. Feet follow the terrain up hills and mountains; climbs slow down past ~31° and slopes steeper than ~54° block the step uphill, and drops fall under gravity. Wading up to 0.9 m deep slows the stride; deeper water turns into swimming. Tree trunks block the body. Feet and coconuts follow the drawn low-poly faces rather than the smooth relief, so nothing sinks into hills; the cliff rock masses are solid ground too, so the player can stand and walk on them.
- The game starts on foot on the beach of the spawn giant nearest the origin, with the jet ski beached beside the player.
- E boards the jet ski when close ("E Board the jet ski" prompt); it turns toward the deepest water nearby, so it heads out to sea. The engine falls silent while parked and whenever the jet ski coasts to a stop; throttle or reverse starts it again.
- Loose coconuts under adult coconut trees (up to three each, toward the lean of bent trees). Large oval nuts, mostly green, about 42 × 54 cm and smoothly faceted, with a stem scar at one end (a straw-and-brown star of sepals in a darker band): the centre height follows the long axis, so rolling end over end bumps, loses speed and veers, and the nut drifts toward rolling on its side. Kicked by walking into them (stronger when running; the feet reach 0.6 m to the sides), pushed by the jet ski, roll downhill, bounce off trunks and each other, and float in the water. Dull, muffled knock on each hit. Physics adapted from the Namek dragon balls.
- Open-sea ambience on the jet ski below ~20 km/h, where the engine quiets down: a low wash swelling every ~5 s and soft, low irregular laps of water against the hull.
- Beach wave sound in step with the swash: a soft low roar as each wave runs up the sand, then a long fizz as it drains; full within ~12 m of a beach waterline, gone by ~100 m.
- Light wind on land, ported from the Namek simulator's still wind: low, soft stereo noise with slow gusts, fading in on foot and out when riding.
- G (debug, not in the help) also multiplies run speed and jump height by 10.
- F shows the list of controls (pt/en, by browser language), grouped into jet ski, on foot and general.
- Touch devices see an "in development" notice.
- Sun glint on the water fades out within a few metres of the eye, so it no longer shows as a bright blob under a swimmer's face.
- Swimming at the surface: walking into water deeper than ~1.1 m, falling from a ledge into the sea or pressing E on the jet ski while stopped (it stays where it is; E boards it again). WASD to swim, Shift to dive, Space to swim up; buoyancy brings the swimmer back up. A swimmer reaching shallow water near a low shore stands up.
- Air bar under water (40 s): out of air, the swimmer is pushed back to the surface and may dive again once a quarter of the breath is back.
- Under water: blue fog that darkens with depth, tinted screen, muffled sound, and bubbles around the swimmer plus a breath every few seconds; visibility ~85 m (bubbles ported from the Namek simulator).
- Seabed patch around the swimmer, based on the Namek sea floor: white sand in the shallows, greyer with depth, seagrass meadows, rock off cliffs and an open-sea floor around 38 m deep. Seeded seagrass, algae ribbons, sea fans and coral heads, denser on the reef off rocky shores.
- Fish around the swimmer: schools of small silver fish (~20 cm), groups of yellow reef fish (~45 cm) and lone groupers (~1.3 m). Low-poly bodies with eyes and a beating tail; groups appear mostly ahead of the swimmer, anywhere between the seabed and the surface, wander as one, turn away from shallow water, drift back when more than 20 m away and flee at close range.
- Leash: a white cord from the ankle to the jet ski's stern while swimming, sagging and floating on the surface. Not shown on land. No length limit yet.
- "Spice things up" (G, or the flame button beside the help button, drawn as an orange and yellow flame, red while on): ×10 speeds and jump height on the jet ski, on foot and swimming; the speed readout turns red. Listed in the help.
- Help button: smaller "?" above the F key.
- Kicks test contact along the body's path each frame, so a fast run (G) no longer passes through a coconut without touching it. Rolling coconuts move to the lookup tile under them as they go, so they can be kicked again right away.
- A coconut kicked faster than 9 m/s leaves a white trail, tapering and fading toward the tail, that shrinks away once the nut slows down.
- Flag: on foot, on dry ground of any island (islets included), B plants the default flag (one per island). The "B Plant the flag" prompt shows once per island, for 4 s. Elsewhere B explains that the flag needs dry land, or that the island already has one. The camera then circles the island for ~7 s with the controls locked, and a box asks for the name ("Nomeie sua ilha: [____]" / "Name your island: [____]", no fixed "Island" word, up to 20 characters, Enter confirms); the mouse is released while typing and locked again after.
- Sighted islands: an island registers once its shore comes within 1.5 km of the eye. Unnamed islands show as "?", flagged ones by their given name.
- Minimap in the bottom-left corner (2.2 km radius, north up): sighted islands with their outline, names, flags, the player and the jet ski. M opens the full map: drag to pan, wheel to zoom around the cursor (names grow with the zoom), M or Esc closes; the journal icon hides while it is open. Clicking an island name opens its journal entry. Names are sized by island kind: giant islands largest, regular ones 60%, islets 45%.
- `atlas` holds sighted islands, names and flag positions as plain data for the future save, keyed by a stable id per seed (`i<cell x>,<cell z>`, `g<region x>,<region z>` for giants).
- Map and minimap draw each sighted island as a shaded relief image (sand, greens and terracotta by height, light from the north-west, contour lines every 25 m, turquoise shallows), rebuilt from the seed rather than saved. Names and titles on the maps use the Caveat font.
- The controls list (F) is laid out in two columns, one block per group, so it fits the screen.
- Explorer's journal as a fixed-size open notebook (scaled down on small windows): leather cover, two yellow ruled pages with a margin line, handwritten font, page numbers. Entries flow down the pages as "Dia N — Descobriu a ilha [name]" / "Day N — Discovered the island [name]" with "Notas:" / "Notes:" and the notes written on the rules (up to 500 characters); an entry that would cross the last rule moves to the next page. Arrows below the notebook (or ← →) turn the spread. Notebook icon in the bottom-right corner (click or J); a red "!" over it marks entries with no notes yet, and their empty boxes glow. The key that opens the journal no longer types itself into the notes.
- Journal: J opens it, only Esc closes it; the title sits on a rule; the J key shows above the notebook icon; hints under the notebook and the map use the regular interface font.
- Sleep: Z within ~3 m of the pitched tent's walls at night ("Z Dormir" prompt) fades to black, wakes at 07:00 and restores 10% health. No blinks, fainting or death from lack of sleep. After sunset a notice says the player can sleep in the tent to recover health.
- Modern four-sided dome tent, 3.2 m square and 2 m high, low-poly with flat faces: square base, orange walls leaning in to a rounded top under a yellow fly, grey bathtub floor, two grey poles crossing corner to corner, an arched doorway up to 3/4 of the height with both yellow flaps rolled aside, a dark interior with a red-brown floor and a folded sleeping bag, and short guy lines to low stakes with orange rings at the corners. Its floor rests on the highest ground under it and the grey skirt reaches down to the lowest, so the terrain no longer pokes inside; the ground may vary by up to 45 cm.
- Campfire lit beside the pitched tent: stone ring, logs, flickering flames and a warm light, faint by day. Packing the tent puts it out (charred logs); a cold fire is removed once the player is 150 m away.
- The jet ski lamp is off while nobody rides it.
- Title screen over a live view of the game with its sound (seed 12345: beach with a coconut palm, sea and islands on the horizon; a still image of the same view shows while it loads). Game title in the sky, "Em desenvolvimento por Jesiel Ternero" with a link to GitHub and the version at the bottom, PT / EN switch (applied at once and remembered), "Continuar" with the saved day when a save exists, and "Novo jogo" (asks once before replacing a save). A random seed for each new game sits in a small editable box; any text can be pasted (digits are used as is, other text is hashed), and the same seed builds the same world. A choice reloads the page and builds the chosen world. Touch screens still show only the "in development" notice.
- Save in localStorage, versioned (`v`, with an upgrade hook for older formats): seed, day and hour, health, sighted and named islands, flags, journal entries, tent and campfires, jet ski position and heading, player position and view (on foot, swimming or riding) and language. Autosaves every 30 s, about 1 s after planting a flag, naming an island, sleeping, pitching or packing the tent and typing in the journal, and when the page is hidden or closed.
- Death (health at zero) erases the save and returns to the title screen for a new game from Day 1.
- Help panel: button to save and go back to the title screen.
