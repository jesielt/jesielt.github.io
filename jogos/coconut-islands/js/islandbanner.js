// Title over the orbit after naming an island: the name popping in letter by letter and waving,
// twinkling sparkles around it. Fades out before the camera is back.
const ISLAND_BANNER = {
  letterDelay: 0.06, // s between letters popping in
  sparkles: 9,
};
const islandBanner = document.getElementById('islandBanner');

function showIslandBanner(title) {
  islandBanner.innerHTML = '';
  islandBanner.classList.remove('out');
  const name = document.createElement('span');
  name.className = 'ib-name';
  [...title].forEach((ch, i) => {
    const l = document.createElement('span');
    l.className = 'ib-letter';
    l.textContent = ch === ' ' ? ' ' : ch;
    l.style.setProperty('--d', `${0.15 + i * ISLAND_BANNER.letterDelay}s`);
    l.style.setProperty('--w', `${i * 0.12}s`);
    name.append(l);
  });
  islandBanner.append(name);
  for (let i = 0; i < ISLAND_BANNER.sparkles; i++) {
    const s = document.createElement('span');
    s.className = 'ib-sparkle';
    s.textContent = '✦';
    const side = i % 2 ? 1 : -1;
    s.style.left = `${50 + side * (14 + Math.random() * 24)}%`;
    s.style.top = `${10 + Math.random() * 80}%`;
    s.style.fontSize = `${0.8 + Math.random() * 1.1}rem`;
    s.style.animationDelay = `${0.6 + Math.random() * 1.6}s`;
    islandBanner.append(s);
  }
  islandBanner.hidden = false;
}

function fadeIslandBanner() {
  islandBanner.classList.add('out');
}

function hideIslandBanner() {
  islandBanner.hidden = true;
}
