(() => {
  'use strict';
  const G = window.GeoLib;
  const $ = s => document.querySelector(s) || document.createElement('div');   // a missing element never stops the globe
  const fail = e => { console.error(e); const t = document.getElementById('toast'); if (t) { t.textContent = 'Something went wrong: ' + (e && e.message || e); t.classList.add('show'); } };
  if (!G) { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 0 auto;text-align:center;color:#ffd36b">globe-data.js did not load. Make sure it sits next to travel.html.</p>'); return; }

  /* =====================================================================
     DATA. Everything you add in the page is saved in this browser (IndexedDB).
     Use "Back up" in the top bar to download a copy, "Restore" to load one.
     ===================================================================== */
  let state = { visited: [], wishlist: [] };
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  const DB = 'scope-travel', STORE = 'kv';
  const dbp = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no indexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }).catch(() => null);
  async function loadState() {
    const db = await dbp; if (!db) return null;
    return new Promise(res => { const q = db.transaction(STORE).objectStore(STORE).get('state'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
  }
  let saveTimer = 0, warned = false;
  async function flush() {
    const db = await dbp;
    if (!db) { if (!warned) { warned = true; toast('Browser storage is unavailable, so changes will not be kept.'); } return; }
    const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(state, 'state');
    tx.onerror = () => toast('Could not save your changes.');
  }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); };
  addEventListener('pagehide', () => { clearTimeout(saveTimer); flush(); });

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  /* ---------- country lookup ---------- */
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
  const key = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').trim();
  const byName = new Map(G.countries.map(f => [key(f.properties.name), f]));
  const findCountry = n => byName.get(key(n)) || byName.get(key(ALIASES[key(n)] || ''));

const ISO2 = {"004":"af","008":"al","010":"aq","012":"dz","016":"as","020":"ad","024":"ao","028":"ag","031":"az","032":"ar","036":"au","040":"at","044":"bs","048":"bh","050":"bd","051":"am","052":"bb","056":"be","060":"bm","064":"bt","068":"bo","070":"ba","072":"bw","076":"br","084":"bz","086":"io","090":"sb","092":"vg","096":"bn","100":"bg","104":"mm","108":"bi","112":"by","116":"kh","120":"cm","124":"ca","132":"cv","136":"ky","140":"cf","144":"lk","148":"td","152":"cl","156":"cn","158":"tw","170":"co","174":"km","178":"cg","180":"cd","188":"cr","191":"hr","192":"cu","196":"cy","203":"cz","204":"bj","208":"dk","212":"dm","214":"do","218":"ec","222":"sv","226":"gq","231":"et","232":"er","233":"ee","234":"fo","238":"fk","239":"gs","242":"fj","246":"fi","248":"ax","250":"fr","258":"pf","260":"tf","262":"dj","266":"ga","268":"ge","270":"gm","275":"ps","276":"de","288":"gh","296":"ki","300":"gr","304":"gl","308":"gd","316":"gu","320":"gt","324":"gn","328":"gy","332":"ht","334":"hm","336":"va","340":"hn","344":"hk","348":"hu","352":"is","356":"in","360":"id","364":"ir","368":"iq","372":"ie","376":"il","380":"it","384":"ci","388":"jm","392":"jp","398":"kz","400":"jo","404":"ke","408":"kp","410":"kr","414":"kw","417":"kg","418":"la","422":"lb","426":"ls","428":"lv","430":"lr","434":"ly","438":"li","440":"lt","442":"lu","446":"mo","450":"mg","454":"mw","458":"my","462":"mv","466":"ml","470":"mt","478":"mr","480":"mu","484":"mx","492":"mc","496":"mn","498":"md","499":"me","500":"ms","504":"ma","508":"mz","512":"om","516":"na","520":"nr","524":"np","528":"nl","531":"cw","533":"aw","534":"sx","540":"nc","548":"vu","554":"nz","558":"ni","562":"ne","566":"ng","570":"nu","574":"nf","578":"no","580":"mp","583":"fm","584":"mh","585":"pw","586":"pk","591":"pa","598":"pg","600":"py","604":"pe","608":"ph","612":"pn","616":"pl","620":"pt","624":"gw","626":"tl","630":"pr","634":"qa","642":"ro","643":"ru","646":"rw","652":"bl","654":"sh","659":"kn","660":"ai","662":"lc","663":"mf","666":"pm","670":"vc","674":"sm","678":"st","682":"sa","686":"sn","688":"rs","690":"sc","694":"sl","702":"sg","703":"sk","704":"vn","705":"si","706":"so","710":"za","716":"zw","724":"es","728":"ss","729":"sd","732":"eh","740":"sr","748":"sz","752":"se","756":"ch","760":"sy","762":"tj","764":"th","768":"tg","776":"to","780":"tt","784":"ae","788":"tn","792":"tr","795":"tm","796":"tc","800":"ug","804":"ua","807":"mk","818":"eg","826":"gb","831":"gg","832":"je","833":"im","834":"tz","840":"us","850":"vi","854":"bf","858":"uy","860":"uz","862":"ve","876":"wf","882":"ws","887":"ye","894":"zm"};
  const FLAG_BY_NAME = { 'Kosovo': 'xk', 'Somaliland': 'so', 'N. Cyprus': 'cy' };
  function flagCode(name) {
    const f = findCountry(name); if (!f) return '';
    return FLAG_BY_NAME[f.properties.name] || ISO2[f.id] || '';
  }
  function flagEl(name) {                                  // real flag image (works on Windows too); hides itself if it can't load
    const c = flagCode(name), im = document.createElement('img');
    im.className = 'flag'; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
    if (!c) { im.style.visibility = 'hidden'; return im; }
    im.src = 'https://flagcdn.com/w40/' + c + '.png'; im.srcset = 'https://flagcdn.com/w80/' + c + '.png 2x';
    im.addEventListener('error', () => { im.style.visibility = 'hidden'; });
    return im;
  }

  function anchorOf(f) {                       // middle of the biggest piece (so Alaska/Hawaii don't drag the USA west)
    const g = f.geometry;
    if (g.type === 'MultiPolygon') {
      let best = null, area = -1;
      for (const c of g.coordinates) { const a = G.geoArea({ type: 'Polygon', coordinates: c }); if (a > area) { area = a; best = c; } }
      return G.geoCentroid({ type: 'Polygon', coordinates: best });
    }
    return G.geoCentroid(f);
  }

  /* runtime-only data (map shape + pin position) lives here, never in the saved state */
  const RT = new Map();
  function rt(p) {
    let r = RT.get(p.id);
    if (!r || r.name !== p.name) {
      const f = findCountry(p.name) || null;
      const anchor = (p.lat != null && p.lon != null) ? [p.lon, p.lat] : (f ? anchorOf(f) : [0, 0]);
      RT.set(p.id, r = { name: p.name, feature: f, anchor });
    }
    return r;
  }
  const kindOf = p => state.visited.includes(p) ? 'visited' : state.wishlist.includes(p) ? 'wish' : null;
  const allPlaces = () => state.visited.concat(state.wishlist);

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

  /* ---------- canvas ---------- */
  const canvas = $('#globe'), ctx = canvas.getContext('2d'), starsC = $('#stars');
  const tip = $('#tip'), pinLayer = $('#pins'), panel = $('#panel');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proj = G.geoOrthographic().clipAngle(90).precision(1.5);
  const path = G.geoPath(proj, ctx);
  const SPHERE = { type: 'Sphere' }, GRAT = G.geoGraticule10();

  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, zoom = 1;
  let rot = [78, -24];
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
    if (W > 900) {                                       // lists on both sides
      cx = W / 2; cy = H / 2 + 14;
      R = Math.min((W - 540) * 0.46, (H - 120) * 0.5) * zoom;
    } else {                                             // lists in a drawer along the bottom
      const avail = H * 0.69; cx = W / 2; cy = 56 + (avail - 56) / 2;
      R = Math.min(W * 0.44, (avail - 80) * 0.5) * zoom;
    }
    proj.translate([cx, cy]).scale(R);
    ocean = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.05, cx, cy, R);
    ocean.addColorStop(0, '#2f86d0'); ocean.addColorStop(0.6, '#0e4684'); ocean.addColorStop(1, '#06244a');
    light = ctx.createRadialGradient(cx - R * 0.5, cy - R * 0.5, R * 0.05, cx, cy, R * 1.2);
    light.addColorStop(0, 'rgba(255,255,255,.22)'); light.addColorStop(0.45, 'rgba(0,0,20,0)'); light.addColorStop(1, 'rgba(0,0,30,.7)');
    rim = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
    rim.addColorStop(0, 'rgba(130,200,255,0)'); rim.addColorStop(1, 'rgba(130,200,255,.2)');          // dimmer rim (was .38)
    halo = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.16);
    halo.addColorStop(0, 'rgba(90,170,255,.2)'); halo.addColorStop(1, 'rgba(90,170,255,0)');          // dimmer halo (was .5, wider)
    stars();
  }

  const centre = () => [-rot[0], -rot[1]];

  /* Guard against the "whole planet turns gold" glitch: a few tiny countries in the map data
     (Malaysia, Macao, Liechtenstein...) get clipped wrongly at certain angles and fill the whole disc.
     A small country can never cover that much of the globe, so any that does is skipped for that frame. */
  const DISC = () => Math.PI * R * R;
  const sane = f => f.__rad > 0.6 || path.area(f) < 0.45 * DISC();

  let vList = [], wList = [];                          // places with a map shape / without
  function refreshShapes() {
    vList = state.visited.map(p => ({ p, f: rt(p).feature }));
    wList = state.wishlist.map(p => ({ p, f: rt(p).feature }));
  }

  function draw() {
    proj.rotate([rot[0], rot[1], 0]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, 7); ctx.fill();
    ctx.beginPath(); path(SPHERE); ctx.fillStyle = ocean; ctx.fill();
    ctx.beginPath(); path(GRAT); ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(8,22,12,.5)';
    const mid = centre(), ok = new Set();
    for (const f of G.countries) {
      if (G.geoDistance(f.__ctr, mid) - f.__rad > 1.5708 || !sane(f)) continue;
      ok.add(f); ctx.beginPath(); path(f); ctx.fillStyle = f.__c; ctx.fill(); ctx.stroke();
    }
    ctx.save(); ctx.beginPath(); path(SPHERE); ctx.clip(); ctx.fillStyle = light; ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6); ctx.restore();

    const lit = (list, fill, glow, line) => {           // steady highlight, no pulsing
      const fs = list.filter(x => x.f && ok.has(x.f)); if (!fs.length) return;
      ctx.beginPath(); for (const x of fs) path(x.f);
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineJoin = 'round'; ctx.strokeStyle = glow; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = line; ctx.lineWidth = 1.1; ctx.stroke();
    };
    lit(wList, 'rgba(110,196,255,.38)', 'rgba(110,196,255,.16)', 'rgba(190,230,255,.9)');
    lit(vList, 'rgba(255,208,92,.82)', 'rgba(255,196,70,.2)', 'rgba(255,247,205,.9)');

    for (const [list, c1, c2] of [[wList, '200,235,255', '110,196,255'], [vList, '255,240,180', '255,200,80']]) {
      for (const x of list) if (!x.f) {                  // too small for the map: glowing dot
        const a = rt(x.p).anchor; if (G.geoDistance(a, mid) > 1.5708) continue;
        const q = proj(a); if (!q) continue;
        const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 10);
        g.addColorStop(0, 'rgba(' + c1 + ',1)'); g.addColorStop(0.4, 'rgba(' + c2 + ',.85)'); g.addColorStop(1, 'rgba(' + c2 + ',0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 10, 0, 7); ctx.fill();
      }
    }
    ctx.save(); ctx.beginPath(); path(SPHERE); ctx.clip(); ctx.fillStyle = rim; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore();
  }

  /* ---------- pins ---------- */
  const PIN_SVG = '<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 37C15 37 2 23 2 14.5a13 13 0 1 1 26 0C28 23 15 37 15 37z" fill="var(--fill)" stroke="var(--edge)" stroke-width="2"/><circle cx="15" cy="14.5" r="5" fill="#fff" fill-opacity=".9"/></svg>';
  const pins = new Map();
  function syncPins() {
    const live = new Set(allPlaces().map(p => p.id));
    for (const [id, b] of pins) if (!live.has(id)) { b.el.remove(); pins.delete(id); }
    for (const p of allPlaces()) {
      let b = pins.get(p.id);
      if (!b) {
        const el = document.createElement('button'); el.type = 'button'; el.innerHTML = PIN_SVG;
        el.addEventListener('click', () => openPanel(p));
        pinLayer.appendChild(el); pins.set(p.id, b = { el, p, hidden: false });
      }
      b.p = p; b.el.className = 'pin' + (kindOf(p) === 'wish' ? ' wish' : ''); b.el.dataset.name = p.name;
      b.el.setAttribute('aria-label', p.name + (kindOf(p) === 'wish' ? ', want to visit' : ', visited'));
    }
  }
  const smooth = t => t * t * (3 - 2 * t);
  function updatePins() {
    const mid = centre();
    for (const b of pins.values()) {
      const a = rt(b.p).anchor, c = Math.cos(G.geoDistance(a, mid));
      const t = Math.max(0, Math.min(1, (c - 0.02) / 0.4));       // 1 facing us, 0 at the horizon
      const q = t > 0 ? proj(a) : null;
      if (!q) { if (!b.hidden) { b.el.style.visibility = 'hidden'; b.hidden = true; } continue; }
      const s = (0.12 + 0.88 * smooth(t)) * Math.min(1.15, 0.8 + 0.25 * zoom);
      if (b.hidden) { b.el.style.visibility = ''; b.hidden = false; }
      b.el.style.opacity = Math.min(1, t * 2.2).toFixed(2);
      b.el.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    }
  }

  /* ---------- side lists ---------- */
  function renderLists() {
    for (const [kind, ul, cnt] of [['visited', $('#listV'), $('#cV')], ['wish', $('#listW'), $('#cW')]]) {
      const arr = kind === 'visited' ? state.visited : state.wishlist;
      ul.textContent = ''; cnt.textContent = arr.length ? '(' + arr.length + ')' : '';
      if (!arr.length) {
        const li = document.createElement('li'); li.className = 'empty';
        li.textContent = kind === 'visited' ? 'Nothing here yet. Add the first country you have been to.' : 'Pin the countries you are dreaming about.';
        ul.appendChild(li);
      }
      for (const p of arr.slice().sort((a, b) => a.name.localeCompare(b.name))) {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.append(flagEl(p.name), p.name);
        b.addEventListener('click', () => flyTo(p, () => openPanel(p)));
        li.appendChild(b); ul.appendChild(li);
      }
    }
    $('#count').textContent = state.visited.length + (state.visited.length === 1 ? ' country' : ' countries') + (state.wishlist.length ? ' · ' + state.wishlist.length + ' to go' : '');
  }
  function refreshAll() { refreshShapes(); syncPins(); renderLists(); }

  /* ---------- adding countries ---------- */
  function addPlace(kind, raw, lat, lon) {
    raw = raw.trim(); if (!raw) return { msg: 'Type a country name first.' };
    const f = findCountry(raw), name = f ? f.properties.name : raw;
    const hasPos = lat !== '' && lon !== '' && isFinite(lat) && isFinite(lon);
    if (!f && !hasPos) return { need: true, msg: '“' + raw + '” is not on the map. Pick from the suggestions, or enter its latitude and longitude.' };
    const dupV = state.visited.find(p => key(p.name) === key(name)), dupW = state.wishlist.find(p => key(p.name) === key(name));
    const target = kind === 'visited' ? state.visited : state.wishlist;
    if (kind === 'visited') {
      if (dupV) { flyTo(dupV, () => openPanel(dupV)); return { ok: true, msg: name + ' is already in your list.' }; }
      if (dupW) { markVisited(dupW); return { ok: true, msg: name + ' moved from your wish list to visited.' }; }
    } else {
      if (dupW) { flyTo(dupW, () => openPanel(dupW)); return { ok: true, msg: name + ' is already pinned.' }; }
      if (dupV) { flyTo(dupV, () => openPanel(dupV)); return { ok: true, msg: 'You have already been to ' + name + '.' }; }
    }
    const p = { id: uid(), name, notes: '' };
    if (!f) { p.lat = +lat; p.lon = +lon; }
    if (kind === 'visited') Object.assign(p, { photos: [], people: [], album: '' });
    target.push(p); save(); refreshAll();
    flyTo(p, kind === 'visited' ? () => openPanel(p) : null);
    return { ok: true, msg: name + (kind === 'visited' ? ' added. Add photos, people and notes.' : ' pinned.') };
  }
  function markVisited(p) {
    state.wishlist = state.wishlist.filter(x => x !== p);
    Object.assign(p, { photos: [], people: [], album: '' }); state.visited.push(p);
    save(); refreshAll(); flyTo(p, () => openPanel(p));
  }
  /* suggestions while typing: flag + name, arrow keys / Enter / click */
  const SUG_ALL = G.countries.map(f => f.properties.name).sort();
  const ALIAS_LIST = Object.entries(ALIASES).map(([a, target]) => [a, byName.get(key(target))]).filter(x => x[1]);
  function suggest(q) {
    q = key(q); if (!q) return [];
    const out = [], seen = new Set(), add = (name, rank) => { if (!seen.has(name)) { seen.add(name); out.push([rank, name]); } };
    for (const n of SUG_ALL) { const k = key(n); if (k.startsWith(q)) add(n, 0); else if (k.split(' ').some(w => w.startsWith(q))) add(n, 1); else if (k.includes(q)) add(n, 2); }
    for (const [a, f] of ALIAS_LIST) if (a.startsWith(q)) add(f.properties.name, 1);
    return out.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).slice(0, 8).map(x => x[1]);
  }
  for (const [id, kind] of [['#addV', 'visited'], ['#addW', 'wish']]) {
    const form = $(id), input = form.querySelector('input'), coords = form.querySelector('.coords');
    if (!input || !coords) continue;
    const [la, lo] = coords.querySelectorAll('input');
    input.removeAttribute('list'); input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false');
    const box = h('ul', { class: 'sug', role: 'listbox', hidden: true }); form.append(box);
    let active = -1, items = [];
    const close = () => { box.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); };
    const mark = () => items.forEach((li, i) => { li.classList.toggle('on', i === active); li.setAttribute('aria-selected', i === active ? 'true' : 'false'); });
    const submit = () => {
      const r = addPlace(kind, input.value, la.value, lo.value);
      toast(r.msg); if (r.need) coords.hidden = false;
      if (r.ok) { input.value = la.value = lo.value = ''; coords.hidden = true; }
    };
    const pick = name => { input.value = name; close(); submit(); };
    const refresh = () => {
      const names = suggest(input.value); box.textContent = ''; active = -1;
      items = names.map(n => {
        const li = h('li', { role: 'option', 'aria-selected': 'false' }, flagEl(n), n);
        li.addEventListener('mousedown', e => { e.preventDefault(); pick(n); });
        box.append(li); return li;
      });
      box.hidden = !names.length; input.setAttribute('aria-expanded', names.length ? 'true' : 'false');
    };
    input.addEventListener('input', () => { refresh(); if (findCountry(input.value)) coords.hidden = true; });
    input.addEventListener('focus', refresh);
    input.addEventListener('blur', close);
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (box.hidden) refresh(); if (!items.length) return; e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark();
      } else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active].textContent); }
      else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
    });
    form.addEventListener('submit', e => { e.preventDefault(); close(); submit(); });
  }

  /* ---------- country panel ---------- */
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'text') e.textContent = v;
      else if (k in e && k !== 'list') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) { if (c == null || c === false) continue; e.append(c.nodeType ? c : document.createTextNode(c)); }
    return e;
  }
  const field = (label, control) => h('label', { class: 'field' }, h('span', { text: label }), control);

  let cur = null, tab = 'photos', photoIdx = null, personEdit = null;
  function openPanel(p) {
    cur = p; photoIdx = null; personEdit = null;
    tab = kindOf(p) === 'visited' ? 'photos' : 'notes';
    renderPanel(); if (!panel.open) panel.showModal();
  }
  function renderPanel() {
    const p = cur, kind = kindOf(p);
    if (!kind) { panel.close(); return; }
    panel.textContent = '';
    panel.append(h('div', { class: 'phead' },
      h('h2', { id: 'pTitle' }, flagEl(p.name), p.name),
      h('span', { class: 'badge ' + (kind === 'visited' ? 'v' : 'w'), text: kind === 'visited' ? 'Visited' : 'Want to visit' }),
      h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => panel.close(), text: '✕' })));
    if (kind === 'visited') {
      const tabs = h('div', { class: 'tabs', role: 'tablist' });
      for (const [id, label] of [['photos', 'Photos (' + p.photos.length + ')'], ['people', 'People (' + p.people.length + ')'], ['notes', 'Notes']]) {
        tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': tab === id ? 'true' : 'false', text: label, onclick: () => { tab = id; photoIdx = null; personEdit = null; renderPanel(); } }));
      }
      panel.append(tabs);
    }
    const body = h('div', { class: 'pbody' });
    panel.append(body);
    if (kind === 'wish') body.append(wishBody(p));
    else if (tab === 'photos') body.append(photosBody(p));
    else if (tab === 'people') body.append(peopleBody(p));
    else body.append(notesBody(p));
  }
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
  panel.addEventListener('close', () => { lastInput = performance.now(); save(); renderLists(); });

  function removeButton(p) {
    return h('button', { type: 'button', class: 'btn danger', text: 'Remove ' + p.name, onclick: () => {
      const extra = p.photos && (p.photos.length || p.people.length) ? '\n\nThis also deletes its ' + p.photos.length + ' photo(s) and ' + p.people.length + ' people.' : '';
      if (!confirm('Remove ' + p.name + '?' + extra)) return;
      state.visited = state.visited.filter(x => x !== p); state.wishlist = state.wishlist.filter(x => x !== p);
      save(); refreshAll(); panel.close();
    } });
  }
  function notesField(p, label, hint) {
    const ta = h('textarea', { value: p.notes || '', placeholder: hint, oninput: () => { p.notes = ta.value; save(); } });
    return field(label, ta);
  }
  function wishBody(p) {
    return h('div', {},
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', text: '✓ I’ve been here', onclick: () => markVisited(p) }),
        h('span', { class: 'muted', text: 'Moves it to your visited list and unlocks photos and people.' })),
      notesField(p, 'Why I want to go', 'Things to see, who to visit, best season, ideas…'),
      removeButton(p));
  }
  function notesBody(p) {
    const album = h('input', { type: 'url', value: p.album || '', placeholder: 'https://…', oninput: () => { p.album = album.value.trim(); save(); } });
    return h('div', {},
      notesField(p, 'Notes about ' + p.name, 'Trip dates, favourite food, what surprised you, tips for next time…'),
      field('Link to full photo album (optional)', album),
      p.album ? h('p', {}, h('a', { href: p.album, target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--gold);font-weight:700', text: 'Open full album ↗' })) : null,
      h('div', { class: 'row', style: 'margin-top:18px' }, removeButton(p)));
  }

  /* photos */
  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => { res({ im, done: () => URL.revokeObjectURL(url) }); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read ' + file.name)); };
      im.src = url;
    });
  }
  function scaled(im, max, q) {
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
  }
  async function addPhotos(p, files) {
    let bad = 0;
    toast('Adding ' + files.length + ' photo' + (files.length === 1 ? '' : 's') + '…');
    for (const f of files) {
      try { const { im, done } = await loadImage(f); p.photos.push({ id: uid(), src: scaled(im, 1600, 0.82), thumb: scaled(im, 360, 0.75), caption: '', location: '' }); done(); }
      catch { bad++; }
    }
    save(); renderPanel();
    toast(bad ? bad + ' file(s) could not be read (HEIC is not supported by browsers; export as JPG).' : 'Photos added.');
  }
  function pickFiles(multiple, cb) {
    const i = h('input', { type: 'file', accept: 'image/*', multiple, onchange: () => { if (i.files.length) cb([...i.files]); } }); i.click();
  }
  function photosBody(p) {
    if (photoIdx != null && p.photos[photoIdx]) return photoViewer(p);
    const wrap = h('div', {}, h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', text: '+ Add photos', onclick: () => pickFiles(true, fs => addPhotos(p, fs)) }),
      h('span', { class: 'muted', text: 'Click a photo to add a caption and where it was taken.' })));
    if (!p.photos.length) { wrap.append(h('p', { class: 'muted', text: 'No photos from ' + p.name + ' yet.' })); return wrap; }
    const grid = h('div', { class: 'photos' });
    p.photos.forEach((ph, i) => grid.append(h('button', { type: 'button', 'aria-label': 'Open photo ' + (i + 1) + (ph.location ? ', ' + ph.location : ''), onclick: () => { photoIdx = i; renderPanel(); } },
      h('img', { src: ph.thumb || ph.src, alt: ph.caption || 'Photo ' + (i + 1) + ' from ' + p.name, loading: 'lazy' }),
      ph.location ? h('span', { class: 'loc', text: '📍 ' + ph.location }) : null)));
    wrap.append(grid); return wrap;
  }
  function photoViewer(p) {
    const ph = p.photos[photoIdx], n = p.photos.length;
    const cap = h('input', { type: 'text', value: ph.caption || '', placeholder: 'What’s happening in this photo?', oninput: () => { ph.caption = cap.value; save(); } });
    const loc = h('input', { type: 'text', value: ph.location || '', placeholder: 'e.g. Fushimi Inari, Kyoto', oninput: () => { ph.location = loc.value; save(); } });
    const go = d => () => { photoIdx += d; renderPanel(); };
    return h('div', { class: 'viewer' },
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn ghost', text: '← All photos', onclick: () => { photoIdx = null; renderPanel(); } })),
      h('img', { src: ph.src, alt: ph.caption || 'Photo ' + (photoIdx + 1) + ' from ' + p.name }),
      h('div', { class: 'nav' }, h('button', { type: 'button', 'aria-label': 'Previous photo', disabled: photoIdx <= 0, onclick: go(-1), text: '‹' }),
        h('span', { text: (photoIdx + 1) + ' / ' + n }), h('button', { type: 'button', 'aria-label': 'Next photo', disabled: photoIdx >= n - 1, onclick: go(1), text: '›' })),
      h('div', { class: 'grid2' }, field('Caption', cap), field('📍 Location', loc)),
      h('button', { type: 'button', class: 'btn danger', text: 'Delete photo', onclick: () => {
        if (!confirm('Delete this photo?')) return;
        p.photos.splice(photoIdx, 1); photoIdx = p.photos.length ? Math.min(photoIdx, p.photos.length - 1) : null; save(); renderPanel();
      } }));
  }

  /* people */
  const igHandle = s => String(s || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@/, '');
  function peopleBody(p) {
    if (personEdit) return personForm(p, personEdit === 'new' ? null : p.people.find(x => x.id === personEdit));
    const wrap = h('div', {}, h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn', text: '+ Add person', onclick: () => { personEdit = 'new'; renderPanel(); } }),
      h('span', { class: 'muted', text: 'People you met in ' + p.name + '.' })));
    if (!p.people.length) { wrap.append(h('p', { class: 'muted', text: 'Nobody here yet.' })); return wrap; }
    const grid = h('div', { class: 'people' });
    for (const q of p.people.slice().sort((a, b) => a.name.localeCompare(b.name))) {
      const ig = igHandle(q.instagram);
      grid.append(h('div', { class: 'card' },
        h('div', { class: 'avatar', style: q.photo ? 'background-image:url(' + JSON.stringify(q.photo) + ')' : null, text: q.photo ? '' : (q.name[0] || '?').toUpperCase() }),
        h('div', {},
          h('h3', { text: q.name }),
          q.hometown ? h('p', { class: 'sub', text: '🏡 ' + q.hometown }) : null,
          q.met ? h('p', { class: 'sub', text: 'Met: ' + q.met }) : null,
          ig ? h('a', { href: 'https://www.instagram.com/' + encodeURIComponent(ig) + '/', target: '_blank', rel: 'noopener noreferrer', text: '@' + ig + ' ↗' }) : null,
          q.notes ? h('p', { class: 'note', text: q.notes }) : null,
          h('button', { type: 'button', class: 'btn ghost edit', text: 'Edit', onclick: () => { personEdit = q.id; renderPanel(); } }))));
    }
    wrap.append(grid); return wrap;
  }
  function personForm(p, q) {
    const d = q ? Object.assign({}, q) : { id: uid(), name: '', hometown: '', instagram: '', met: '', notes: '', photo: '' };
    const inp = (k, ph, type) => h('input', { type: type || 'text', value: d[k] || '', placeholder: ph, oninput: e => { d[k] = e.target.value; } });
    const notes = h('textarea', { value: d.notes, placeholder: 'What you talked about, shared plans, how to reach them…', oninput: e => { d.notes = e.target.value; } });
    const av = h('div', { class: 'avatar', style: d.photo ? 'background-image:url(' + JSON.stringify(d.photo) + ')' : null, text: d.photo ? '' : '＋' });
    const nameIn = inp('name', 'Name');
    return h('div', {},
      h('div', { class: 'row' },
        av,
        h('button', { type: 'button', class: 'btn ghost', text: d.photo ? 'Change photo' : 'Add photo', onclick: () => pickFiles(false, async ([f]) => {
          try { const { im, done } = await loadImage(f); d.photo = scaled(im, 240, 0.8); done(); av.style.backgroundImage = 'url(' + JSON.stringify(d.photo) + ')'; av.textContent = ''; }
          catch { toast('Could not read that image.'); }
        }) }),
        d.photo ? h('button', { type: 'button', class: 'btn ghost', text: 'Remove photo', onclick: () => { d.photo = ''; av.style.backgroundImage = ''; av.textContent = '＋'; } }) : null),
      h('div', { class: 'grid2' },
        field('Name', nameIn),
        field('Town they’re from', inp('hometown', 'e.g. Osaka')),
        field('Instagram', inp('instagram', '@handle or profile link')),
        field('Where / when we met', inp('met', 'e.g. hostel in Kyoto, May 2026'))),
      field('Notes', notes),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', text: 'Save', onclick: () => {
          if (!d.name.trim()) { toast('Give them a name first.'); nameIn.focus(); return; }
          d.name = d.name.trim(); d.instagram = igHandle(d.instagram);
          if (q) Object.assign(q, d); else p.people.push(d);
          personEdit = null; save(); renderPanel();
        } }),
        h('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: () => { personEdit = null; renderPanel(); } }),
        q ? h('button', { type: 'button', class: 'btn danger', text: 'Delete', onclick: () => {
          if (!confirm('Delete ' + q.name + '?')) return;
          p.people.splice(p.people.indexOf(q), 1); personEdit = null; save(); renderPanel();
        } }) : null));
  }

  /* ---------- backup / restore ---------- */
  $('#btnExport').addEventListener('click', () => {
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' })), download: 'travel-backup-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(a); a.click(); a.remove(); toast('Backup downloaded.');
  });
  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!Array.isArray(d.visited) || !Array.isArray(d.wishlist)) throw 0;
      if (!confirm('Replace everything on this page with the backup (' + d.visited.length + ' visited, ' + d.wishlist.length + ' wish list)?')) return;
      state = normalise(d); RT.clear(); save(); refreshAll(); toast('Backup restored.');
    } catch { toast('That does not look like a travel backup file.'); }
  });
  function normalise(d) {
    const fix = p => Object.assign({ id: uid(), notes: '' }, p);
    return {
      visited: d.visited.map(p => Object.assign(fix(p), { photos: p.photos || [], people: p.people || [], album: p.album || '' })),
      wishlist: d.wishlist.map(fix)
    };
  }

  /* ---------- spinning, dragging, zooming ---------- */
  let spin = 0, lastInput = -1e9, dragging = false, vx = 0, vy = 0, fly = null, down = null;
  const SPIN_DPS = 7;
  const ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const clampLat = v => Math.max(-90, Math.min(90, v));
  function flyTo(p, then) {
    const a = rt(p).anchor, target = [-a[0], clampLat(-a[1] * 0.85)];
    fly = { t: 0, dur: 1.1, from: rot.slice(), dl: ((target[0] - rot[0] + 540) % 360) - 180, dp: target[1] - rot[1], then };
  }
  function placeAt(x, y) {
    const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy > R * R) return null;
    const ll = proj.invert([x, y]); if (!ll) return null;
    for (const p of allPlaces()) {
      const r = rt(p);
      if (r.feature ? G.geoContains(r.feature, ll) : G.geoDistance(ll, r.anchor) < 0.05) return p;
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
      if (p) { tip.textContent = p.name; tip.style.transform = 'translate(' + (e.clientX + 14) + 'px,' + (e.clientY + 14) + 'px)'; }
    }
  });
  const endDrag = e => {
    if (!dragging) return; dragging = false; canvas.classList.remove('drag'); lastInput = performance.now();
    if (down && !down.moved) { const p = placeAt(e.clientX, e.clientY); if (p) openPanel(p); }
    if (down && performance.now() - down.t > 90) vx = vy = 0;
    down = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => { tip.style.opacity = 0; });
  const onWheel = e => {
    e.preventDefault(); zoom = Math.max(0.7, Math.min(2.2, zoom * Math.exp(-e.deltaY * 0.0012)));
    layout(); lastInput = performance.now();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });
  pinLayer.addEventListener('wheel', onWheel, { passive: false });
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
      const idle = now - lastInput > 2500 && !panel.open && !reduce && !pinHover();
      spin += ((idle ? SPIN_DPS : 0) - spin) * (1 - Math.exp(-dt * 2));
      rot[0] += spin * dt;
    }
    try { draw(); updatePins(); } catch (err) { if (!frame.bad) { frame.bad = 1; fail(err); } }
    requestAnimationFrame(frame);
  }
  const pinHover = () => !!pinLayer.querySelector('.pin:hover, .pin:focus-visible');

  layout();
  requestAnimationFrame(frame);                          // the globe starts first, whatever else happens
  try { refreshAll(); } catch (err) { fail(err); }
  loadState().then(d => { if (d && Array.isArray(d.visited)) { state = normalise(d); RT.clear(); refreshAll(); } }).catch(fail);
})();
