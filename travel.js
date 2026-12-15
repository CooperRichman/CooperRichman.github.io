/* Travel page, preview mode: draws the globe, sample pins and sample lists, but nothing is interactive.
   The full version (add places, cities, photos, people) is kept elsewhere until it is finished. */
(() => {
  'use strict';
  const G = window.GeoLib, $ = s => document.querySelector(s);
  if (!G) { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 0 auto;text-align:center;color:#ffd36b">globe-data.js did not load. Make sure it sits next to travel.html.</p>'); return; }

  const SAMPLE_V = ['France', 'Japan', 'Italy'], SAMPLE_W = ['Iceland', 'New Zealand', 'Peru'];   // sample data only
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const key = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').trim();
  const byName = new Map(G.countries.map(f => [key(f.properties.name), f]));
  const flat = c => (typeof c[0] === 'number' ? [c] : c.flatMap(flat));
  function anchorOf(f) {                       // middle of the biggest piece
    const g = f.geometry;
    if (g.type === 'MultiPolygon') {
      let best = null, area = -1;
      for (const c of g.coordinates) { const a = G.geoArea({ type: 'Polygon', coordinates: c }); if (a > area) { area = a; best = c; } }
      return G.geoCentroid({ type: 'Polygon', coordinates: best });
    }
    return G.geoCentroid(f);
  }

  /* land colours */
  const DRY = new Set(['Egypt', 'Libya', 'Algeria', 'Mauritania', 'Mali', 'Niger', 'Chad', 'Sudan', 'W. Sahara', 'Saudi Arabia', 'Oman', 'Yemen', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Iraq', 'Iran', 'Namibia', 'Australia', 'Jordan', 'Syria', 'Somalia', 'Turkmenistan', 'Uzbekistan', 'Afghanistan', 'Pakistan', 'Mongolia', 'Israel', 'Bahrain']);
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; }
  function landColor(f) {
    const n = f.properties.name, lat = Math.abs(anchorOf(f)[1]), v = (hash(n) - 0.5) * 14;
    let h, s, l;
    if (n === 'Antarctica' || n === 'Greenland' || lat > 70) { h = 205; s = 22; l = 88; }
    else if (DRY.has(n)) { h = 38; s = 38; l = 56 + v * 0.5; }
    else if (lat < 18) { h = 125; s = 36; l = 31 + v * 0.4; }
    else if (lat < 36) { h = 80 + v; s = 28; l = 38 + v * 0.4; }
    else if (lat < 56) { h = 105; s = 30; l = 35 + v * 0.4; }
    else { h = 128; s = 18; l = 36 + v * 0.4; }
    return 'hsl(' + h + ',' + s + '%,' + l + '%)';
  }
  G.countries.forEach(f => {
    f.__c = landColor(f); f.__ctr = G.geoCentroid(f);
    f.__rad = Math.min(Math.PI, flat(f.geometry.coordinates).reduce((m, q) => Math.max(m, G.geoDistance(f.__ctr, q)), 0) + 0.02);
  });

  const mk = (names, kind) => names.map(n => byName.get(key(n))).filter(Boolean).map(f => ({ name: f.properties.name, f, a: anchorOf(f), kind }));
  const places = mk(SAMPLE_V, 'visited').concat(mk(SAMPLE_W, 'wish'));

  /* ---------- globe ---------- */
  const canvas = $('#globe'), ctx = canvas.getContext('2d'), starsC = $('#stars'), pinLayer = $('#pins');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proj = G.geoOrthographic().clipAngle(90).precision(1.5), path = G.geoPath(proj, ctx);
  const SPHERE = { type: 'Sphere' }, GRAT = G.geoGraticule10();
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, rot = [-10, -30], ocean, light, rim, halo;

  function stars() {
    const c = starsC.getContext('2d');
    starsC.width = W * dpr; starsC.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    let s = 12345; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < Math.round(W * H / 5200); i++) {
      c.globalAlpha = 0.25 + rnd() * 0.75; c.fillStyle = rnd() < 0.15 ? '#bcd7ff' : '#fff';
      c.beginPath(); c.arc(rnd() * W, rnd() * H, 0.3 + rnd() * 1.1, 0, 7); c.fill();
    }
  }
  function layout() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    if (W > 900) { cx = W / 2; cy = H / 2 + 14; R = Math.min((W - 540) * 0.46, (H - 120) * 0.5); }
    else { const avail = H * 0.69; cx = W / 2; cy = 56 + (avail - 56) / 2; R = Math.min(W * 0.44, (avail - 80) * 0.5); }
    proj.translate([cx, cy]).scale(R);
    ocean = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.05, cx, cy, R);
    ocean.addColorStop(0, '#2f86d0'); ocean.addColorStop(0.6, '#0e4684'); ocean.addColorStop(1, '#06244a');
    light = ctx.createRadialGradient(cx - R * 0.5, cy - R * 0.5, R * 0.05, cx, cy, R * 1.2);
    light.addColorStop(0, 'rgba(255,255,255,.22)'); light.addColorStop(0.45, 'rgba(0,0,20,0)'); light.addColorStop(1, 'rgba(0,0,30,.7)');
    rim = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
    rim.addColorStop(0, 'rgba(130,200,255,0)'); rim.addColorStop(1, 'rgba(130,200,255,.2)');
    halo = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.16);
    halo.addColorStop(0, 'rgba(90,170,255,.2)'); halo.addColorStop(1, 'rgba(90,170,255,0)');
    stars();
  }
  const sane = f => f.__rad > 0.6 || path.area(f) < 0.45 * Math.PI * R * R;   // skips a mis-wound shape that would fill the whole planet

  function draw() {
    proj.rotate([rot[0], rot[1], 0]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, 7); ctx.fill();
    ctx.fillStyle = ocean; ctx.beginPath(); path(SPHERE); ctx.fill();
    ctx.beginPath(); path(GRAT); ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(225,238,215,.5)';
    const mid = [-rot[0], -rot[1]], ok = new Set();
    for (const f of G.countries) {
      if (G.geoDistance(f.__ctr, mid) - f.__rad > 1.5708 || !sane(f)) continue;
      ok.add(f); ctx.beginPath(); path(f); ctx.fillStyle = f.__c; ctx.fill(); ctx.stroke();
    }
    ctx.save(); ctx.beginPath(); path(SPHERE); ctx.clip(); ctx.fillStyle = light; ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6); ctx.restore();
    for (const [kind, fill, line] of [['wish', 'rgba(110,196,255,.3)', 'rgba(190,230,255,.75)'], ['visited', 'rgba(255,208,92,.3)', 'rgba(255,225,140,.6)']]) {
      const fs = places.filter(p => p.kind === kind && ok.has(p.f)); if (!fs.length) continue;
      ctx.beginPath(); for (const p of fs) path(p.f);
      ctx.fillStyle = fill; ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = line; ctx.lineWidth = 0.9; ctx.stroke();
    }
    ctx.save(); ctx.beginPath(); path(SPHERE); ctx.clip(); ctx.fillStyle = rim; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
  }

  /* ---------- sample pins ---------- */
  const PIN_SVG = '<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 37C15 37 2 23 2 14.5a13 13 0 1 1 26 0C28 23 15 37 15 37z" fill="var(--fill)" stroke="var(--edge)" stroke-width="2"/><circle cx="15" cy="14.5" r="5" fill="#fff" fill-opacity=".9"/></svg>';
  const pins = places.map(p => {
    const el = document.createElement('div'); el.className = 'pin' + (p.kind === 'wish' ? ' wish' : ''); el.innerHTML = PIN_SVG; pinLayer.appendChild(el);
    return { el, a: p.a, hidden: false };
  });
  const smooth = t => t * t * (3 - 2 * t);
  function updatePins() {
    const mid = [-rot[0], -rot[1]];
    for (const b of pins) {
      const t = clamp((Math.cos(G.geoDistance(b.a, mid)) - 0.02) / 0.4, 0, 1), q = t > 0 ? proj(b.a) : null;
      if (!q) { if (!b.hidden) { b.el.style.visibility = 'hidden'; b.hidden = true; } continue; }
      if (b.hidden) { b.el.style.visibility = ''; b.hidden = false; }
      b.el.style.opacity = Math.min(1, t * 2.2).toFixed(2);
      b.el.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px) scale(' + (0.12 + 0.88 * smooth(t)).toFixed(3) + ')';
    }
  }

  /* ---------- sample lists (all disabled) ---------- */
  function fillList(ul, cnt, kind) {
    const items = places.filter(p => p.kind === kind).sort((a, b) => a.name.localeCompare(b.name));
    cnt.textContent = '(' + items.length + ')';
    for (const p of items) {
      const b = document.createElement('button'); b.type = 'button'; b.disabled = true; b.tabIndex = -1;
      b.append(p.name); const t = document.createElement('span'); t.className = 'tag2'; t.textContent = 'sample'; b.append(t);
      const li = document.createElement('li'); li.append(b); ul.append(li);
    }
  }
  fillList($('#listV'), $('#cV'), 'visited'); fillList($('#listW'), $('#cW'), 'wish');
  $('#count').textContent = 'preview · sample data';

  /* ---------- everything is blocked: clicking it only explains why ---------- */
  const toastEl = $('#toast'); let tt = 0;
  const toast = msg => { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('show'), 2800); };
  const nope = () => toast('Not available yet. This page is still being built.');
  for (const el of document.querySelectorAll('.places, .tools')) { const s = document.createElement('div'); s.className = 'shield'; s.addEventListener('click', nope); el.append(s); }
  $('#gshield').addEventListener('click', nope);
  $('#gshield').addEventListener('wheel', e => e.preventDefault(), { passive: false });

  const soon = $('#soon');
  $('#soonOk').addEventListener('click', () => soon.close());
  soon.addEventListener('click', e => { if (e.target === soon) soon.close(); });
  if (soon.showModal) soon.showModal(); else soon.setAttribute('open', '');

  addEventListener('resize', layout);
  layout();
  let last = performance.now();
  (function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduce) rot[0] += 7 * dt;
    draw(); updatePins(); requestAnimationFrame(frame);
  })(last);
})();