// Loose boulders on land, from the shore rock shapes (rocks.js). Islands opt in with `isl.boulders`
// (archipelago.js themes): count and size range.

function buildIslandBoulders(isl) {
  const B = isl.boulders;
  if (!rockProtos) rockProtos = Array.from({ length: ROCK.variants }, (_, v) => buildRockProto(v));
  const rng = makeRng(hash3(isl.ix, isl.iz, 0xb01d));
  const items = [];
  for (let n = 0, tries = 0; n < B.count && tries < B.count * 20; tries++) {
    const th = rng() * TAU, d = Math.sqrt(rng()) * tabAt(isl.rTab, th);
    const x = isl.cx + Math.cos(th) * d, z = isl.cz + Math.sin(th) * d;
    const h = probeIsland(isl, x, z);
    if (h < 1.5 || probe.s < probe.e + 6) continue; // on land, off the sand
    const s = rngRange(rng, B.size[0], B.size[1]);
    const v = Math.floor(rng() * ROCK.variants);
    _re.set(0, rng() * TAU, 0);
    _rq.setFromEuler(_re);
    // Sunk by a third so the base sits in the slope.
    _rm.compose(_rp.set(x, h - s * 0.35, z), _rq, _rs.set(s, s * rngRange(rng, 0.7, 1.1), s * rngRange(rng, 0.7, 1)));
    _rc.copy(ROCK_TONES[Math.floor(rng() * ROCK_TONES.length)]);
    items.push({ geo: rockProtos[v].geo, m: _rm.clone(), c: _rc.clone(), x, z });
    n++;
  }
  return chunkedInstances(isl, items, ROCK.tile, ROCK.drawDist, rockMat);
}
