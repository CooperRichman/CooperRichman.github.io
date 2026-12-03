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
  const BLANK = 0.1;             // blanked moves cost this fraction of a lit move
  const TAU = 0.5;               // phosphor decay time constant, seconds
  const DESIGN_W = 1520, DESIGN_H = 780, PAD = 14, MIN_S = 0.62, MAX_S = 2.2;

  const root = document.documentElement;
  const screen = document.getElementById('screen');
  const canvas = document.getElementById('trace');
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');    // crisp trace, rebuilt each frame
  const lctx = layer.getContext('2d');
  const glows = [4, 12].map(f => ({ f, c: document.createElement('canvas') }));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const compact = matchMedia('(max-width: 900px)');

  let W = 0, H = 0, dpr = 1, sc = 1, segs = [], total = 0, d = 0, chunks = [], power = true;
  let angle = MIN + 0.62 * (MAX - MIN);

  const norm = a => (a - MIN) / (MAX - MIN);
  // px/s along the trace. The t^14 term only kicks in near the end of the dial.
  const speedAt = a => { const t = norm(a); return 60 * Math.pow(90, t) + 100000 * Math.pow(t, 14); };
  const intensity = () => 1 - 0.1 * norm(angle);
  // 0 below ~93% of the dial, 1 from ~98%: the beam redraws so fast the text is simply solid.
  const steadyAmt = () => reduce ? 1 : Math.min(1, Math.max(0, (norm(angle) - 0.93) / 0.05));

  /* ---- fit the scope to the window ---- */
  function scaleNow() {
    if (compact.matches) return 1;
    const s = Math.min((innerWidth - 2 * PAD) / DESIGN_W, (innerHeight - 2 * PAD) / DESIGN_H);
    return Math.max(MIN_S, Math.min(MAX_S, s));
  }

  /* ---- text -> beam path (closed loop; the beam flies back, blanked, to the start) ---- */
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

  function resize(force) {
    const nsc = scaleNow();
    const nw = screen.clientWidth, nh = screen.clientHeight;
    if (!force && nw === W && nh === H && nsc === sc) return;
    if (!nw || !nh) return;
    const frac = total ? d / total : 0;
    W = nw; H = nh; sc = nsc; dpr = Math.min(window.devicePixelRatio || 1, 2);
    const k = dpr * sc;
    for (const c of [canvas, layer]) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    lctx.setTransform(k, 0, 0, k, 0, 0);
    for (const g of glows) {
      g.c.width = Math.max(1, Math.round(W * k / g.f));
      g.c.height = Math.max(1, Math.round(H * k / g.f));
      g.x = g.c.getContext('2d');
      g.x.imageSmoothingQuality = 'high';
    }
    build();
    d = frac * total;
    chunks = [];
  }

  function render(now, st) {
    lctx.clearRect(0, 0, W, H);
    lctx.lineJoin = 'round'; lctx.lineCap = 'butt'; lctx.lineWidth = 2.8;
    if (st < 1) {
      for (const c of chunks) {
        const a = (1 - st) * c.i * Math.exp(-((now - c.t) / 1000) / TAU);
        if (a < 0.02) continue;
        lctx.strokeStyle = `rgba(${TRACE},${a.toFixed(3)})`;
        lctx.beginPath(); tracePath(lctx, c.a, c.b); lctx.stroke();
      }
    }
    if (power && st > 0 && total > 0) {          // fully redrawn trace: one steady, even stroke
      lctx.strokeStyle = `rgba(${TRACE},${(0.95 * st).toFixed(3)})`;
      lctx.beginPath(); tracePath(lctx, 0, total); lctx.stroke();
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

    if (power && st < 1) {                        // the beam spot itself
      const p = posAt(d), a = (p.on ? 1 : 0.4) * (1 - st);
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
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const sp = speedAt(angle), st = steadyAmt();
    if (power && total > 0) {
      if (st >= 1) {
        chunks.length = 0;
        d = (d + sp * dt) % total;
      } else {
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
    }
    while (chunks.length && (now - chunks[0].t) / 1000 > TAU * 3.7) chunks.shift();
    readout.textContent = power ? (sp >= 10000 ? Math.round(sp / 1000) + 'k' : Math.round(sp)) + ' px/s' : 'off';
    render(now, st);
    requestAnimationFrame(frame);
  }

  /* ---- speed knob ---- */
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

  const ticks = document.getElementById('ticks');
  for (let i = 0; i <= 10; i++) {
    const t = document.createElement('i');
    t.style.setProperty('--a', (MIN + i * (MAX - MIN) / 10) + 'deg');
    ticks.appendChild(t);
  }

  /* SEC/DIV ring labels (decorative; the knob is parked on X-Y) */
  const ring = document.querySelector('.sec-ring');
  ['X-Y', '.5 s', '10 ms', '.1 ms', '.05 µs'].forEach((txt, i) => {
    const a = (MIN + i * (MAX - MIN) / 4) * Math.PI / 180, R = 47;
    const s = document.createElement('span');
    s.textContent = txt;
    s.style.left = (31 + R * Math.sin(a)) + 'px';
    s.style.top = (31 - R * Math.cos(a)) + 'px';
    if (i === 0) s.className = 'on';
    ring.appendChild(s);
  });

  const pbtn = document.getElementById('power');
  const pled = document.getElementById('pled');
  const led = document.getElementById('led');
  pbtn.addEventListener('click', () => {
    power = !power;
    pbtn.setAttribute('aria-pressed', power);
    pled.classList.toggle('on', power);
    led.classList.toggle('on', power);
  });

  /* ---- two coax cables: plugged into CH 1 and CH 2, hanging off the bottom of the page ---- */
  const svg = document.getElementById('cables');
  function drawCables() {
    if (compact.matches) { svg.innerHTML = ''; return; }
    const body = document.body.getBoundingClientRect();
    const yEnd = body.height + 80;
    let out = `<defs>
      <radialGradient id="plugG" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#5a5a5e"/><stop offset=".55" stop-color="#1c1c1e"/><stop offset="1" stop-color="#060606"/></radialGradient>
      <radialGradient id="bootG" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#3a3a3d"/><stop offset="1" stop-color="#070707"/></radialGradient>
    </defs>`;
    document.querySelectorAll('.bnc[data-cable]').forEach((j, i) => {
      const r = j.getBoundingClientRect();
      const x0 = r.left + r.width / 2 - body.left, y0 = r.top + r.height / 2 - body.top, R = r.width / 2;
      const x1 = x0 + (i === 0 ? -1.7 : 1.1) * R, dy = yEnd - y0;
      const dpath = `M${x0} ${y0} C${x0} ${y0 + dy * 0.3} ${x1} ${y0 + dy * 0.4} ${x1} ${yEnd}`;
      const k = R / 26;
      out += `<g style="filter:drop-shadow(0 ${3 * k}px ${4 * k}px rgba(0,0,0,.55))">
        <path d="${dpath}" fill="none" stroke="#0b0b0c" stroke-width="${R * 0.56}" stroke-linecap="round"/>
        <path d="${dpath}" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="${R * 0.1}" stroke-linecap="round" transform="translate(${-R * 0.13} 0)"/>
        <circle cx="${x0}" cy="${y0}" r="${R * 1.08}" fill="url(#plugG)" stroke="#000" stroke-width="${k}"/>
        <circle cx="${x0}" cy="${y0}" r="${R * 0.97}" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="${R * 0.12}" stroke-dasharray="${1.3 * k} ${1.3 * k}"/>
        <circle cx="${x0}" cy="${y0}" r="${R * 0.62}" fill="none" stroke="rgba(255,255,255,.13)" stroke-width="${k}"/>
        <circle cx="${x0}" cy="${y0}" r="${R * 0.5}" fill="url(#bootG)" stroke="#000" stroke-width="${k}"/>
      </g>`;
    });
    svg.innerHTML = out;
  }

  function fit() {
    root.style.setProperty('--s', scaleNow());
    resize(true);
    drawCables();
  }

  setAngle(angle);
  new ResizeObserver(() => resize(false)).observe(screen);
  addEventListener('resize', fit);
  compact.addEventListener('change', fit);
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  requestAnimationFrame(frame);
})();