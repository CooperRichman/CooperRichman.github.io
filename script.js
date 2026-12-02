(() => {
  'use strict';

  /* Stroke font on a 4x6 grid. Points are "xy" pairs; strokes split by "|". */
  const RAW = {
    A:'06,02,20,42,46|04,44', B:'06,00,30,41,42,33,03|33,44,45,36,06',
    C:'41,30,10,01,05,16,36,45', D:'00,06,26,44,42,20,00',
    E:'40,00,06,46|03,33', F:'40,00,06|03,33',
    G:'41,30,10,01,05,16,36,45,43,23', H:'00,06|40,46|03,43',
    I:'10,30|20,26|16,36', J:'40,45,36,16,05', K:'00,06|40,03,46',
    L:'00,06,46', M:'06,00,23,40,46', N:'06,00,46,40',
    O:'10,30,41,45,36,16,05,01,10', P:'06,00,30,41,42,33,03',
    Q:'10,30,41,45,36,16,05,01,10|24,46', R:'06,00,30,41,42,33,03|23,46',
    S:'41,30,10,01,02,13,33,44,45,36,16,05', T:'00,40|20,26',
    U:'00,05,16,36,45,40', V:'00,26,40', W:'00,06,23,46,40',
    X:'00,46|40,06', Y:'00,23,40|23,26', Z:'00,40,06,46',
    '0':'10,30,41,45,36,16,05,01,10', '1':'11,20,26|16,36',
    '2':'01,10,30,41,42,06,46', '3':'00,40,22,33,44,45,36,16,05',
    '4':'30,04,44|30,36', '5':'40,00,03,33,44,45,36,16,05',
    '6':'30,10,01,05,16,36,45,44,33,03', '7':'00,40,16',
    '8':'10,30,41,42,33,13,02,01,10|13,04,05,16,36,45,44,33',
    '9':'41,30,10,01,02,13,43|41,45,36,16',
    "'":'20,22', '.':'25,26', '-':'03,43', ' ':''
  };
  const GLYPHS = {};
  for (const k in RAW) {
    GLYPHS[k] = RAW[k] ? RAW[k].split('|').map(s => s.split(',').map(p => [+p[0], +p[1]])) : [];
  }

  /* y = vertical centre as a fraction of screen height, big = headline size */
  const LINES = [
    { t: 'COOPER RICHMAN',       y: 0.30, big: true },
    { t: 'COMPUTER ENGINEERING', y: 0.55 },
    { t: "UMASS AMHERST '26",    y: 0.68 }
  ];

  const MIN = -135, MAX = 135, BLANK = 0.12;
  const screen = document.getElementById('screen');
  const canvas = document.getElementById('trace');
  const ctx = canvas.getContext('2d');
  const store = document.createElement('canvas');   // holds everything drawn so far
  const sctx = store.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, dpr = 1, segs = [], total = 0, d = 0;
  let angle = MIN + 0.6 * (MAX - MIN);

  const speedAt = a => 20 * Math.pow(160, (a - MIN) / (MAX - MIN));   // px/s
  const norm = a => (a - MIN) / (MAX - MIN);

  /* Turn the text into beam segments (on = beam lit, off = blanked move). */
  function build() {
    segs = []; total = 0;
    let cx = 0, cy = H / 2;
    const add = (x, y, on) => {
      const len = Math.hypot(x - cx, y - cy);
      if (len < 0.01) return;
      const cost = on ? len : len * BLANK;
      segs.push({ x0: cx, y0: cy, x1: x, y1: y, on, start: total, cost });
      total += cost; cx = x; cy = y;
    };
    const units = t => t.length * 6 - 2;
    const sSub = Math.min(W * 0.74 / units(LINES[1].t), H * 0.07 / 6);
    const sBig = Math.min(sSub * 1.7, W * 0.8 / units(LINES[0].t), H * 0.14 / 6);

    for (const line of LINES) {
      const s = line.big ? sBig : sSub;
      const ox = (W - units(line.t) * s) / 2;
      const top = line.y * H - 3 * s;
      [...line.t].forEach((ch, i) => {
        const x = ox + i * 6 * s;
        for (const stroke of (GLYPHS[ch] || [])) {
          stroke.forEach(([px, py], j) => add(x + px * s, top + py * s, j > 0));
        }
      });
    }
  }

  function indexAt(p) {           // first segment ending after p
    let lo = 0, hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (segs[mid].start + segs[mid].cost > p) hi = mid; else lo = mid + 1;
    }
    return lo;
  }
  function posAt(p) {
    if (!segs.length) return { x: 0, y: H / 2, on: false };
    const s = segs[indexAt(p)];
    const t = Math.min(1, Math.max(0, (p - s.start) / s.cost));
    return { x: s.x0 + (s.x1 - s.x0) * t, y: s.y0 + (s.y1 - s.y0) * t, on: s.on };
  }

  function drawRange(a, b, alpha) {
    if (b <= a || !segs.length) return;
    sctx.save();
    sctx.lineCap = sctx.lineJoin = 'round';
    sctx.lineWidth = 2.2;
    sctx.strokeStyle = `rgba(110,255,170,${alpha})`;
    sctx.shadowColor = 'rgba(60,255,140,.9)';
    sctx.shadowBlur = 9;
    sctx.beginPath();
    let lx = NaN, ly = NaN;
    for (let i = indexAt(a); i < segs.length; i++) {
      const s = segs[i];
      if (s.start >= b) break;
      if (!s.on) continue;
      const t0 = Math.max(0, (a - s.start) / s.cost), t1 = Math.min(1, (b - s.start) / s.cost);
      const x0 = s.x0 + (s.x1 - s.x0) * t0, y0 = s.y0 + (s.y1 - s.y0) * t0;
      const x1 = s.x0 + (s.x1 - s.x0) * t1, y1 = s.y0 + (s.y1 - s.y0) * t1;
      if (Math.abs(x0 - lx) > 0.01 || Math.abs(y0 - ly) > 0.01) sctx.moveTo(x0, y0);
      sctx.lineTo(x1, y1); lx = x1; ly = y1;
    }
    sctx.stroke();
    sctx.restore();
  }

  const alphaNow = () => 1 - 0.5 * norm(angle);   // slower beam dwells longer = brighter

  function resize() {
    const r = screen.getBoundingClientRect();
    const nw = Math.max(1, Math.floor(r.width)), nh = Math.max(1, Math.floor(r.height));
    if (nw === W && nh === H) return;
    const frac = total ? d / total : 0;
    W = nw; H = nh; dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [canvas, store]) { c.width = W * dpr; c.height = H * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    d = reduce ? total : frac * total;
    drawRange(0, d, 0.85);
  }

  const led = document.getElementById('led');
  const readout = document.getElementById('readout');

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(store, 0, 0, W, H);
    const done = d >= total;
    const p = posAt(Math.min(d, total));
    const a = done ? 0.35 : (p.on ? 1 : 0.4);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 22);
    g.addColorStop(0, `rgba(235,255,245,${a})`);
    g.addColorStop(0.15, `rgba(120,255,180,${a * 0.85})`);
    g.addColorStop(1, 'rgba(40,255,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 22, p.y - 22, 44, 44);
    led.classList.toggle('on', !done);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const sp = speedAt(angle);
    if (d < total) {
      const nd = Math.min(total, d + sp * dt);
      drawRange(d, nd, alphaNow());
      d = nd;
    }
    readout.textContent = d < total ? Math.round(sp) + ' px/s' : 'done';
    render();
    requestAnimationFrame(frame);
  }

  /* ---- the knob ---- */
  const knob = document.getElementById('knob');
  const wrap = document.getElementById('knobWrap');

  function setAngle(a) {
    angle = Math.max(MIN, Math.min(MAX, a));
    knob.style.transform = `rotate(${angle}deg)`;
    knob.setAttribute('aria-valuenow', Math.round(norm(angle) * 100));
  }
  const pointerAngle = e => {
    const r = wrap.getBoundingClientRect();
    return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
  };
  let lastPA = null;
  knob.addEventListener('pointerdown', e => {
    knob.setPointerCapture(e.pointerId);
    lastPA = pointerAngle(e);
    e.preventDefault();
  });
  knob.addEventListener('pointermove', e => {
    if (lastPA === null) return;
    const cur = pointerAngle(e);
    let delta = cur - lastPA;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastPA = cur;
    setAngle(angle + delta);
  });
  const release = () => { lastPA = null; };
  knob.addEventListener('pointerup', release);
  knob.addEventListener('pointercancel', release);
  knob.addEventListener('wheel', e => { e.preventDefault(); setAngle(angle - e.deltaY * 0.15); }, { passive: false });
  knob.addEventListener('keydown', e => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 25, PageDown: -25 }[e.key];
    if (step) { setAngle(angle + step); e.preventDefault(); }
    else if (e.key === 'Home') { setAngle(MIN); e.preventDefault(); }
    else if (e.key === 'End') { setAngle(MAX); e.preventDefault(); }
  });

  /* tick marks around the knob */
  const ticks = document.getElementById('ticks');
  for (let i = 0; i <= 10; i++) {
    const t = document.createElement('i');
    t.style.setProperty('--a', (MIN + i * (MAX - MIN) / 10) + 'deg');
    ticks.appendChild(t);
  }

  /* retrace button */
  document.getElementById('power').addEventListener('click', () => {
    sctx.clearRect(0, 0, W, H);
    d = 0;
  });

  setAngle(angle);
  new ResizeObserver(resize).observe(screen);
  resize();
  requestAnimationFrame(frame);
})();