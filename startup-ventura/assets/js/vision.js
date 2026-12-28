// The vision timeline on the Impact page (2026-12-27). Words and numbers live in the page
// (preview/vision-timeline.mjs); this file draws the six pictures and moves between the steps.
(function () {
  var root = document.getElementById('vision');
  if (!root) { return; }

  // ---------- small helpers for the drawings ----------
  var D = function (d, s) { return ' style="--d:' + d + 's' + (s ? ';--t:' + s + 's' : '') + '"'; };
  var P = function (d, delay, cls, dur) { return '<path pathLength="1" class="ln draw ' + (cls || '') + '" d="' + d + '"' + D(delay, dur) + '/>'; };
  var C = function (x, y, r, delay, cls, dur) { return '<circle pathLength="1" class="ln draw ' + (cls || '') + '" cx="' + x + '" cy="' + y + '" r="' + r + '"' + D(delay, dur) + '/>'; };
  var dot = function (x, y, r, delay, cls) { return '<circle class="pop ' + (cls || 'fill') + '" cx="' + x + '" cy="' + y + '" r="' + r + '"' + D(delay) + '/>'; };
  var label = function (x, y, t, delay, anchor, cls) { return '<text class="lbl fade ' + (cls || '') + '" x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '"' + D(delay) + '>' + t + '</text>'; };
  // a small dot that keeps travelling along a path
  var mover = function (path, dur, begin, cls) { return '<circle class="mover fade ' + (cls || 'fill') + '" r="2.6"' + D(1.6) + '><animateMotion dur="' + dur + 's" begin="' + begin + 's" repeatCount="indefinite" path="' + path + '"/></circle>'; };
  var person = function (x, y, delay, s, cls) { s = s || 1; return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' + C(0, -9, 5, delay, cls, .5) + P('M-9.5,9 a9.5,9.5 0 0 1 19,0', delay + .12, cls, .5) + '</g>'; };
  var svg = function (inner, height) { return '<svg viewBox="0 0 480 ' + (height || 320) + '">' + inner + '</svg>'; };
  var value = function (x, y, t, delay, cls) { return '<text class="val fade ' + (cls || '') + '" x="' + x + '" y="' + y + '" text-anchor="middle"' + D(delay) + '>' + t + '</text>'; };
  var polar = function (cx, cy, r, deg) { var a = deg * Math.PI / 180; return [+(cx + r * Math.cos(a)).toFixed(1), +(cy + r * Math.sin(a)).toFixed(1)]; };

  // ---------- 1. the community comes together ----------
  function artCommunity() {
    var cx = 240, cy = 160, R = 104, o = '';
    var names = [['Mentors', -90], ['Investors', -30], ['Sponsors', 30], ['City', 90], ['Partners', 150], ['Volunteers', 210]];
    o += '<circle class="ln ln--soft ln--dash spin" cx="' + cx + '" cy="' + cy + '" r="134"/>';
    o += C(cx, cy, R, .2, 'ln--soft', 1.6);
    names.forEach(function (n, i) {
      var p = polar(cx, cy, R, n[1]), q = polar(cx, cy, 50, n[1]), path = 'M' + p[0] + ',' + p[1] + ' L' + q[0] + ',' + q[1];
      o += P(path, .5 + i * .12, '', .7) + mover(path, 2.6, i * .43);
      o += '<circle class="pop fill--bg ln" cx="' + p[0] + '" cy="' + p[1] + '" r="7.5"' + D(.35 + i * .12) + '/>';
      var t = polar(cx, cy, R + 24, n[1]);
      o += label(t[0], t[1] + (n[1] === 90 ? 8 : n[1] === -90 ? 0 : 4), n[0], .9 + i * .1, n[1] === -90 || n[1] === 90 ? 'middle' : (t[0] > cx ? 'start' : 'end'));
    });
    // the white Startup Ventura mark at the center, glowing on a blue disc so it shows on the light page
    o += '<defs><radialGradient id="vz-halo"><stop offset=".45" stop-color="#78B4D8" stop-opacity=".6"/><stop offset=".72" stop-color="#78B4D8" stop-opacity=".2"/><stop offset="1" stop-color="#78B4D8" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="vz-disc"><stop offset="0" stop-color="#5E97C6"/><stop offset=".55" stop-color="#30609C"/><stop offset="1" stop-color="#243C48"/></radialGradient>' +
      '<filter id="vz-glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
    o += '<g class="fade"' + D(1.3) + '><circle class="halo" cx="' + cx + '" cy="' + cy + '" r="78" fill="url(#vz-halo)"/></g>';
    o += '<g class="pop"' + D(1.2) + '><circle cx="' + cx + '" cy="' + cy + '" r="43" fill="url(#vz-disc)"/><image href="' + root.dataset.logo + '" x="' + (cx - 25) + '" y="' + (cy - 19.9) + '" width="50" height="39.9" filter="url(#vz-glow)"/></g>';
    return svg(o);
  }

  // ---------- 2. founders come ----------
  function artFounders() {
    var hx = 362, hy = 160, o = '';
    var spots = [[64, 62], [150, 44], [48, 150], [132, 126], [72, 238], [168, 214], [214, 284]];
    spots.forEach(function (s, i) {
      var path = 'M' + (s[0] + 16) + ',' + s[1] + ' Q ' + (s[0] + 120) + ',' + s[1] + ' ' + (hx - 60) + ',' + hy;
      o += P(path, .5 + i * .1, 'ln--soft ln--dash', .9) + mover(path, 3, i * .42, 'fill--hi') + person(s[0], s[1], .15 + i * .1);
    });
    o += C(hx, hy, 60, .9, '', 1.2);
    for (var i = 0; i < 12; i++) { var a = polar(hx, hy, 68, -90 + i * 30), b = polar(hx, hy, 77, -90 + i * 30); o += P('M' + a[0] + ',' + a[1] + ' L' + b[0] + ',' + b[1], 1.5 + i * .09, 'ln--hi', .3); }
    o += '<text class="num fade" x="' + hx + '" y="' + (hy + 6) + '" text-anchor="middle"' + D(1.5) + '>12</text>' + label(hx, hy + 26, 'weeks', 1.7);
    return svg(o);
  }

  // ---------- 3. they raise capital and gain resources ----------
  function artCapital() {
    var fx = 352, fy = 160, o = '';
    var rows = [[70, 'Mentors'], [160, 'Workshops'], [250, 'Investors']];
    // icons
    o += P('M62,54 h44 a6,6 0 0 1 6,6 v18 a6,6 0 0 1 -6,6 h-22 l-10,9 v-9 h-12 a6,6 0 0 1 -6,-6 v-18 a6,6 0 0 1 6,-6 z', .2, '', .9);
    o += P('M58,146 h52 v30 h-52 z M68,156 h32 M68,165 h20 M84,176 v10 M74,186 h20', .35, '', .9);
    o += C(84, 250, 17, .5, '', .8) + C(84, 250, 10.5, .7, 'ln--soft', .6) + P('M84,244 v12 M80,247 h6 a3,3 0 0 1 0,6 h-6', .9, '', .5);
    rows.forEach(function (r, i) {
      var path = 'M122,' + r[0] + ' C 220,' + r[0] + ' 230,' + fy + ' ' + (fx - 44) + ',' + fy;
      o += P(path, .9 + i * .18, i === 2 ? 'ln--hi' : '', 1) + mover(path, 2.4, i * .7, i === 2 ? 'fill--hi' : 'fill');
      o += label(84, r[0] + (i === 0 ? 46 : i === 1 ? 46 : 38), r[1], 1 + i * .15);
    });
    o += C(fx, fy, 44, 1.5, '', 1) + '<circle class="ln ln--soft ln--dash spin" cx="' + fx + '" cy="' + fy + '" r="58"/>';
    o += person(fx, fy + 4, 1.7, 1.7);
    [[-62, -50], [62, -58], [70, 44]].forEach(function (p, i) { o += P('M' + (fx + p[0] - 5) + ',' + (fy + p[1]) + ' h10 M' + (fx + p[0]) + ',' + (fy + p[1] - 5) + ' v10', 2.3 + i * .15, 'ln--hi', .4); });
    return svg(o);
  }

  // ---------- 4. they grow revenue and hire ----------
  // Bars are yearly revenue, drawn to scale. Numbers and sources: preview/vision-timeline.mjs.
  function artGrowth() {
    var rounds = JSON.parse(root.dataset.rounds), o = '', base = 184, top = rounds[rounds.length - 1][1];
    o += label(30, 14, 'Yearly revenue, top 10%', .4, 'start') + P('M30,' + base + ' H450', .1, 'ln--soft', 1);
    o += label(30, 244, 'Typical raise', 1.1, 'start', 'lbl--sky') + label(30, 308, 'Typical team', 1.4, 'start', 'lbl--hi');
    rounds.forEach(function (r, i) {
      var x = 72 + i * 84, h = +(r[1] / top * 126).toFixed(1), d = .5 + i * .22;
      o += '<rect class="ln grow" x="' + (x - 20) + '" y="' + (base - h) + '" width="40" height="' + h + '" rx="' + Math.min(3, h / 2) + '"' + D(d, 1) + '/>';
      o += value(x, base - h - 10, r[2], d + .6);
      o += label(x, base + 21, r[0], d + .3);
      o += value(x, 270, r[3], d + .8, 'val--sky');
      o += person(x - 21, 330, d + 1, .7, 'ln--hi') + value(x + 8, 336, r[4], d + 1.1, 'val--hi');
    });
    return svg(o, 346);
  }

  // ---------- 5. a few grow large ----------
  function artScale() {
    var o = '', base = 264, tall = { 3: 150, 6: 206, 9: 118 };
    o += P('M34,' + base + ' H446', .1, 'ln--soft', 1);
    for (var i = 0; i < 12; i++) {
      var x = 44 + i * 34, w = 22;
      if (tall[i]) {
        var h = tall[i], bx = x - 6, bw = w + 12, top = base - h;
        o += '<g class="grow"' + D(1.1 + (i / 3) * .25, 1.5) + '><rect class="ln ln--hi" x="' + bx + '" y="' + top + '" width="' + bw + '" height="' + h + '" rx="3"/>';
        for (var r = 0; r < Math.floor((h - 16) / 13); r++) for (var c = 0; c < 3; c++) o += '<circle class="fill--hi" cx="' + (bx + 8 + c * 9) + '" cy="' + (top + 14 + r * 13) + '" r="1.8" opacity=".85"/>';
        o += '</g>';
        if (i === 6) o += P('M' + (bx + bw / 2) + ',' + (top - 6) + ' v-22', 2.9, 'ln--hi', .4) + '<circle class="ln ln--hi pulse fade" cx="' + (bx + bw / 2) + '" cy="' + (top - 34) + '" r="5"' + D(3.1) + '/>' + dot(bx + bw / 2, top - 34, 2.6, 3.1, 'fill--hi');
      } else {
        var sh = 12 + ((i * 7) % 5) * 4;
        o += '<rect class="ln pop" x="' + x + '" y="' + (base - sh) + '" width="' + w + '" height="' + sh + '" rx="2.5"' + D(.3 + i * .06) + '/>';
      }
    }
    o += label(275, 28, 'Thousands of jobs', 3.2, 'start', 'lbl--hi') + label(34, base + 24, 'Many start', 1, 'start') + label(446, base + 24, 'A few grow large', 2.4, 'end');
    return svg(o);
  }

  // ---------- 6. jobs that make living here affordable ----------
  function artHome() {
    var o = '', g = 240;
    o += P('M20,196 C 80,150 130,188 190,168 S 300,116 352,158 S 430,170 460,146', .1, 'ln--soft', 1.6);
    o += '<g class="bob">' + C(372, 84, 22, .6, 'ln--hi', .9);
    for (var i = 0; i < 8; i++) { var a = polar(372, 84, 31, i * 45), b = polar(372, 84, 39, i * 45); o += P('M' + a[0] + ',' + a[1] + ' L' + b[0] + ',' + b[1], 1.1 + i * .06, 'ln--hi', .3); }
    o += '</g>';
    o += P('M30,' + g + ' H450', .4, '', 1.2);
    [[70, 50, 36], [150, 62, 46], [244, 50, 36]].forEach(function (h, i) {
      var x = h[0], w = h[1], ht = h[2], top = g - ht, d = .9 + i * .25;
      o += P('M' + x + ',' + g + ' V' + top + ' L' + (x + w / 2) + ',' + (top - w * .42) + ' L' + (x + w) + ',' + top + ' V' + g, d, '', .9);
      o += P('M' + (x + w / 2 - 6) + ',' + g + ' v-16 h12 v16', d + .5, '', .5);
      o += '<rect class="fade fill--hi" x="' + (x + 8) + '" y="' + (top + 6) + '" width="9" height="9" rx="1.5" opacity=".9"' + D(d + 1) + '/>';
      if (w > 55) o += '<rect class="fade fill--hi" x="' + (x + w - 17) + '" y="' + (top + 6) + '" width="9" height="9" rx="1.5"' + D(d + 1.15) + '/>';
    });
    o += person(332, g - 10, 2, 1) + person(358, g - 10, 2.15, 1) + person(345, g - 6, 2.3, .62, 'ln--hi');
    o += P('M402,' + g + ' v-26 M402,' + (g - 26) + ' c-12,-2 -14,-18 0,-22 c14,4 12,20 0,22', 2.3, '', .7);
    [0, 1, 2].forEach(function (i) { o += '<g class="drift" style="animation-delay:' + (-i * 2.2) + 's">' + P('M20,' + (262 + i * 16) + ' c18,-9 36,9 54,0 s36,9 54,0 s36,9 54,0 s36,9 54,0 s36,9 54,0 s36,9 54,0 s36,9 54,0 s36,9 54,0', 1.4 + i * .2, i === 0 ? '' : 'ln--soft', 1.6) + '</g>'; });
    o += label(30, 34, 'Ventura County', 1.6, 'start');
    return svg(o);
  }

  // ---------- moving between the steps ----------
  var ART = { community: artCommunity, founders: artFounders, capital: artCapital, growth: artGrowth, scale: artScale, home: artHome };
  var all = function (sel) { return [].slice.call(root.querySelectorAll(sel)); };
  all('[data-art]').forEach(function (box) { box.innerHTML = ART[box.dataset.art](); });

  var slides = all('.vz-slide'), dots = all('.vz-dot'), line = root.querySelector('.vz-line'), count = root.querySelector('[data-vz-count]');
  var prev = root.querySelector('[data-vz-prev]'), next = root.querySelector('[data-vz-next]'), at = -1, away = false;

  // the small travelling dots are SVG animations, which CSS cannot pause
  function run() {
    slides.forEach(function (s, i) {
      var v = s.querySelector('svg');
      if (!v.pauseAnimations) { return; }
      if (i === at && !away) { v.unpauseAnimations(); } else { v.pauseAnimations(); }
    });
  }
  function go(n) {
    n = Math.max(0, Math.min(slides.length - 1, n));
    if (n === at) { return; }
    if (at !== -1) { root.setAttribute('data-moved', ''); }
    at = n;
    slides.forEach(function (s, i) { s.classList.toggle('is-on', i === n); });
    dots.forEach(function (d, i) {
      d.classList.toggle('is-on', i === n); d.classList.toggle('is-done', i < n);
      if (i === n) { d.setAttribute('aria-current', 'step'); } else { d.removeAttribute('aria-current'); }
    });
    line.style.setProperty('--at', n);
    count.textContent = ('0' + (n + 1)).slice(-2);
    prev.disabled = n === 0; next.disabled = n === slides.length - 1;
    run();
  }

  // a tap anywhere moves on; a tap in the left fifth goes back; a swipe goes either way
  var sx = null, sy = 0, swiped = false;
  root.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; swiped = false; });
  root.addEventListener('pointerup', function (e) {
    if (sx === null) { return; }
    var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; go(at + (dx < 0 ? 1 : -1)); }
  });
  root.addEventListener('pointercancel', function () { sx = null; });
  root.addEventListener('click', function (e) {
    if (swiped) { swiped = false; e.preventDefault(); return; }
    if (e.target.closest('a')) { return; }
    var b = e.target.closest('button');
    if (b) { go(b === prev ? at - 1 : b === next ? at + 1 : +b.dataset.go); return; }
    go(at + (e.clientX < root.clientWidth * .2 ? -1 : 1));
  });
  // arrow keys work once the visitor is on one of the timeline's own buttons
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
  });

  // keep every line about 1.5 px thick however large the drawing is shown
  function scale() {
    slides.forEach(function (s) { var v = s.querySelector('svg'), w = v.getBoundingClientRect().width; if (w) { v.style.setProperty('--k', (w / 480).toFixed(4)); } });
  }
  scale();
  if (window.ResizeObserver) { new ResizeObserver(scale).observe(root); } else { window.addEventListener('resize', scale); }

  // the first drawing starts when the visitor reaches it, and everything rests while it is off screen
  if (!window.IntersectionObserver) { go(0); return; }
  new IntersectionObserver(function (entries) {
    var e = entries[entries.length - 1];
    away = !e.isIntersecting;
    root.classList.toggle('is-away', away);
    if (at === -1 && e.intersectionRatio >= .25) { go(0); } else { run(); }
  }, { threshold: [0, .25] }).observe(root);
})();
