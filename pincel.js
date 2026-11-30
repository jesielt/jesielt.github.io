/*
 * Traço de pincel: SVG atrás do conteúdo, sem filtrar o texto.
 * data-traco: pilula | caixa | base | topo | lados | u
 *   data-espessura (px), data-comprimento (altura fixa, ancorada embaixo),
 *   data-ferve (hover; só com sempre = false).
 * data-tremer="px": só tremido, no próprio elemento. data-freq: ruído próprio.
 */
(function () {
  var AJUSTE = {
    espessura: 5,       // px
    variacao: 0.22,     // oscilação da espessura
    meio: 0.18,         // engrossamento do meio
    afinar: 22,         // px de ponta afinada
    pontaMin: 0.2,      // espessura na extremidade
    sobreposicao: 0.04, // formas fechadas passam do início
    tremido: 1.4,       // px
    freqTremido: 0.09,  // maior = mais miúdo
    falhas: 0.14,       // densidade
    tamFalhas: 0.55,    // maior = falhas menores
    fervura: 110,       // ms; 0 desliga
    sempre: true        // false: só data-ferve, no hover
  };

  var NS = 'http://www.w3.org/2000/svg';
  var PASSO = 1.5;  // px entre pontos amostrados
  var VERSOES = 3;  // variações do filtro na fervura

  // mulberry32.
  function sorteador(semente) {
    var a = semente >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Ruído 1D suave (interpolação por cosseno).
  function ruido1d(sorteio, comprimento, intervalo) {
    var n = Math.ceil(comprimento / intervalo) + 2, v = [];
    for (var i = 0; i < n; i++) v.push(sorteio() * 2 - 1);
    return function (d) {
      var x = d / intervalo, i = Math.floor(x), f = x - i;
      var k = (1 - Math.cos(f * Math.PI)) / 2;
      return v[i] * (1 - k) + v[i + 1] * k;
    };
  }

  function amostrar(vertices) {
    var pts = [];
    for (var i = 0; i < vertices.length - 1; i++) {
      var a = vertices[i], b = vertices[i + 1];
      var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      var n = Math.max(1, Math.round(L / PASSO));
      for (var j = 0; j < n; j++) pts.push([a[0] + dx * j / n, a[1] + dy * j / n]);
    }
    pts.push(vertices[vertices.length - 1]);
    return pts;
  }

  function retanguloArredondado(x0, y0, x1, y1, r) {
    r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
    var v = [], arcos = [
      [x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]
    ];
    v.push([x0 + r, y0]);
    arcos.forEach(function (c) {
      var passos = Math.max(2, Math.round((Math.PI * r / 2) / PASSO));
      for (var i = 0; i <= passos; i++) {
        var ang = (c[2] + 90 * i / passos) * Math.PI / 180;
        v.push([c[0] + r * Math.cos(ang), c[1] + r * Math.sin(ang)]);
      }
    });
    v.push([x0 + r, y0]);
    return v;
  }

  function formas(tipo, w, h, e, sorteio) {
    var i = e / 2;
    switch (tipo) {
      case 'pilula':
      case 'caixa': {
        var r = tipo === 'pilula' ? (h - e) / 2 : 2;
        var laco = amostrar(retanguloArredondado(i, i, w - i, h - i, r));
        laco.pop(); // repete o primeiro
        var n = laco.length, inicio = Math.floor(sorteio() * n);
        var total = Math.round(n * (1 + AJUSTE.sobreposicao)), traco = [];
        for (var k = 0; k <= total; k++) traco.push(laco[(inicio + k) % n]);
        return [traco];
      }
      case 'base': return [amostrar([[0, h - i], [w, h - i]])];
      case 'topo': return [amostrar([[0, i], [w, i]])];
      case 'lados': return [amostrar([[i, 0], [i, h]]), amostrar([[w - i, 0], [w - i, h]])];
      case 'u': return [amostrar([[i, 0], [i, h - i], [w - i, h - i], [w - i, 0]])];
    }
    return [];
  }

  // Desloca cada ponto pela normal, meia espessura para cada lado.
  function poligono(pts, e, sorteio) {
    var n = pts.length, comp = 0, dist = [0];
    for (var k = 1; k < n; k++) {
      comp += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      dist.push(comp);
    }
    var oscila = ruido1d(sorteio, comp, 38);
    var esq = [], dir = [];
    for (var j = 0; j < n; j++) {
      var a = pts[Math.max(0, j - 2)], b = pts[Math.min(n - 1, j + 2)];
      var tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      var nx = -ty / tl, ny = tx / tl;
      var d = dist[j], t = comp ? d / comp : 0;
      var ponta = Math.min(1, d / AJUSTE.afinar, (comp - d) / AJUSTE.afinar);
      ponta = AJUSTE.pontaMin + (1 - AJUSTE.pontaMin) * Math.sqrt(Math.max(0, ponta));
      var meio = 1 - AJUSTE.meio + AJUSTE.meio * Math.sin(Math.PI * t);
      var largura = e * ponta * meio * (1 + AJUSTE.variacao * oscila(d)) / 2;
      esq.push(pts[j][0] + nx * largura, pts[j][1] + ny * largura);
      dir.push(pts[j][0] - nx * largura, pts[j][1] - ny * largura);
    }
    var s = 'M' + esq[0].toFixed(1) + ' ' + esq[1].toFixed(1);
    for (var p = 2; p < esq.length; p += 2) s += 'L' + esq[p].toFixed(1) + ' ' + esq[p + 1].toFixed(1);
    for (var q = dir.length - 2; q >= 0; q -= 2) s += 'L' + dir[q].toFixed(1) + ' ' + dir[q + 1].toFixed(1);
    return s + 'Z';
  }

  function criar(nome, atributos) {
    var no = document.createElementNS(NS, nome);
    for (var k in atributos) no.setAttribute(k, atributos[k]);
    return no;
  }

  // Tremido + falhas (furos onde o ruído passa do limiar).
  function filtro(id, semente, w, h) {
    var limiar = 0.5 + (1 - AJUSTE.falhas) * 0.3, ganho = 22;
    var f = criar('filter', {
      id: id, filterUnits: 'userSpaceOnUse', x: -10, y: -10, width: w + 20, height: h + 20
    });
    f.appendChild(criar('feTurbulence', {
      type: 'fractalNoise', baseFrequency: AJUSTE.freqTremido, numOctaves: 2, seed: semente, result: 'r'
    }));
    f.appendChild(criar('feDisplacementMap', {
      in: 'SourceGraphic', in2: 'r', scale: AJUSTE.tremido * 2,
      xChannelSelector: 'R', yChannelSelector: 'G', result: 'd'
    }));
    f.appendChild(criar('feTurbulence', {
      type: 'fractalNoise', baseFrequency: AJUSTE.tamFalhas, numOctaves: 1, seed: semente + 7, result: 'g'
    }));
    f.appendChild(criar('feColorMatrix', {
      in: 'g', type: 'matrix', result: 'furos',
      values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ' + ganho + ' 0 0 0 ' + (-ganho * limiar)
    }));
    f.appendChild(criar('feComposite', { in: 'd', in2: 'furos', operator: 'out' }));
    return f;
  }

  var contador = 0;
  var defs = null; // filtros dos data-tremer

  function filtroTremido(id, semente, px, freq) {
    var f = criar('filter', { id: id, x: '-3%', y: '-15%', width: '106%', height: '130%' });
    f.appendChild(criar('feTurbulence', {
      type: 'fractalNoise', baseFrequency: freq, numOctaves: 2, seed: semente, result: 'r'
    }));
    f.appendChild(criar('feDisplacementMap', {
      in: 'SourceGraphic', in2: 'r', scale: px * 2, xChannelSelector: 'R', yChannelSelector: 'G'
    }));
    return f;
  }

  function prepararTremido(el) {
    if (!defs) {
      defs = criar('svg', { width: 0, height: 0, 'aria-hidden': 'true' });
      defs.style.cssText = 'position:absolute;width:0;height:0';
      document.body.appendChild(defs);
    }
    contador++;
    var id = 'tremido-' + contador, semente = contador * 13 + 5, px = +el.dataset.tremer || AJUSTE.tremido;
    var freq = +el.dataset.freq || AJUSTE.freqTremido;
    for (var v = 0; v < VERSOES; v++) defs.appendChild(filtroTremido(id + '-' + v, semente + v * 31, px, freq));
    el._tremido = id;
    el.style.filter = 'url(#' + id + '-0)';
  }

  function desenhar(el) {
    if (!el._traco) {
      contador++;
      el._traco = { id: 'pincel-' + contador, semente: contador * 13 + 5 };
      el.style.isolation = 'isolate';
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    }
    var info = el._traco;
    var w = el.clientWidth;
    var h = el.dataset.comprimento ? +el.dataset.comprimento : el.clientHeight;
    if (!w || !h) return;
    if (info.w === w && info.h === h) return;
    info.w = w; info.h = h;

    var e = el.dataset.espessura ? +el.dataset.espessura : AJUSTE.espessura;
    var sorteio = sorteador(info.semente);
    var svg = criar('svg', { 'aria-hidden': 'true', width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
    svg.style.cssText = 'position:absolute;left:0;' + (el.dataset.comprimento ? 'bottom:0;' : 'top:0;') +
      'z-index:-1;overflow:visible;pointer-events:none';
    for (var v = 0; v < VERSOES; v++) svg.appendChild(filtro(info.id + '-' + v, info.semente + v * 31, w, h));
    var g = criar('g', { filter: 'url(#' + info.id + '-0)', fill: '#000' });
    formas(el.dataset.traco, w, h, e, sorteio).forEach(function (pts) {
      g.appendChild(criar('path', { d: poligono(pts, e, sorteio) }));
    });
    svg.appendChild(g);
    if (info.svg) info.svg.remove();
    el.appendChild(svg);
    info.svg = svg;
    info.g = g;
  }

  // Trocar a referência do filtro força o redesenho; mudar só a semente não basta no Chrome.
  function semear(el, passo) {
    var info = el._traco;
    if (info && info.g) info.g.setAttribute('filter', 'url(#' + info.id + '-' + passo + ')');
    if (el._tremido) el.style.filter = 'url(#' + el._tremido + '-' + passo + ')';
  }

  function ferverSempre(els) {
    if (!AJUSTE.fervura) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var passo = 0;
    setInterval(function () {
      if (document.hidden) return;
      passo = (passo + 1) % VERSOES;
      els.forEach(function (el) { semear(el, passo); });
    }, AJUSTE.fervura);
  }

  function ferver(el) {
    var timer = null, passo = 0;
    function liga() {
      if (!AJUSTE.fervura || timer) return;
      timer = setInterval(function () {
        passo = (passo + 1) % VERSOES;
        semear(el, passo);
      }, AJUSTE.fervura);
    }
    function desliga() {
      clearInterval(timer); timer = null;
      passo = 0;
      semear(el, 0);
    }
    el.addEventListener('pointerenter', liga);
    el.addEventListener('pointerleave', desliga);
    el.addEventListener('focus', liga);
    el.addEventListener('blur', desliga);
  }

  function iniciar() {
    var els = document.querySelectorAll('[data-traco]');
    var obs = window.ResizeObserver ? new ResizeObserver(function (lista) {
      lista.forEach(function (r) { desenhar(r.target); });
    }) : null;
    els.forEach(function (el) {
      desenhar(el);
      if (obs) obs.observe(el);
      if (!AJUSTE.sempre && 'ferve' in el.dataset) ferver(el);
    });
    var tremem = document.querySelectorAll('[data-tremer]');
    tremem.forEach(prepararTremido);
    if (AJUSTE.sempre) ferverSempre(Array.prototype.slice.call(els).concat(Array.prototype.slice.call(tremem)));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
