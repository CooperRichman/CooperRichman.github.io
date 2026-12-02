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

  const LINES = [
    { t: 'COOPER RICHMAN',       y: 0.30, big: true },
    { t: 'COMPUTER ENGINEERING', y: 0.55 },
    { t: "UMASS AMHERST '26",    y: 0.68 }
  ];

  const MIN = -135, MAX = 135;
  const TRACE = '150,205,255';   // trace color (r,g,b). Green would be '150,255,195'.
  const BLANK = 0.1;      // blanked moves cost this fraction of a lit move
  const TAU = 0.5;        // phosphor decay time constant, seconds (short = visible redraw)
  const screen = document.getElementById('screen');
  const canvas = document.getElementById('trace');
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');    // crisp trace, rebuilt each frame
  const lctx = layer.getContext('2d');
  const glows = [4, 12].map(f => ({ f, c: document.createElement('canvas') }));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, dpr = 1, segs = [], total = 0, d = 0, chunks = [], power = true;
  let angle = MIN + 0.62 * (MAX - MIN);

  const norm = a => (a - MIN) / (MAX - MIN);
  // px/s along the trace. The t^14 term only kicks in near the end of the dial, so
  // fully maxed the beam redraws the text dozens of times a second (no visible dimming).
  const speedAt = a => { const t = norm(a); return 60 * Math.pow(90, t) + 100000 * Math.pow(t, 14); };
  const intensity = () => 1 - 0.1 * norm(angle);      // slower beam dwells longer, so brighter

  /* Text -> beam path. The path is a closed loop: after the last letter the
     beam flies back (blanked) to where it started, then draws it all again. */
  function build() {
    segs = []; total = 0;
    const sx = 0, sy = H / 2;
    let cx = sx, cy = sy;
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
    add(sx, sy, false);
  }

  function indexAt(p) {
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
  function tracePath(g, a, b) {
    let lx = NaN, ly = NaN;
    for (let i = indexAt(a); i < segs.length; i++) {
      const s = segs[i];
      if (s.start >= b) break;
      if (!s.on) continue;
      const t0 = Math.max(0, (a - s.start) / s.cost), t1 = Math.min(1, (b - s.start) / s.cost);
      const x0 = s.x0 + (s.x1 - s.x0) * t0, y0 = s.y0 + (s.y1 - s.y0) * t0;
      const x1 = s.x0 + (s.x1 - s.x0) * t1, y1 = s.y0 + (s.y1 - s.y0) * t1;
      if (Math.abs(x0 - lx) > 0.01 || Math.abs(y0 - ly) > 0.01) g.moveTo(x0, y0);
      g.lineTo(x1, y1); lx = x1; ly = y1;
    }
  }

  function resize() {
    const r = screen.getBoundingClientRect();
    const nw = Math.max(1, Math.floor(r.width)), nh = Math.max(1, Math.floor(r.height));
    if (nw === W && nh === H) return;
    const frac = total ? d / total : 0;
    W = nw; H = nh; dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [canvas, layer]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const g of glows) {
      g.c.width = Math.max(1, Math.round(W * dpr / g.f));
      g.c.height = Math.max(1, Math.round(H * dpr / g.f));
      g.x = g.c.getContext('2d');
      g.x.imageSmoothingQuality = 'high';
    }
    build();
    d = frac * total;
    chunks = reduce ? [{ a: 0, b: total, t: 0, i: 1 }] : [];
  }

  function render(now, sp) {
    lctx.clearRect(0, 0, W, H);
    lctx.lineJoin = 'round'; lctx.lineCap = 'butt'; lctx.lineWidth = 2.8;
    for (const c of chunks) {
      const a = c.i * Math.exp(-(reduce ? 0 : (now - c.t) / 1000) / TAU);
      if (a < 0.02) continue;
      lctx.strokeStyle = `rgba(${TRACE},${a.toFixed(3)})`;
      lctx.beginPath(); tracePath(lctx, c.a, c.b); lctx.stroke();
    }
    for (const g of glows) {
      g.x.clearRect(0, 0, g.c.width, g.c.height);
      g.x.drawImage(layer, 0, 0, g.c.width, g.c.height);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.9; ctx.drawImage(glows[0].c, 0, 0, W, H);
    ctx.globalAlpha = 0.7; ctx.drawImage(glows[1].c, 0, 0, W, H);
    ctx.globalAlpha = 1;   ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0, W, H);

    if (power && !reduce) {                       // the beam spot itself
      const p = posAt(d), a = p.on ? 1 : 0.4;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 20);
      g.addColorStop(0, `rgba(240,248,255,${a})`);
      g.addColorStop(0.15, `rgba(130,190,255,${a * 0.85})`);
      g.addColorStop(1, 'rgba(50,120,255,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g; ctx.fillRect(p.x - 20, p.y - 20, 40, 40);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  const readout = document.getElementById('readout');
  const led = document.getElementById('led');
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const sp = speedAt(angle);
    if (power && !reduce && total > 0) {
      const i = intensity();
      let nd = d + sp * dt;
      if (sp * dt >= total) {            // a whole redraw (or more) inside one frame
        chunks = [{ a: 0, b: total, t: now, i }];
        d = nd % total;
      } else {
        if (nd >= total) { chunks.push({ a: d, b: total, t: now, i }); nd -= total; d = 0; }
        chunks.push({ a: d, b: nd, t: now, i });
        d = nd;
      }
    }
    if (!reduce) while (chunks.length && (now - chunks[0].t) / 1000 > TAU * 3.7) chunks.shift();
    readout.textContent = power ? (sp >= 10000 ? Math.round(sp / 1000) + 'k' : Math.round(sp)) + ' px/s' : 'off';
    render(now, sp);
    requestAnimationFrame(frame);
  }

  /* ---- main knob ---- */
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
  knob.addEventListener('pointerdown', e => { knob.setPointerCapture(e.pointerId); lastPA = pointerAngle(e); e.preventDefault(); });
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

  /* tick marks around the main knob */
  const ticks = document.getElementById('ticks');
  for (let i = 0; i <= 10; i++) {
    const t = document.createElement('i');
    t.style.setProperty('--a', (MIN + i * (MAX - MIN) / 10) + 'deg');
    ticks.appendChild(t);
  }

  /* SEC/DIV ring labels (decorative; the knob is parked on X-Y) */
  const ring = document.querySelector('.sec-ring');
  ['X-Y', '.5 s', '10 ms', '.1 ms', '1 µs'].forEach((txt, i) => {
    const a = (MIN + i * (MAX - MIN) / 4) * Math.PI / 180, R = 37;
    const s = document.createElement('span');
    s.textContent = txt;
    s.style.left = (25 + R * Math.sin(a)) + 'px';
    s.style.top = (25 - R * Math.cos(a)) + 'px';
    if (i === 0) s.className = 'on';
    ring.appendChild(s);
  });

  /* power button turns the beam off and on */
  const pbtn = document.getElementById('power');
  const pled = document.getElementById('pled');
  pbtn.addEventListener('click', () => {
    power = !power;
    pbtn.setAttribute('aria-pressed', power);
    pled.classList.toggle('on', power);
    led.classList.toggle('on', power);
  });

  setAngle(angle);
  new ResizeObserver(resize).observe(screen);
  resize();
  requestAnimationFrame(frame);
})();