(() => {
  'use strict';
  const G = window.GeoLib;

  /* =====================================================================
     EDIT THIS LIST. One entry per country you have visited.
       name   - country name (common names work: "United States", "UK", "Czech Republic"...)
       emoji  - shown in the bubble when there is no photo yet (optional)
       photos - image URLs, or { src: "url", caption: "text" }
       album  - link to a full album (optional)
       lat/lon - optional: where the bubbles start (default: the country's middle)
     The five entries below are EXAMPLES with placeholder pictures. Replace them.
     ===================================================================== */
  const ph = (t, hue) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="hsl(' + hue + ',60%,45%)"/><stop offset="1" stop-color="hsl(' + ((hue + 50) % 360) + ',65%,25%)"/></linearGradient></defs>' +
    '<rect width="1200" height="800" fill="url(#g)"/><text x="600" y="400" fill="#fff" font-family="Helvetica,Arial,sans-serif" font-size="64" font-weight="700" text-anchor="middle">' + t +
    '</text><text x="600" y="470" fill="#ffffffcc" font-family="Helvetica,Arial,sans-serif" font-size="30" text-anchor="middle">placeholder photo: replace in travel.js</text></svg>');
  const PLACES = [
    { name: 'United States', emoji: '🗽', photos: [ph('United States', 210), { src: ph('United States 2', 20), caption: 'Add a caption here' }] },
    { name: 'France',        emoji: '🥐', photos: [ph('France', 340)] },
    { name: 'Italy',         emoji: '🍕', photos: [ph('Italy', 120), ph('Italy 2', 150)] },
    { name: 'Japan',         emoji: '🗼', photos: [ph('Japan', 0)] },
    { name: 'Singapore',     emoji: '🌴', photos: [] }
  ];
  /* ===================================================================== */

  const ALIASES = {
    'united states': 'United States of America', 'usa': 'United States of America', 'us': 'United States of America', 'america': 'United States of America',
    'uk': 'United Kingdom', 'great britain': 'United Kingdom', 'england': 'United Kingdom', 'scotland': 'United Kingdom', 'wales': 'United Kingdom',
    'czech republic': 'Czechia', 'dominican republic': 'Dominican Rep.', 'bosnia': 'Bosnia and Herz.', 'north macedonia': 'Macedonia',
    'eswatini': 'eSwatini', 'swaziland': 'eSwatini', 'ivory coast': "Côte d'Ivoire", 'vatican city': 'Vatican', 'cape verde': 'Cabo Verde',
    'uae': 'United Arab Emirates', 'burma': 'Myanmar', 'turkiye': 'Turkey', 'faroe islands': 'Faeroe Is.', 'drc': 'Dem. Rep. Congo',
    'democratic republic of the congo': 'Dem. Rep. Congo', 'republic of the congo': 'Congo', 'south sudan': 'S. Sudan', 'east timor': 'Timor-Leste',
    'solomon islands': 'Solomon Is.', 'cayman islands': 'Cayman Is.', 'french polynesia': 'Fr. Polynesia', 'central african republic': 'Central African Rep.',
    'equatorial guinea': 'Eq. Guinea', 'sao tome and principe': 'São Tomé and Principe', 'st lucia': 'Saint Lucia', 'korea': 'South Korea',
    'antigua and barbuda': 'Antigua and Barb.', 'st kitts and nevis': 'St. Kitts and Nevis', 'macau': 'Macao', 'west bank': 'Palestine'
  };
  const key = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').trim();
  const byName = new Map(G.countries.map(f => [key(f.properties.name), f]));
  const findCountry = n => byName.get(key(n)) || byName.get(key(ALIASES[key(n)] || ''));

  function anchorOf(f) {                       // middle of the biggest piece (so Alaska/Hawaii don't drag the USA west)
    const g = f.geometry;
    if (g.type === 'MultiPolygon') {
      let best = null, area = -1;
      for (const c of g.coordinates) {
        const a = G.geoArea({ type: 'Polygon', coordinates: c });
        if (a > area) { area = a; best = c; }
      }
      return G.geoCentroid({ type: 'Polygon', coordinates: best });
    }
    return G.geoCentroid(f);
  }
  const photoSrc = p => (typeof p === 'string' ? p : p && p.src) || '';

  const places = [];
  for (const p of PLACES) {
    const f = findCountry(p.name);
    const anchor = (p.lat != null && p.lon != null) ? [p.lon, p.lat] : (f ? anchorOf(f) : null);
    if (!anchor) { console.warn('travel.js: could not find "' + p.name + '". Add lat/lon or check the spelling.'); continue; }
    places.push(Object.assign({ label: p.name, photos: [], emoji: '', album: '' }, p, { feature: f || null, anchor, next: 0.5 + Math.random() * 3 }));
  }
  console.info('Country names you can use in travel.js:', G.countries.map(f => f.properties.name).sort().join(', '));

  /* ---------- land colours ---------- */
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
  const flat = c => (typeof c[0] === 'number' ? [c] : c.flatMap(flat));
  G.countries.forEach(f => {
    f.__c = landColor(f);
    f.__ctr = G.geoCentroid(f);
    f.__rad = Math.min(Math.PI, flat(f.geometry.coordinates).reduce((m, q) => Math.max(m, G.geoDistance(f.__ctr, q)), 0) + 0.02);
  });
  const visited = places.filter(p => p.feature);
  const visitedSet = new Set(visited.map(p => p.feature));

  /* ---------- canvas ---------- */
  const canvas = document.getElementById('globe');
  const ctx = canvas.getContext('2d');
  const starsC = document.getElementById('stars');
  const layer = document.getElementById('bubbles');
  const tip = document.getElementById('tip');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proj = G.geoOrthographic().clipAngle(90).precision(1.5);
  const path = G.geoPath(proj, ctx);
  const SPHERE = { type: 'Sphere' }, GRAT = G.geoGraticule10();

  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, zoom = 1;
  let rot = [78, -24];                                   // start looking at North America
  let ocean, light, rim, halo;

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
    const wide = W > 900, spaceW = wide ? W - 250 : W;
    cx = wide ? 250 + spaceW / 2 : W / 2; cy = H / 2 + 14;
    R = Math.min(spaceW * 0.44, (H - 120) * 0.5) * zoom;
    proj.translate([cx, cy]).scale(R);
    ocean = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.05, cx, cy, R);
    ocean.addColorStop(0, '#2f86d0'); ocean.addColorStop(0.6, '#0e4684'); ocean.addColorStop(1, '#06244a');
    light = ctx.createRadialGradient(cx - R * 0.5, cy - R * 0.5, R * 0.05, cx, cy, R * 1.2);
    light.addColorStop(0, 'rgba(255,255,255,.22)'); light.addColorStop(0.45, 'rgba(0,0,20,0)'); light.addColorStop(1, 'rgba(0,0,30,.7)');
    rim = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
    rim.addColorStop(0, 'rgba(130,200,255,0)'); rim.addColorStop(1, 'rgba(130,200,255,.38)');
    halo = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.2);
    halo.addColorStop(0, 'rgba(90,170,255,.5)'); halo.addColorStop(1, 'rgba(90,170,255,0)');
    stars();
  }

  const centre = () => [-rot[0], -rot[1]];
  const visible = (p, lim) => G.geoDistance(p, centre()) < (lim || Math.PI / 2);

  function draw(t) {
    proj.rotate([rot[0], rot[1], 0]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.2, 0, 7); ctx.fill();
    ctx.beginPath(); path(SPHERE); ctx.fillStyle = ocean; ctx.fill();
    ctx.beginPath(); path(GRAT); ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(8,22,12,.5)';
    const mid = centre();
    for (const f of G.countries) { if (visitedSet.has(f) || G.geoDistance(f.__ctr, mid) - f.__rad > 1.5708) continue; ctx.beginPath(); path(f); ctx.fillStyle = f.__c; ctx.fill(); ctx.stroke(); }
    ctx.save(); ctx.beginPath(); path(SPHERE); ctx.clip(); ctx.fillStyle = light; ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6); ctx.restore();
    if (visited.length) {                                        // lit-up countries glow on top of the shading
      const pulse = 0.5 + 0.5 * Math.sin(t / 700);
      ctx.save();
      ctx.shadowColor = 'rgba(255,196,70,.95)'; ctx.shadowBlur = (12 + 8 * pulse) * dpr;
      ctx.beginPath(); for (const p of visited) path(p.feature);
      ctx.fillStyle = 'rgba(255,208,92,' + (0.8 + 0.15 * pulse).toFixed(2) + ')'; ctx.fill();
      ctx.restore();
      ctx.beginPath(); for (const p of visited) path(p.feature);
      ctx.strokeStyle = 'rgba(255,247,205,.9)'; ctx.lineWidth = 1.1; ctx.stroke();
    }
    for (const p of places) if (!p.feature && visible(p.anchor)) {   // countries too small for the map: glowing dot
      const q = proj(p.anchor); if (!q) continue;
      const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 12);
      g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.35, 'rgba(255,200,80,.9)'); g.addColorStop(1, 'rgba(255,190,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 12, 0, 7); ctx.fill();
    }
    ctx.save(); ctx.beginPath(); path(SPHERE); ctx.clip(); ctx.fillStyle = rim; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
  }

  /* ---------- bubbles ---------- */
  const bubbles = [];
  const MAX_BUBBLES = 18;
  let anyHover = false;
  function spawn(p) {
    const q = proj(p.anchor); if (!q) return;
    const size = 46 + Math.random() * 26;
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'bubble'; el.dataset.name = p.label; el.style.setProperty('--s', size + 'px');
    el.setAttribute('aria-label', 'Photos from ' + p.label);
    const img = document.createElement('span'); img.className = 'bimg';
    const first = photoSrc(p.photos[0]);
    if (first) img.style.backgroundImage = 'url(' + JSON.stringify(first) + ')'; else img.textContent = p.emoji || p.label[0];
    el.appendChild(img); layer.appendChild(el);
    const b = { el, p, size, x: q[0], y: q[1], age: 0, life: 6 + Math.random() * 3, rise: 28 + Math.random() * 26, phase: Math.random() * 6.28,
                drift: ((q[0] - cx) / R) * 22, hover: false };
    el.addEventListener('pointerenter', () => { b.hover = true; });
    el.addEventListener('pointerleave', () => { b.hover = false; });
    el.addEventListener('focus', () => { b.hover = true; });
    el.addEventListener('blur', () => { b.hover = false; });
    el.addEventListener('click', () => openGallery(p));
    bubbles.push(b);
  }
  function stepBubbles(dt) {
    anyHover = false;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      if (b.hover) anyHover = true; else {
        b.age += dt; b.y -= b.rise * dt; b.x += (b.drift + Math.sin(b.age * 1.8 + b.phase) * 16) * dt;
      }
      if (b.age >= b.life) { b.el.remove(); bubbles.splice(i, 1); continue; }
      const grow = Math.min(1, b.age / 0.6), s = b.hover ? 1.12 : 0.25 + 0.75 * (1 - Math.pow(1 - grow, 3));
      const fade = Math.min(1, b.age / 0.4) * Math.min(1, (b.life - b.age) / 1.2);
      b.el.style.opacity = b.hover ? 1 : fade.toFixed(3);
      b.el.style.transform = 'translate(' + (b.x - b.size / 2).toFixed(1) + 'px,' + (b.y - b.size / 2).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    }
  }
  function scheduleBubbles(dt) {
    if (reduce || gallery.open) return;
    for (const p of places) {
      p.next -= dt;
      if (p.next > 0) continue;
      p.next = 1.8 + Math.random() * 2.8;
      if (bubbles.length < MAX_BUBBLES && visible(p.anchor, 1.3)) spawn(p);
    }
  }

  /* ---------- gallery ---------- */
  const gallery = document.getElementById('gallery');
  const gImg = document.getElementById('gImg'), gCap = document.getElementById('gCap'), gNum = document.getElementById('gNum');
  const gPrev = document.getElementById('gPrev'), gNext = document.getElementById('gNext'), gAlbum = document.getElementById('gAlbum');
  let cur = null, idx = 0;
  function showPhoto() {
    const list = cur.photos, p = list[idx];
    if (!list.length) {
      gImg.removeAttribute('src'); gImg.alt = ''; gImg.style.display = 'none';
      gCap.textContent = 'No photos yet. Add image links for ' + cur.label + ' in travel.js.'; gNum.textContent = '';
    } else {
      gImg.style.display = ''; gImg.src = photoSrc(p); gImg.alt = (typeof p === 'object' && p.caption) || ('Photo ' + (idx + 1) + ' from ' + cur.label);
      gCap.textContent = (typeof p === 'object' && p.caption) || ''; gNum.textContent = (idx + 1) + ' / ' + list.length;
    }
    gPrev.disabled = idx <= 0; gNext.disabled = idx >= list.length - 1;
  }
  function openGallery(p) {
    cur = p; idx = 0;
    document.getElementById('gTitle').textContent = p.label;
    gAlbum.hidden = !p.album; if (p.album) gAlbum.href = p.album;
    showPhoto(); if (!gallery.open) gallery.showModal();
  }
  gPrev.addEventListener('click', () => { if (idx > 0) { idx--; showPhoto(); } });
  gNext.addEventListener('click', () => { if (idx < cur.photos.length - 1) { idx++; showPhoto(); } });
  gallery.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') gPrev.click(); else if (e.key === 'ArrowRight') gNext.click();
  });
  gallery.addEventListener('click', e => { if (e.target === gallery) gallery.close(); });   // click outside closes
  gImg.addEventListener('error', () => { gCap.textContent = 'This image could not be loaded. Check the link in travel.js.'; });
  gallery.addEventListener('close', () => { lastInput = performance.now(); });

  /* ---------- list of countries ---------- */
  const list = document.getElementById('list');
  document.getElementById('count').textContent = places.length + (places.length === 1 ? ' country' : ' countries');
  for (const p of places.slice().sort((a, b) => a.label.localeCompare(b.label))) {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.textContent = (p.emoji ? p.emoji + '  ' : '') + p.label;
    b.addEventListener('click', () => flyTo(p, () => openGallery(p)));
    li.appendChild(b); list.appendChild(li);
  }

  /* ---------- spinning, dragging, zooming ---------- */
  let spin = 0, lastInput = -1e9, dragging = false, vx = 0, vy = 0, fly = null, down = null;
  const SPIN_DPS = 7;                                       // degrees per second of idle rotation
  const ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const clampLat = v => Math.max(-90, Math.min(90, v));
  function flyTo(p, then) {
    const target = [-p.anchor[0], clampLat(-p.anchor[1] * 0.85)];
    fly = { t: 0, dur: 1.1, from: rot.slice(), dl: ((target[0] - rot[0] + 540) % 360) - 180, dp: target[1] - rot[1], then };
  }
  function placeAt(x, y) {
    const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > R * R) return null;
    const ll = proj.invert([x, y]); if (!ll) return null;
    for (const p of places) {
      if (p.feature ? G.geoContains(p.feature, ll) : G.geoDistance(ll, p.anchor) < 0.05) return p;
    }
    return null;
  }
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); dragging = true; fly = null; vx = vy = 0;
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
    canvas.classList.add('drag'); lastInput = performance.now();
  });
  canvas.addEventListener('pointermove', e => {
    if (dragging && down) {
      const dx = e.clientX - down.lx, dy = e.clientY - down.ly, now = performance.now(), k = 57.3 / R;
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true;
      rot[0] += dx * k; rot[1] = clampLat(rot[1] - dy * k);
      const dts = Math.max(1, now - down.t) / 1000; vx = dx * k / dts; vy = -dy * k / dts;
      down.lx = e.clientX; down.ly = e.clientY; down.t = now; lastInput = now;
    } else {
      const p = placeAt(e.clientX, e.clientY);
      canvas.classList.toggle('hit', !!p);
      tip.style.opacity = p ? 1 : 0;
      if (p) { tip.textContent = p.label; tip.style.transform = 'translate(' + (e.clientX + 14) + 'px,' + (e.clientY + 14) + 'px)'; }
    }
  });
  const endDrag = e => {
    if (!dragging) return; dragging = false; canvas.classList.remove('drag'); lastInput = performance.now();
    if (down && !down.moved) { const p = placeAt(e.clientX, e.clientY); if (p) openGallery(p); }
    if (performance.now() - down.t > 90) vx = vy = 0;
    down = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { tip.style.opacity = 0; });
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); zoom = Math.max(0.7, Math.min(2.2, zoom * Math.exp(-e.deltaY * 0.0012)));
    layout(); lastInput = performance.now();
  }, { passive: false });
  addEventListener('resize', layout);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (fly) {
      fly.t += dt; const u = Math.min(1, fly.t / fly.dur), e = ease(u);
      rot[0] = fly.from[0] + fly.dl * e; rot[1] = clampLat(fly.from[1] + fly.dp * e);
      if (u >= 1) { const cb = fly.then; fly = null; if (cb) cb(); }
    } else if (!dragging) {
      rot[0] += vx * dt; rot[1] = clampLat(rot[1] + vy * dt);
      const decay = Math.exp(-dt * 3); vx *= decay; vy *= decay;
      const idle = now - lastInput > 2500 && !anyHover && !gallery.open && !reduce;
      spin += ((idle ? SPIN_DPS : 0) - spin) * (1 - Math.exp(-dt * 2));
      rot[0] += spin * dt;
    }
    scheduleBubbles(dt); stepBubbles(dt);
    draw(now);
    requestAnimationFrame(frame);
  }
  layout();
  requestAnimationFrame(frame);
})();
