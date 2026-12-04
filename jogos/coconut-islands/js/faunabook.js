// Fauna album in the journal: a sticker slot per species, grouped by land, sea and air.
// A species is discovered by coming close to one; `faunaSeen` (ids) goes into the save.
const FAUNA_BOOK = {
  slots: { land: 16, sea: 18, air: 16 }, // 50 in all; empty ones wait for new species
  columns: 5,
  check: 0.5, // s between proximity checks
};

const faunaNear = (x, y, z, eye, d) => (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 < d * d;
const fishSeen = i => eye => fishGroups.some(g => g.alive && g.sp === FISH_SPECIES[i] && faunaNear(g.x, g.y, g.z, eye, 10));
const fishPic = i => ({ mesh: () => FISH_SPECIES[i].mesh, color: () => FISH_SPECIES[i].base, yaw: Math.PI / 2, el: 0.15 });

const FAUNA_SPECIES = [
  { id: 'crab', group: 'land', name: { pt: 'Caranguejo vermelho', en: 'Red crab' },
    seen: eye => crabs.some(c => c.sink < 1 && faunaNear(c.x, c.y, c.z, eye, 8)),
    pic: { mesh: () => crabMesh, yaw: 0.5, el: 0.55 } },
  { id: 'sardine', group: 'sea', name: { pt: 'Sardinha', en: 'Sardine' }, seen: fishSeen(0), pic: fishPic(0) },
  { id: 'tang', group: 'sea', name: { pt: 'Cirurgião-amarelo', en: 'Yellow tang' }, seen: fishSeen(1), pic: fishPic(1) },
  { id: 'grouper', group: 'sea', name: { pt: 'Garoupa', en: 'Grouper' }, seen: fishSeen(2), pic: fishPic(2) },
  { id: 'shark', group: 'sea', name: { pt: 'Tubarão', en: 'Shark' },
    seen: eye => sharkList.some(s => s.alive && faunaNear(s.x, s.y, s.z, eye, 15)),
    pic: { mesh: () => sharkMesh, yaw: -Math.PI / 2 + 0.35, el: 0.2 } },
  { id: 'booby', group: 'air', name: { pt: 'Atobá-marrom', en: 'Brown booby' },
    seen: eye => boobyActive.some(c => c.birds.some(b => faunaNear(b.pos.x, b.pos.y, b.pos.z, eye, 15))),
    pic: { mesh: () => boobySitMesh, yaw: 0.6, el: 0.15 } },
  { id: 'migrant', group: 'air', name: { pt: 'Ave migrante', en: 'Migrating bird' },
    seen: eye => flock.alive && Math.hypot(flock.x - eye.x, flock.z - eye.z) < 60,
    pic: { mesh: () => migrantMesh, yaw: 0, el: -1.2 } },
];

const faunaSeen = new Set();
const faunaBook = { checkLeft: 0 };

function updateFaunaBook(dt, eye) {
  faunaBook.checkLeft -= dt;
  if (faunaBook.checkLeft > 0) return;
  faunaBook.checkLeft = FAUNA_BOOK.check;
  for (const sp of FAUNA_SPECIES) {
    if (faunaSeen.has(sp.id) || !sp.seen(eye)) continue;
    faunaSeen.add(sp.id);
    showBadge(t('faunaNew'), sp.name[LANG], faunaPic(sp));
    saveSoon();
    if (ui.modal === 'journal' && journalTab === 'fauna') renderFaunaAlbum();
  }
}

function faunaCell(sp) {
  const cell = document.createElement('div');
  cell.className = 'fcell';
  const known = !!sp && faunaSeen.has(sp.id);
  const pic = document.createElement('div');
  pic.className = 'fpic';
  if (known) {
    const img = document.createElement('img');
    img.src = faunaPic(sp);
    img.alt = '';
    pic.appendChild(img);
  } else pic.textContent = '?';
  const name = document.createElement('span');
  name.textContent = known ? sp.name[LANG] : t('faunaUnknown');
  cell.classList.toggle('known', known);
  cell.append(pic, name);
  return cell;
}

// One page per group (land, sea, air) and a closing page with the count.
function renderFaunaAlbum() {
  jUi.pages.innerHTML = '';
  for (const group of ['land', 'sea', 'air']) {
    const body = newJournalPage(), title = document.createElement('h2'), grid = document.createElement('div');
    title.textContent = t('fauna_' + group);
    grid.className = 'fgrid';
    const list = FAUNA_SPECIES.filter(sp => sp.group === group);
    for (let i = 0; i < FAUNA_BOOK.slots[group]; i++) grid.appendChild(faunaCell(list[i]));
    body.append(title, grid);
  }
  const last = newJournalPage(), p = document.createElement('p');
  p.className = 'fcount';
  const total = Object.values(FAUNA_BOOK.slots).reduce((a, b) => a + b, 0);
  p.textContent = t('faunaCount').replace('{n}', faunaSeen.size).replace('{total}', total);
  last.appendChild(p);
  const pages = jUi.pages.children;
  jUi.count = pages.length;
  for (let i = 0; i < pages.length; i++) pages[i].lastChild.textContent = i + 1;
  showSpread(jUi.spread);
}
