// Reward card: a white card with a blue edge, a gold star, an optional picture and a short chime.
// Shown for new stickers and meant for achievements; cards queue up and show one at a time.
const BADGE = { seconds: 4, chime: 0.07 };
const badgeQueue = [];
let badgeBusy = false;

const BADGE_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l3.1 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.3l-6.4 3.6 1.5-7.1L1.7 8.9l7.2-.8z"/></svg>';

const badgeEl = document.createElement('div');
badgeEl.className = 'badge';
badgeEl.setAttribute('aria-live', 'polite');
document.body.appendChild(badgeEl);

// title: small caps line; name: the big line; pic: image URL or null.
function showBadge(title, name, pic = null) {
  badgeQueue.push({ title, name, pic });
  if (!badgeBusy) nextBadge();
}

function nextBadge() {
  const b = badgeQueue.shift();
  if (!b) { badgeBusy = false; return; }
  badgeBusy = true;
  badgeEl.innerHTML = `<span class="badge-star">${BADGE_STAR}</span>`
    + '<span class="badge-spark s1"></span><span class="badge-spark s2"></span><span class="badge-spark s3"></span>'
    + (b.pic ? '<span class="badge-pic"><img alt=""></span>' : '')
    + '<span class="badge-text"><small></small><strong></strong></span>';
  if (b.pic) badgeEl.querySelector('img').src = b.pic;
  badgeEl.querySelector('small').textContent = b.title;
  badgeEl.querySelector('strong').textContent = b.name;
  badgeEl.classList.remove('shown');
  void badgeEl.offsetWidth; // restarts the pop-in
  badgeEl.classList.add('shown');
  badgeChime();
  setTimeout(() => {
    badgeEl.classList.remove('shown');
    setTimeout(nextBadge, 400);
  }, BADGE.seconds * 1000);
}

// Two soft rising bell notes.
function badgeChime() {
  if (!audio || audio.ctx.state !== 'running') return;
  const ctx = audio.ctx, t0 = ctx.currentTime;
  [[988, 0], [1480, 0.11]].forEach(([f, at]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + at;
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(BADGE.chime, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(g).connect(audio.out);
    o.start(t);
    o.stop(t + 0.65);
  });
}
