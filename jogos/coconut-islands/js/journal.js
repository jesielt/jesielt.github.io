// Explorer's journal: one entry per flagged island, with notes written by the player.
// `journal` is plain data, ready for the save; the heading is rebuilt in the current language.
const JOURNAL = { maxNotes: 500 };
const journal = { entries: [] }; // { id, day, notes }

const jUi = {
  box: document.getElementById('journal'),
  list: document.getElementById('journalList'),
  page: document.getElementById('journalPage'),
  heading: document.getElementById('journalHeading'),
  notes: document.getElementById('journalNotes'),
  back: document.getElementById('journalBack'),
  count: document.getElementById('journalCount'),
  open: null, // entry being edited
};
jUi.notes.maxLength = JOURNAL.maxNotes;
document.getElementById('journalTitle').textContent = t('journalTitle');
document.getElementById('journalHint').textContent = t('journalHint');
jUi.back.textContent = t('journalBack');

function addJournalEntry(id) {
  if (journal.entries.some(e => e.id === id)) return;
  journal.entries.push({ id, day: atlas.islands[id].day, notes: '' });
}

function journalHeading(e) {
  const isl = atlas.islands[e.id];
  return t('journalEntry').replace('{day}', e.day).replace('{name}', () => isl && isl.name || '?');
}

function openJournal(entry = null) {
  jUi.box.hidden = false;
  setModal('journal', code => { if (code === 'KeyJ' || code === 'Escape') closeJournal(); });
  if (document.pointerLockElement) document.exitPointerLock();
  if (entry) showJournalPage(entry); else showJournalList();
}

function closeJournal() {
  saveJournalPage();
  jUi.box.hidden = true;
  setModal(null);
  lockMouse();
}

function showJournalList() {
  saveJournalPage();
  jUi.open = null;
  jUi.page.hidden = true;
  jUi.list.hidden = false;
  jUi.list.innerHTML = '';
  if (!journal.entries.length) {
    jUi.list.innerHTML = `<p class="journal-empty">${t('journalEmpty')}</p>`;
    return;
  }
  for (const e of journal.entries) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<strong></strong><span></span>';
    b.firstChild.textContent = journalHeading(e);
    b.lastChild.textContent = e.notes;
    b.addEventListener('click', () => showJournalPage(e));
    jUi.list.appendChild(b);
  }
}

function showJournalPage(e) {
  jUi.open = e;
  jUi.list.hidden = true;
  jUi.page.hidden = false;
  jUi.heading.textContent = journalHeading(e);
  jUi.notes.value = e.notes;
  refreshJournalCount();
  jUi.notes.focus();
}

function saveJournalPage() {
  if (jUi.open) jUi.open.notes = jUi.notes.value.slice(0, JOURNAL.maxNotes);
}

function refreshJournalCount() {
  jUi.count.textContent = `${jUi.notes.value.length} / ${JOURNAL.maxNotes}`;
}

jUi.notes.addEventListener('input', () => { saveJournalPage(); refreshJournalCount(); });
// Typing keys do not reach the game; Esc goes back to the list.
jUi.notes.addEventListener('keydown', e => { if (e.key === 'Escape') showJournalList(); });
jUi.back.addEventListener('click', showJournalList);

// From the map: the island's entry, if its flag is planted.
function openJournalEntry(islandId) {
  const e = journal.entries.find(x => x.id === islandId);
  if (!e) return;
  if (ui.modal === 'map') {
    worldmap.box.hidden = true;
    worldmap.drag = null;
  }
  openJournal(e);
}

keyActions.KeyJ = () => openJournal();
