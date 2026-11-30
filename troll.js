/*
 * Troll: dorme data-sono segundos após carregar ou acordar; acorda com o ponteiro em cima.
 */
(function () {
  var troll = document.querySelector('.troll');
  if (!troll) return;

  var espera = (+troll.dataset.sono || 15) * 1000;
  var timer = null;

  function dormindo() { return troll.classList.contains('dormindo'); }

  function contar() {
    clearTimeout(timer);
    timer = setTimeout(function () { troll.classList.add('dormindo'); }, espera);
  }

  function acordar() {
    if (!dormindo()) return;
    troll.classList.remove('dormindo');
    // Força reiniciar a animação.
    troll.classList.remove('susto');
    void troll.offsetWidth;
    troll.classList.add('susto');
    contar();
  }

  troll.addEventListener('pointerenter', acordar);
  troll.addEventListener('pointerdown', acordar);
  troll.addEventListener('animationend', function (e) {
    if (e.animationName === 'susto') troll.classList.remove('susto');
  });

  contar();
})();
