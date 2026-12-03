// Explorer's journal: one entry per flagged island, with notes written by the player.
// `journal` is plain data, ready for the save; the heading is rebuilt in the current language.
// Shown as a fixed-size open notebook: entries flow down ruled pages, two pages per spread.
const JOURNAL = {
  maxNotes: 500,
  rule: 30,     // px between rules; every text line sits on one (match --rule in style.css)
  lines: 15,    // ruled lines per page body
  width: 900,   // px, notebook with its cover; scaled down to fit small windows
  height: 620,  // px, including the arrows below it
};
const journal = { entries: [] }; // { id, day, notes }

const jUi = {
  box: document.getElementById('journal'),
  pages: document.getElementById('journalPages'),
  prev: document.getElementById('journalPrev'),
  next: document.getElementById('journalNext'),
  button: document.getElementById('journalButton'),
  alert: document.getElementById('journalAlert'),
  tabs: { islands: document.getElementById('journalTabIslands'), fauna: document.getElementById('journalTabFauna') },
  spread: 0,
  count: 1, // pages
};
document.getElementById('journalHint').textContent = t('journalHint');
jUi.tabs.islands.textContent = t('journalTabIslands');
jUi.tabs.fauna.textContent = t('journalTabFauna');
let journalTab = 'islands'; // 'islands' | 'fauna'

const journalPending = e => !e.notes.trim();

function addJournalEntry(id) {
  if (journal.entries.some(e => e.id === id)) return;
  journal.entries.push({ id, day: atlas.islands[id].day, notes: '' });
  refreshJournalAlert();
}

function journalHeading(e) {
  const isl = atlas.islands[e.id];
  return t('journalEntry').replace('{day}', e.day).replace('{name}', () => isl && isl.name || '?');
}

// "!" over the corner icon while some entry has no notes.
function refreshJournalAlert() {
  jUi.alert.hidden = !journal.entries.some(journalPending);
}

function fitJournal() {
  const s = Math.min(1, innerWidth * 0.96 / JOURNAL.width, innerHeight * 0.94 / JOURNAL.height);
  jUi.box.style.setProperty('--s', s);
}
addEventListener('resize', fitJournal);

// Opens on the given entry, else the first one still to write, else the last spread.
function openJournal(entry = null) {
  jUi.box.hidden = false;
  fitJournal();
  setModal('journal', code => {
    if (code === 'Escape') closeJournal();
    else if (code === 'ArrowLeft') turnJournal(-1);
    else if (code === 'ArrowRight') turnJournal(1);
  });
  if (document.pointerLockElement) document.exitPointerLock();
  if (entry) journalTab = 'islands';
  showJournalTab(journalTab);
  if (journalTab === 'fauna') return;
  const target = entry || journal.entries.find(journalPending);
  renderJournal(target ? { id: target.id, at: target.notes.length } : null);
  if (!target) showSpread(Math.floor((jUi.count - 1) / 2));
}

// Tabs over the right page: island entries or the fauna album.
function showJournalTab(tab) {
  journalTab = tab;
  for (const [k, el] of Object.entries(jUi.tabs)) el.classList.toggle('active', k === tab);
  jUi.spread = 0;
  if (tab === 'fauna') renderFaunaAlbum();
  else renderJournal();
}

function closeJournal() {
  jUi.box.hidden = true;
  setModal(null);
  lockMouse();
}

function toggleJournal() {
  if (!ui.modal) openJournal();
}

function newJournalPage() {
  const page = document.createElement('div');
  page.className = 'jpage';
  page.innerHTML = '<div class="jpage-body"></div><small class="jpage-num"></small>';
  jUi.pages.appendChild(page);
  return page.firstChild;
}

// Textarea height in whole ruled lines (at least one).
function fitNotes(ta) {
  const R = JOURNAL.rule;
  ta.style.height = R + 'px';
  ta.style.height = Math.max(R, Math.ceil((ta.scrollHeight - 1) / R) * R) + 'px';
}

function journalBlock(e) {
  const b = document.createElement('div');
  b.className = 'jentry';
  b.innerHTML = '<p class="jhead"></p><div class="jnotes"><span class="jlabel"></span><textarea spellcheck="false" rows="1"></textarea></div>';
  b.querySelector('.jhead').textContent = journalHeading(e);
  const label = b.querySelector('.jlabel'), ta = b.querySelector('textarea');
  label.textContent = t('journalNotes');
  ta.maxLength = JOURNAL.maxNotes;
  ta.value = e.notes;
  ta.dataset.id = e.id;
  ta.classList.toggle('pending', journalPending(e));
  ta.addEventListener('input', ev => onJournalInput(e, ta, ev));
  ta.addEventListener('blur', () => cleanNotes(e, ta));
  // Typing keys do not reach the game; Esc closes.
  ta.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeJournal(); });
  return b;
}

// Lays all entries out on pages, moving a block to the next page when it would cross the last rule.
// `focus` = { id, at }: textarea to focus and caret position; its spread is shown.
function renderJournal(focus = null) {
  const bottom = JOURNAL.lines * JOURNAL.rule;
  jUi.pages.innerHTML = '';
  let body = newJournalPage();
  const title = document.createElement('h2');
  title.textContent = t('journalTitle');
  body.appendChild(title);
  if (!journal.entries.length) {
    const p = document.createElement('p');
    p.className = 'jempty';
    p.textContent = t('journalEmpty');
    body.appendChild(p);
  }
  for (const e of journal.entries) {
    const b = journalBlock(e);
    body.appendChild(b);
    const ta = b.querySelector('textarea');
    ta.style.textIndent = b.querySelector('.jlabel').offsetWidth + 6 + 'px';
    fitNotes(ta);
    if (b.offsetTop + b.offsetHeight > bottom && body.children.length > 1) {
      body = newJournalPage();
      body.appendChild(b);
    }
  }
  const pages = jUi.pages.children;
  if (pages.length % 2) newJournalPage(); // blank right page closes the last spread
  jUi.count = pages.length;
  for (let i = 0; i < pages.length; i++) pages[i].lastChild.textContent = i + 1;
  let spread = Math.min(jUi.spread, Math.floor((jUi.count - 1) / 2));
  const ta = focus && jUi.pages.querySelector(`textarea[data-id="${focus.id}"]`);
  if (ta) spread = Math.floor([...pages].indexOf(ta.closest('.jpage')) / 2);
  showSpread(spread);
  if (ta) {
    ta.focus();
    ta.setSelectionRange(focus.at, focus.at);
  }
}

function showSpread(n) {
  jUi.spread = Math.max(0, Math.min(n, Math.floor((jUi.count - 1) / 2)));
  [...jUi.pages.children].forEach((p, i) => {
    p.classList.toggle('left', i % 2 === 0);
    p.classList.toggle('shown', Math.floor(i / 2) === jUi.spread);
  });
  jUi.prev.disabled = jUi.spread === 0;
  jUi.next.disabled = jUi.spread >= Math.floor((jUi.count - 1) / 2);
}

function turnJournal(dir) {
  if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
  showSpread(jUi.spread + dir);
}

// Runs the text check at the end of a word (space, line break, paste) and when leaving the box.
function cleanNotes(e, ta) {
  const r = cleanText(ta.value, ta.selectionStart);
  if (r.text === ta.value) return;
  ta.value = r.text.slice(0, JOURNAL.maxNotes);
  if (document.activeElement === ta) ta.setSelectionRange(r.caret, r.caret);
  e.notes = ta.value;
  saveSoon();
}

// Saves as typed; lays the pages out again when the notes gain or lose a line.
function onJournalInput(e, ta, ev) {
  if (ev && (ev.inputType === 'insertLineBreak' || ev.inputType === 'insertFromPaste' || /\s/.test(ev.data || ''))) cleanNotes(e, ta);
  e.notes = ta.value.slice(0, JOURNAL.maxNotes);
  ta.classList.toggle('pending', journalPending(e));
  refreshJournalAlert();
  saveSoon();
  const h = ta.style.height;
  fitNotes(ta);
  if (ta.style.height !== h) renderJournal({ id: e.id, at: ta.selectionStart });
}

jUi.tabs.islands.addEventListener('click', () => showJournalTab('islands'));
jUi.tabs.fauna.addEventListener('click', () => showJournalTab('fauna'));
jUi.prev.addEventListener('click', () => turnJournal(-1));
jUi.next.addEventListener('click', () => turnJournal(1));
jUi.button.addEventListener('click', () => (ui.modal === 'journal' ? closeJournal() : toggleJournal()));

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

keyActions.KeyJ = toggleJournal;
