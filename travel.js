(() => {
  'use strict';
  const G = window.GeoLib;
  const $ = s => document.querySelector(s) || document.createElement('div');   // a missing element never stops the globe
  const fail = e => { console.error(e); const t = document.getElementById('toast'); if (t) { t.textContent = 'Something went wrong: ' + (e && e.message || e); t.classList.add('show'); } };
  if (!G) { document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:40% 0 auto;text-align:center;color:#ffd36b">globe-data.js did not load. Make sure it sits next to travel.html.</p>'); return; }

  /* =====================================================================
     DATA. Everything you add is saved in this browser (IndexedDB):
       kv      -> your countries, cities, photos, people, notes
       queries -> every city lookup you have ever made (so a place is only fetched once)
     Use "Back up" in the top bar to download a copy, "Restore" to load one.
     ===================================================================== */
  let state = { visited: [], wishlist: [], prefs: { shade: 'off', v: 2 } };
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let dbNow = null;
  const dbp = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no indexedDB'));
    const r = indexedDB.open('scope-travel', 2);
    r.onupgradeneeded = () => { const db = r.result; for (const s of ['kv', 'queries']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }).then(db => (dbNow = db)).catch(() => null);
  async function dbGet(store, k) {
    const db = await dbp; if (!db) return null;
    return new Promise(res => { try { const q = db.transaction(store).objectStore(store).get(k); q.onsuccess = () => res(q.result === undefined ? null : q.result); q.onerror = () => res(null); } catch { res(null); } });
  }
  function dbPutNow(store, k, v) {
    if (!dbNow) return false;
    try { const tx = dbNow.transaction(store, 'readwrite'); tx.objectStore(store).put(v, k); tx.onerror = () => toast('Could not save your changes.'); return true; } catch { return false; }
  }
  let saveTimer = 0, warned = false;
  async function flush() { await dbp; if (!dbPutNow('kv', 'state', state) && !warned) { warned = true; toast('Browser storage is unavailable, so changes will not be kept.'); } }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); };
  addEventListener('pagehide', () => { clearTimeout(saveTimer); dbPutNow('kv', 'state', state); });

  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3600);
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
  const FLAG_BY_NAME = { 'Kosovo': 'xk', 'Somaliland': 'so', 'N. Cyprus': 'cy', 'Cook Is.': 'ck', 'Indian Ocean Ter.': 'cc', 'Siachen Glacier': 'in' };
  function flagCode(name) {
    const f = findCountry(name); if (!f) return '';
    return FLAG_BY_NAME[f.properties.name] || ISO2[f.id] || '';
  }
  function flagImg(c) {                                    // real flag image (works on Windows too); hides itself if it can't load
    const im = document.createElement('img');
    im.className = 'flag'; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
    if (!c) { im.style.visibility = 'hidden'; return im; }
    im.src = 'https://flagcdn.com/w40/' + c + '.png'; im.srcset = 'https://flagcdn.com/w80/' + c + '.png 2x';
    im.addEventListener('error', () => { im.style.visibility = 'hidden'; });
    return im;
  }
  const flagEl = name => flagImg(flagCode(name));
  const byIso2 = new Map();                                // country code -> map shape (so a city search result finds its country)
  for (const f of G.countries) { const c = ISO2[f.id]; if (c && !byIso2.has(c)) byIso2.set(c, f); }
  for (const f of G.countries) { const c = FLAG_BY_NAME[f.properties.name]; if (c && !byIso2.has(c)) byIso2.set(c, f); }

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
  const cityStatus = (p, c) => (kindOf(p) === 'wish' || c.status === 'want') ? 'want' : 'visited';

  /* ---------- city outlines ---------- */
  const bboxOf = geo => {
    let w = 180, s = 90, e = -180, n = -90;
    (function walk(a) { if (typeof a[0] === 'number') { w = Math.min(w, a[0]); e = Math.max(e, a[0]); s = Math.min(s, a[1]); n = Math.max(n, a[1]); } else a.forEach(walk); })(geo.coordinates);
    return [w, s, e, n];
  };
  const cityRT = new Map();
  function cityShape(c) {                      // map-ready shape for a saved city (built once, reused every frame)
    let r = cityRT.get(c.id);
    if (r && r.geo === c.geo) return r;
    r = { geo: c.geo, a: [c.lon, c.lat], f: null, rad: 0.01, size: 0, bb: null };
    if (c.geo) {
      r.f = { type: 'Feature', properties: {}, geometry: c.geo };
      r.bb = bboxOf(c.geo);
      r.rad = Math.max(0.003, ...[[r.bb[0], r.bb[1]], [r.bb[2], r.bb[1]], [r.bb[0], r.bb[3]], [r.bb[2], r.bb[3]]].map(q => G.geoDistance(r.a, q))) + 0.002;
    }
    cityRT.set(c.id, r); return r;
  }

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
  const ZMAX = 250;

  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0, baseR = 300, zoom = 1;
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
    if (W > 900) { cx = W / 2; cy = H / 2 + 14; baseR = Math.min((W - 540) * 0.46, (H - 120) * 0.5); }
    else { const avail = H * 0.69; cx = W / 2; cy = 56 + (avail - 56) / 2; baseR = Math.min(W * 0.44, (avail - 80) * 0.5); }
    stars(); setScale();
  }
  function setScale() {                        // called on resize and on every zoom step (no star redraw)
    R = baseR * zoom;
    proj.translate([cx, cy]).scale(R);
    ocean = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.05, cx, cy, R);
    ocean.addColorStop(0, '#2f86d0'); ocean.addColorStop(0.6, '#0e4684'); ocean.addColorStop(1, '#06244a');
    light = ctx.createRadialGradient(cx - R * 0.5, cy - R * 0.5, R * 0.05, cx, cy, R * 1.2);
    light.addColorStop(0, 'rgba(255,255,255,.22)'); light.addColorStop(0.45, 'rgba(0,0,20,0)'); light.addColorStop(1, 'rgba(0,0,30,.7)');
    rim = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
    rim.addColorStop(0, 'rgba(130,200,255,0)'); rim.addColorStop(1, 'rgba(130,200,255,.2)');
    halo = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.16);
    halo.addColorStop(0, 'rgba(90,170,255,.2)'); halo.addColorStop(1, 'rgba(90,170,255,0)');
  }

  const centre = () => [-rot[0], -rot[1]];

  /* Guard against the "whole planet turns gold" glitch (see notes): a shape that is wound the wrong way,
     or mis-clipped, fills the entire globe. Anything covering an impossible share of the disc is skipped. */
  const DISC = () => Math.PI * R * R;
  const sane = f => f.__rad > 0.6 || path.area(f) < 0.45 * DISC();

  let vList = [], wList = [];
  function refreshShapes() {
    vList = state.visited.map(p => ({ p, f: rt(p).feature }));
    wList = state.wishlist.map(p => ({ p, f: rt(p).feature }));
  }

  function draw() {
    proj.rotate([rot[0], rot[1], 0]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const deep = R > 4 * Math.max(W, H);                    // zoomed so far in that the globe's edge is off-screen
    const far = Math.hypot(W, H) / 2 + Math.hypot(cx - W / 2, cy - H / 2);
    const visLim = far >= R ? 1.5708 : Math.min(1.5708, Math.asin(far / R) + 0.03);   // how far from the centre anything can still be on screen
    const clipSphere = () => { if (!deep) { ctx.beginPath(); path(SPHERE); ctx.clip(); } };
    if (!deep) { ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, 7); ctx.fill(); }
    ctx.fillStyle = ocean;
    if (deep) ctx.fillRect(0, 0, W, H); else { ctx.beginPath(); path(SPHERE); ctx.fill(); }
    ctx.beginPath(); path(GRAT); ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.lineWidth = 0.7; ctx.strokeStyle = 'rgba(225,238,215,.5)';                       // country lines, clearly visible
    const mid = centre(), ok = new Set();
    for (const f of G.countries) {
      if (G.geoDistance(f.__ctr, mid) - f.__rad > visLim || !sane(f)) continue;
      ok.add(f); ctx.beginPath(); path(f); ctx.fillStyle = f.__c; ctx.fill(); ctx.stroke();
    }
    if (!deep) { ctx.save(); clipSphere(); ctx.fillStyle = light; ctx.fillRect(cx - R * 1.3, cy - R * 1.3, R * 2.6, R * 2.6); ctx.restore(); }

    const mode = state.prefs.shade;                         // optional country tint: off | tint | full
    const lit = (list, fill, glow, line) => {
      const fs = list.filter(x => x.f && ok.has(x.f)); if (!fs.length || !fill) return;
      ctx.beginPath(); for (const x of fs) path(x.f);
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineJoin = 'round'; if (glow) { ctx.strokeStyle = glow; ctx.lineWidth = 5; ctx.stroke(); }
      ctx.strokeStyle = line; ctx.lineWidth = mode === 'full' ? 1.1 : 0.8; ctx.stroke();
    };
    const WISH = { off: null, tint: 'rgba(110,196,255,.2)', full: 'rgba(110,196,255,.38)' }[mode];
    const VIS = { off: null, tint: 'rgba(255,208,92,.13)', full: 'rgba(255,208,92,.82)' }[mode];
    if (WISH) lit(wList, WISH, mode === 'full' ? 'rgba(110,196,255,.16)' : null, 'rgba(190,230,255,.75)');
    if (VIS) lit(vList, VIS, mode === 'full' ? 'rgba(255,196,70,.2)' : null, mode === 'full' ? 'rgba(255,247,205,.9)' : 'rgba(255,225,140,.5)');

    /* city outlines: only for cities you have added. Far out they are a small glowing dot; zoom in and the real boundary line fades in. */
    ctx.save(); clipSphere();
    for (const p of allPlaces()) for (const c of p.cities) {
      const cs = cityShape(c), cd = G.geoDistance(cs.a, mid); cs.size = 0;
      if (cd - cs.rad > visLim) continue;
      const rgb = cityStatus(p, c) === 'want' ? '110,196,255' : '255,208,92', rgbHi = cityStatus(p, c) === 'want' ? '205,236,255' : '255,247,205';
      let size = 0;
      if (cs.f && cd - cs.rad < 1.5708 && path.area(cs.f) < 0.45 * DISC()) {
        const bd = path.bounds(cs.f), w = bd[1][0] - bd[0][0], h = bd[1][1] - bd[0][1];
        if (isFinite(w) && isFinite(h)) size = Math.max(w, h);
      }
      cs.size = size;
      if (size > 1) {
        const al = clamp((size - 3) / 10, 0, 1);
        ctx.beginPath(); path(cs.f); ctx.lineJoin = 'round';
        ctx.globalAlpha = al; ctx.fillStyle = 'rgba(' + rgb + ',.24)'; ctx.fill();
        ctx.strokeStyle = 'rgba(' + rgb + ',.3)'; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = 'rgb(' + rgbHi + ')'; ctx.lineWidth = size > 40 ? 1.8 : 1.3; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const dotA = cs.f ? clamp(1 - size / 14, 0, 1) : 1;           // dot for tiny / point-only places
      if (dotA > 0.02 && cd < 1.5708) {
        const q = proj(cs.a);
        if (q) {
          const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 11);
          g.addColorStop(0, 'rgba(' + rgbHi + ',' + dotA + ')'); g.addColorStop(0.35, 'rgba(' + rgb + ',' + (0.85 * dotA) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 11, 0, 7); ctx.fill();
        }
      }
    }
    ctx.restore();

    for (const [list, c1, c2] of [[wList, '200,235,255', '110,196,255'], [vList, '255,240,180', '255,200,80']]) {
      for (const x of list) if (!x.f && !x.p.cities.length) {          // country too small for the map: glowing dot
        const a = rt(x.p).anchor; if (G.geoDistance(a, mid) > 1.5708) continue;
        const q = proj(a); if (!q) continue;
        const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 10);
        g.addColorStop(0, 'rgba(' + c1 + ',1)'); g.addColorStop(0.4, 'rgba(' + c2 + ',.85)'); g.addColorStop(1, 'rgba(' + c2 + ',0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 10, 0, 7); ctx.fill();
      }
    }
    if (!deep) { ctx.save(); clipSphere(); ctx.fillStyle = rim; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); ctx.restore(); }
  }

  /* ---------- pins ---------- */
  const PIN_SVG = '<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 37C15 37 2 23 2 14.5a13 13 0 1 1 26 0C28 23 15 37 15 37z" fill="var(--fill)" stroke="var(--edge)" stroke-width="2"/><circle cx="15" cy="14.5" r="5" fill="#fff" fill-opacity=".9"/></svg>';
  const pins = new Map();
  function pinTargets() {                                // a pin per city; a country with no cities gets one pin in its middle
    const out = [];
    for (const p of allPlaces()) {
      if (p.cities.length) for (const c of p.cities) out.push({ id: c.id, p, c, label: c.name + ', ' + p.name, anchor: [c.lon, c.lat], kind: cityStatus(p, c) });
      else out.push({ id: p.id, p, c: null, label: p.name, anchor: rt(p).anchor, kind: kindOf(p) === 'wish' ? 'want' : 'visited' });
    }
    return out;
  }
  function syncPins() {
    const targets = pinTargets(), live = new Set(targets.map(t => t.id));
    for (const [id, b] of pins) if (!live.has(id)) { b.el.remove(); pins.delete(id); }
    for (const t of targets) {
      let b = pins.get(t.id);
      if (!b) {
        const el = document.createElement('button'); el.type = 'button'; el.innerHTML = PIN_SVG;
        b = { el, hidden: false, t };
        el.addEventListener('click', () => openPanel(b.t.p, b.t.c ? 'cities' : null));
        pinLayer.appendChild(el); pins.set(t.id, b);
      }
      b.t = t; b.el.className = 'pin' + (t.kind === 'want' ? ' wish' : ''); b.el.dataset.name = t.label;
      b.el.setAttribute('aria-label', t.label + (t.kind === 'want' ? ', want to visit' : ', visited'));
    }
  }
  const smooth = t => t * t * (3 - 2 * t);
  function updatePins() {
    const mid = centre();
    for (const b of pins.values()) {
      const a = b.t.anchor, c = Math.cos(G.geoDistance(a, mid));
      const t = Math.max(0, Math.min(1, (c - 0.02) / 0.4));       // 1 facing us, 0 at the horizon
      const q = t > 0 ? proj(a) : null;
      const onScreen = q && q[0] > -40 && q[0] < W + 40 && q[1] > -60 && q[1] < H + 40;
      if (!onScreen) { if (!b.hidden) { b.el.style.visibility = 'hidden'; b.hidden = true; } continue; }
      const cs = b.t.c ? cityRT.get(b.t.c.id) : null, big = cs && cs.size > 70;   // pin steps back so it doesn't hide a large outline
      const s = (0.12 + 0.88 * smooth(t)) * Math.min(1.15, 0.8 + 0.25 * Math.min(zoom, 2)) * (big ? 0.7 : 1);
      if (b.hidden) { b.el.style.visibility = ''; b.hidden = false; }
      b.el.style.opacity = (Math.min(1, t * 2.2) * (big ? 0.5 : 1)).toFixed(2);
      b.el.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
    }
  }

  /* ---------- side lists ---------- */
  function renderLists() {
    const visitedItems = state.visited.map(p => ({ label: p.name, p, c: null, n: p.cities.filter(c => cityStatus(p, c) === 'visited').length }));
    const wishItems = state.wishlist.map(p => ({ label: p.name, p, c: null, n: p.cities.length }))
      .concat(state.visited.flatMap(p => p.cities.filter(c => cityStatus(p, c) === 'want').map(c => ({ label: c.name + ', ' + p.name, p, c, n: 0 }))));
    for (const [items, ul, cnt, empty] of [[visitedItems, $('#listV'), $('#cV'), 'Nothing here yet. Add a country, or search for a city.'], [wishItems, $('#listW'), $('#cW'), 'Pin the countries and cities you are dreaming about.']]) {
      ul.textContent = ''; cnt.textContent = items.length ? '(' + items.length + ')' : '';
      if (!items.length) ul.appendChild(h('li', { class: 'empty', text: empty }));
      for (const it of items.sort((a, b) => a.label.localeCompare(b.label))) {
        const b = h('button', { type: 'button', onclick: () => flyTo(it.p, () => openPanel(it.p, 'cities'), it.c ? [it.c.lon, it.c.lat] : null, it.c ? zoomFor(it.c) : undefined) }, flagEl(it.p.name), it.label, it.n ? h('span', { class: 'n', text: it.n }) : null);
        ul.appendChild(h('li', {}, b));
      }
    }
    const nc = state.visited.reduce((n, p) => n + p.cities.filter(c => cityStatus(p, c) === 'visited').length, 0);
    $('#count').textContent = state.visited.length + (state.visited.length === 1 ? ' country' : ' countries') + (nc ? ' · ' + nc + (nc === 1 ? ' city' : ' cities') : '') + (wishItems.length ? ' · ' + wishItems.length + ' to go' : '');
  }
  function refreshAll() { refreshShapes(); syncPins(); renderLists(); }

  /* =====================================================================
     CITY LOOKUP: OpenStreetMap Nominatim, only when you search, and every result is cached forever.
     Nominatim's rules: 1 request/second max, no search-as-you-type, credit OpenStreetMap.
     ===================================================================== */
  function rdp(pts, tol) {                                   // Douglas-Peucker: fewer points, same shape
    if (pts.length <= 5) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]], t2 = tol * tol;
    while (stack.length) {
      const [a, b] = stack.pop(); let dmax = 0, idx = -1;
      const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
      for (let i = a + 1; i < b; i++) {
        const [px, py] = pts[i]; let d;
        if (l2 === 0) d = (px - x1) ** 2 + (py - y1) ** 2;
        else { const t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1); d = (px - x1 - t * dx) ** 2 + (py - y1 - t * dy) ** 2; }
        if (d > dmax) { dmax = d; idx = i; }
      }
      if (dmax > t2 && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }
  const ringArea = r => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a / 2; };
  function prepGeo(g) {
    /* OpenStreetMap gives outlines counter-clockwise (the GeoJSON standard). The globe library needs outer rings
       CLOCKWISE; the other way round it fills the whole planet. So every ring is re-wound here. */
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    for (const tol of [0.0002, 0.0005, 0.0012, 0.003, 0.008]) {
      let total = 0;
      const out = polys.map(poly => poly.map((ring, i) => {
        let r = rdp(ring, tol).map(q => [Math.round(q[0] * 1e5) / 1e5, Math.round(q[1] * 1e5) / 1e5]);
        if (r.length < 4) return null;
        const a = ringArea(r); if ((i === 0 && a > 0) || (i > 0 && a < 0)) r = r.reverse();
        total += r.length; return r;
      }).filter(Boolean)).filter(poly => poly.length);
      if (total <= 3000 || tol === 0.008) return out.length ? { type: 'MultiPolygon', coordinates: out } : null;
    }
    return null;
  }
  function toResult(r) {
    const a = r.address || {}, lat = +r.lat, lon = +r.lon;
    if (!isFinite(lat) || !isFinite(lon)) return null;
    const g = r.geojson;
    return {
      key: String(r.osm_type || 'x')[0].toUpperCase() + (r.osm_id || ''),
      name: String(r.name || String(r.display_name || '').split(',')[0]).trim() || 'Unnamed place',
      region: [a.state || a.region || a.county, a.country].filter(Boolean).join(', '),
      country: a.country || '', cc: String(a.country_code || '').toLowerCase(), lat, lon,
      geo: g && (g.type === 'Polygon' || g.type === 'MultiPolygon') ? prepGeo(g) : null
    };
  }
  let nomChain = Promise.resolve(), lastNom = 0;
  function nomFetch(url) {                                   // one request at a time, at least 1.1 s apart
    const run = async () => {
      const wait = lastNom + 1100 - Date.now(); if (wait > 0) await sleep(wait);
      lastNom = Date.now();
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    };
    const p = nomChain.then(run, run); nomChain = p.catch(() => {}); return p;
  }
  async function searchCities(q, cc) {
    q = q.trim(); const ck = 'q1:' + (cc || '') + ':' + key(q);
    const hit = await dbGet('queries', ck);
    if (hit && hit.results) return { results: hit.results, cached: true };
    const base = 'https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&polygon_geojson=1&polygon_threshold=0.0003&limit=6&accept-language=en&q=' + encodeURIComponent(q) + (cc ? '&countrycodes=' + cc : '');
    let raw = await nomFetch(base + '&featuretype=settlement');
    if (!raw.length) raw = await nomFetch(base);
    const results = raw.map(toResult).filter(Boolean);
    if (results.length) dbPutNow('queries', ck, { results, at: Date.now() });
    return { results };
  }
  const tagFor = r => h('i', { class: 'tag' + (r.geo ? '' : ' dim'), text: r.geo ? 'outline' : 'point only' });

  function addCity(p, r, status) {
    if (p.cities.some(x => (r.key && x.osm === r.key) || (key(x.name) === key(r.name) && Math.abs(x.lat - r.lat) < 0.2 && Math.abs(x.lon - r.lon) < 0.2))) { toast(r.name + ' is already in the list.'); return false; }
    p.cities.push({ id: uid(), name: r.name, region: r.region || '', lat: r.lat, lon: r.lon, osm: r.key || '', geo: r.geo || null, status });
    save(); refreshAll(); return true;
  }
  function zoomFor(c) {                                      // zoom level that fits the city on screen
    const cs = cityShape(c); if (!cs.bb) return 12;
    const s = Math.max(0.0015, G.geoDistance([cs.bb[0], cs.bb[1]], [cs.bb[2], cs.bb[3]]));
    return clamp(0.5 * Math.min(W, H) / (s * baseR), 1.5, ZMAX);
  }
  function newPlace(kind, name, at) {
    const p = { id: uid(), name, notes: '', cities: [] };
    if (at) { p.lat = at[0]; p.lon = at[1]; }
    if (kind === 'visited') Object.assign(p, { photos: [], people: [], album: '' });
    (kind === 'visited' ? state.visited : state.wishlist).push(p); return p;
  }
  function moveToVisited(p, convertCities) {
    state.wishlist = state.wishlist.filter(x => x !== p);
    Object.assign(p, { photos: p.photos || [], people: p.people || [], album: p.album || '' });
    if (convertCities) p.cities.forEach(c => { c.status = 'visited'; });
    state.visited.push(p); save(); refreshAll();
  }
  function addCityFromSearch(kind, r) {                      // used by the side boxes: finds or creates the country
    const f = r.cc && byIso2.get(r.cc), cname = f ? f.properties.name : (r.country || 'Unknown');
    let p = state.visited.find(x => key(x.name) === key(cname)), pw = state.wishlist.find(x => key(x.name) === key(cname));
    if (kind === 'visited') {
      if (!p && pw) { moveToVisited(pw, false); p = pw; }
      if (!p) p = newPlace('visited', cname, f ? null : [r.lat, r.lon]);
    } else if (!p && !pw) p = newPlace('wish', cname, f ? null : [r.lat, r.lon]);
    else p = p || pw;
    const status = (kind === 'visited') ? 'visited' : 'want';
    if (addCity(p, r, status)) { toast(r.name + ' added.' + (r.geo ? '' : ' (OpenStreetMap has no outline for it, so it shows as a dot.)')); }
    const c = p.cities.find(x => x.osm === r.key) || p.cities[p.cities.length - 1];
    if (c) flyTo(p, null, [c.lon, c.lat], zoomFor(c));
  }

  /* ---------- adding countries / cities from the side boxes ---------- */
  function addPlace(kind, f) {
    const name = f.properties.name;
    const dupV = state.visited.find(p => key(p.name) === key(name)), dupW = state.wishlist.find(p => key(p.name) === key(name));
    if (kind === 'visited') {
      if (dupV) { flyTo(dupV, () => openPanel(dupV)); return name + ' is already in your list.'; }
      if (dupW) { markVisited(dupW); return name + ' moved from your wish list to visited.'; }
    } else {
      if (dupW) { flyTo(dupW, () => openPanel(dupW)); return name + ' is already pinned.'; }
      if (dupV) { flyTo(dupV, () => openPanel(dupV)); return 'You have already been to ' + name + '.'; }
    }
    const p = newPlace(kind, name); save(); refreshAll();
    flyTo(p, () => openPanel(p, 'cities'));
    return name + (kind === 'visited' ? ' added. Now add the cities you visited.' : ' pinned. Add the cities you want to see.');
  }
  function markVisited(p) { moveToVisited(p, true); flyTo(p, () => openPanel(p, 'cities')); }

  /* suggestions while typing a country: flag + name */
  const SUG_ALL = G.countries.map(f => f.properties.name).sort();
  const ALIAS_LIST = Object.entries(ALIASES).map(([a, target]) => [a, byName.get(key(target))]).filter(x => x[1]);
  function suggest(q) {
    q = key(q); if (!q) return [];
    const out = [], seen = new Set(), add = (name, rank) => { if (!seen.has(name)) { seen.add(name); out.push([rank, name]); } };
    for (const n of SUG_ALL) { const k = key(n); if (k.startsWith(q)) add(n, 0); else if (k.split(' ').some(w => w.startsWith(q))) add(n, 1); else if (k.includes(q)) add(n, 2); }
    for (const [a, f] of ALIAS_LIST) if (a.startsWith(q)) add(f.properties.name, 1);
    return out.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1])).slice(0, 6).map(x => x[1]);
  }
  for (const [id, kind] of [['#addV', 'visited'], ['#addW', 'wish']]) {
    const form = $(id), input = form.querySelector('input');
    if (!input) continue;
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.placeholder = kind === 'visited' ? 'Add a country or city…' : 'Pin a country or city…';
    const box = h('ul', { class: 'sug', role: 'listbox', hidden: true }); form.append(box);
    let active = -1, items = [], rows = [], seq = 0;
    const close = () => { seq++; box.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); };
    const mark = () => items.forEach((li, i) => li.classList.toggle('on', i === active));
    const show = list => {
      rows = list; box.textContent = ''; active = -1;
      items = list.map(r => { const li = h('li', { role: 'option', class: r.cls || '' }, r.nodes); li.addEventListener('mousedown', e => { e.preventDefault(); if (r.act) r.act(); }); box.append(li); return li; });
      box.hidden = !list.length; input.setAttribute('aria-expanded', list.length ? 'true' : 'false');
    };
    const done = () => { input.value = ''; close(); };
    const pickCountry = f => { toast(addPlace(kind, f)); done(); };
    const runCity = async () => {
      const q = input.value.trim(); if (q.length < 2) { toast('Type at least 2 letters.'); return; }
      const my = ++seq; show([{ cls: 'note', nodes: ['Searching OpenStreetMap…'] }]);
      try {
        const { results } = await searchCities(q, ''); if (my !== seq) return;
        if (!results.length) { show([{ cls: 'note', nodes: ['No match for “' + q + '”. Try adding the country, like “Lugano Switzerland”.'] }]); return; }
        show(results.map(r => ({ cls: 'res', nodes: [flagImg(r.cc), h('span', {}, h('b', { text: r.name }), ' ', h('em', { text: r.region }), ' ', tagFor(r))], act: () => { addCityFromSearch(kind, r); done(); } })));
      } catch (e) { if (my === seq) show([{ cls: 'note', nodes: ['Could not reach the city search. Check your connection.'] }]); }
    };
    const refresh = () => {
      const q = input.value.trim(), list = suggest(q).map(n => ({ nodes: [flagEl(n), n], act: () => pickCountry(findCountry(n)) }));
      if (q.length >= 2) list.push({ cls: 'cityrow', nodes: ['🔎 Search cities for “' + q + '”'], act: runCity });
      show(list);
    };
    const submitText = () => {
      if (active >= 0 && rows[active] && rows[active].act) return rows[active].act();
      const f = findCountry(input.value); if (f) return pickCountry(f);
      runCity();
    };
    input.addEventListener('input', refresh);
    input.addEventListener('focus', () => { if (input.value.trim()) refresh(); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (box.hidden) refresh(); if (!items.length) return; e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark();
      } else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
    });
    form.addEventListener('submit', e => { e.preventDefault(); submitText(); });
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

  let cur = null, tab = 'photos', photoIdx = null, personEdit = null, focusCity = false;
  function openPanel(p, startTab) {
    cur = p; photoIdx = null; personEdit = null;
    tab = kindOf(p) === 'visited' ? (startTab || (p.cities.length ? 'photos' : 'cities')) : (startTab === 'notes' ? 'notes' : 'cities');
    renderPanel(); if (!panel.open) panel.showModal();
  }
  function renderPanel() {
    const p = cur, kind = kindOf(p);
    if (!kind) { panel.close(); return; }
    panel.textContent = '';
    panel.append(h('div', { class: 'phead' },
      h('h2', { id: 'pTitle' }, flagEl(p.name), p.name),
      kind === 'wish' ? h('button', { type: 'button', class: 'btn', text: '✓ I’ve been to ' + p.name, onclick: () => { moveToVisited(p, true); tab = 'cities'; renderPanel(); toast(p.name + ' moved to visited.'); } }) : null,
      h('span', { class: 'badge ' + (kind === 'visited' ? 'v' : 'w'), text: kind === 'visited' ? 'Visited' : 'Want to visit' }),
      h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => panel.close(), text: '✕' })));
    const tabList = kind === 'visited'
      ? [['cities', 'Cities (' + p.cities.length + ')'], ['photos', 'Photos (' + p.photos.length + ')'], ['people', 'People (' + p.people.length + ')'], ['notes', 'Notes']]
      : [['cities', 'Cities (' + p.cities.length + ')'], ['notes', 'Notes']];
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    for (const [id, label] of tabList) tabs.append(h('button', { type: 'button', role: 'tab', 'aria-selected': tab === id ? 'true' : 'false', text: label, onclick: () => { tab = id; photoIdx = null; personEdit = null; renderPanel(); } }));
    panel.append(tabs);
    const body = h('div', { class: 'pbody' });
    panel.append(body);
    if (tab === 'cities') body.append(citiesBody(p));
    else if (tab === 'photos' && kind === 'visited') body.append(photosBody(p));
    else if (tab === 'people' && kind === 'visited') body.append(peopleBody(p));
    else body.append(notesBody(p));
  }
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
  panel.addEventListener('close', () => { lastInput = performance.now(); save(); renderLists(); });

  function removeButton(p) {
    return h('button', { type: 'button', class: 'btn danger', text: 'Remove ' + p.name, onclick: () => {
      const n = (p.photos ? p.photos.length : 0), m = (p.people ? p.people.length : 0);
      const extra = (n || m || p.cities.length) ? '\n\nThis also deletes its ' + p.cities.length + ' city outline(s), ' + n + ' photo(s) and ' + m + ' people.' : '';
      if (!confirm('Remove ' + p.name + '?' + extra)) return;
      state.visited = state.visited.filter(x => x !== p); state.wishlist = state.wishlist.filter(x => x !== p);
      save(); refreshAll(); panel.close();
    } });
  }
  function notesField(p, label, hint) {
    const ta = h('textarea', { value: p.notes || '', placeholder: hint, oninput: () => { p.notes = ta.value; save(); } });
    return field(label, ta);
  }
  function notesBody(p) {
    const visited = kindOf(p) === 'visited';
    const album = visited ? h('input', { type: 'url', value: p.album || '', placeholder: 'https://…', oninput: () => { p.album = album.value.trim(); save(); } }) : null;
    return h('div', {},
      notesField(p, 'Notes about ' + p.name, visited ? 'Trip dates, favourite food, what surprised you, tips for next time…' : 'Things to see, who to visit, best season, ideas…'),
      album ? field('Link to full photo album (optional)', album) : null,
      album && p.album ? h('p', {}, h('a', { href: p.album, target: '_blank', rel: 'noopener noreferrer', style: 'color:var(--gold);font-weight:700', text: 'Open full album ↗' })) : null,
      h('div', { class: 'row', style: 'margin-top:18px' }, removeButton(p)));
  }

  /* cities tab */
  function resultRow(p, r) {
    const wish = kindOf(p) === 'wish';
    const add = st => () => { if (addCity(p, r, st)) { focusCity = true; renderPanel(); toast(r.name + ' added.' + (r.geo ? '' : ' (No outline in OpenStreetMap, so it shows as a dot.)')); } };
    return h('div', { class: 'crow' },
      h('div', { class: 'cname' }, h('b', { text: r.name }), h('span', { class: 'muted' }, r.region, ' ', tagFor(r))),
      wish ? h('button', { type: 'button', class: 'btn', text: 'Add', onclick: add('want') })
        : [h('button', { type: 'button', class: 'btn', text: 'Been here', onclick: add('visited') }), h('button', { type: 'button', class: 'btn ghost', text: 'Want to go', onclick: add('want') })]);
  }
  function citiesBody(p) {
    const kind = kindOf(p), cc = flagCode(p.name);
    const input = h('input', { type: 'text', placeholder: 'Search a city or town in ' + p.name + ', then press Enter', autocomplete: 'off', 'aria-label': 'Search for a city in ' + p.name });
    const status = h('p', { class: 'muted', style: 'margin:8px 0 0;min-height:1.4em' });
    const found = h('div', { class: 'cities', style: 'margin-top:8px' });
    let seq = 0;
    const run = async () => {
      const q = input.value.trim();
      if (q.length < 2) { status.textContent = 'Type at least 2 letters, then press Enter.'; return; }
      const my = ++seq; found.textContent = ''; status.textContent = 'Searching OpenStreetMap…';
      try {
        const { results, cached } = await searchCities(q, /^[a-z]{2}$/.test(cc) ? cc : '');
        if (my !== seq) return;
        if (!results.length) { status.textContent = 'No match for “' + q + '” in ' + p.name + '. Try another spelling.'; return; }
        status.textContent = cached ? 'From your saved lookups. Pick the one you mean:' : 'Pick the one you mean:';
        for (const r of results) found.append(resultRow(p, r));
      } catch (e) { if (my === seq) status.textContent = 'Could not reach the city search. Check your connection and try again.'; }
    };
    if (focusCity) { focusCity = false; setTimeout(() => input.focus(), 0); }

    const list = h('div', { class: 'cities', style: 'margin-top:18px' });
    for (const c of p.cities.slice().sort((a, b) => a.name.localeCompare(b.name))) {
      const st = h('select', { 'aria-label': 'Status of ' + c.name, onchange: () => { c.status = st.value; save(); refreshAll(); } },
        h('option', { value: 'visited', selected: cityStatus(p, c) === 'visited', text: 'Been here' }), h('option', { value: 'want', selected: cityStatus(p, c) === 'want', text: 'Want to go' }));
      list.append(h('div', { class: 'crow' },
        h('div', { class: 'cname' }, h('b', { text: c.name }), h('span', { class: 'muted' }, c.region, ' ', tagFor(c))),
        kind === 'visited' ? st : null,
        h('button', { type: 'button', class: 'btn ghost', text: 'Show on globe', onclick: () => { panel.close(); flyTo(p, null, [c.lon, c.lat], zoomFor(c)); } }),
        h('button', { type: 'button', class: 'x sm', 'aria-label': 'Remove ' + c.name, text: '✕', onclick: () => { p.cities = p.cities.filter(x => x !== c); save(); refreshAll(); renderPanel(); } })));
    }
    return h('div', {},
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: p.cities.length ? 'Each city below gets its own boundary line on the globe. Zoom in far enough and you will see it.' : (kind === 'visited' ? 'You’ve been to ' + p.name + '. Add the cities and towns you actually visited: each gets its boundary drawn on the globe.' : 'Add the cities in ' + p.name + ' you want to visit.') }),
      h('form', { class: 'citysearch', onsubmit: e => { e.preventDefault(); run(); } }, input, h('button', { type: 'submit', class: 'btn', text: 'Search' })),
      status, found, p.cities.length ? list : null);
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

  /* ---------- optional country tint ---------- */
  const shade = $('#shade');
  shade.value = state.prefs.shade;
  shade.addEventListener('change', () => { state.prefs.shade = shade.value; save(); });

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
      state = normalise(d); RT.clear(); cityRT.clear(); shade.value = state.prefs.shade; save(); refreshAll(); toast('Backup restored.');
    } catch { toast('That does not look like a travel backup file.'); }
  });
  function normalise(d) {
    const fix = p => Object.assign({ id: uid(), notes: '' }, p, { cities: (p.cities || []).map(c => Object.assign({ id: uid(), status: 'visited' }, c)) });
    return {
      visited: d.visited.map(p => Object.assign(fix(p), { photos: p.photos || [], people: p.people || [], album: p.album || '' })),
      wishlist: d.wishlist.map(p => { const q = fix(p); q.cities.forEach(c => { c.status = 'want'; }); return q; }),
      prefs: { shade: d.prefs && d.prefs.v === 2 ? d.prefs.shade : 'off', v: 2 }
    };
  }

  /* ---------- spinning, dragging, zooming ---------- */
  let spin = 0, lastInput = -1e9, dragging = false, vx = 0, vy = 0, fly = null, down = null;
  const SPIN_DPS = 7;
  const ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const clampLat = v => Math.max(-90, Math.min(90, v));
  const wrap180 = d => ((d + 540) % 360) - 180;
  function flyTo(p, then, at, zoomTo) {
    const a = at || rt(p).anchor;
    const z1 = zoomTo === undefined ? Math.min(zoom, 1.4) : zoomTo;
    const target = [-a[0], clampLat(-a[1] * (z1 > 3 ? 1 : 0.85))];
    spin = 0; vx = vy = 0;                                // kill any leftover spin so the flight lands exactly on target
    fly = { t: 0, dur: 1.1 + 0.22 * Math.abs(Math.log(z1 / zoom)), from: rot.slice(), dl: wrap180(target[0] - rot[0]), dp: target[1] - rot[1], z0: zoom, z1, then };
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
  const onWheel = e => {                                   // zooms toward the cursor, so you can steer straight to a city
    e.preventDefault(); fly = null;
    const x = e.clientX, y = e.clientY;
    proj.rotate([rot[0], rot[1], 0]);
    const inside = (x - cx) ** 2 + (y - cy) ** 2 < R * R, ll0 = inside ? proj.invert([x, y]) : null;
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0016), 0.7, ZMAX); setScale();
    if (ll0) for (let i = 0; i < 2; i++) {
      proj.rotate([rot[0], rot[1], 0]);
      const ll1 = proj.invert([x, y]); if (!ll1) break;
      rot[0] += wrap180(ll1[0] - ll0[0]); rot[1] = clampLat(rot[1] + (ll1[1] - ll0[1]));
    }
    lastInput = performance.now();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });
  pinLayer.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('resize', layout);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (fly) {
      spin = 0; vx = vy = 0;
      fly.t += dt; const u = Math.min(1, fly.t / fly.dur), e = ease(u);
      rot[0] = fly.from[0] + fly.dl * e; rot[1] = clampLat(fly.from[1] + fly.dp * e);
      if (fly.z0 !== fly.z1) { zoom = Math.exp(Math.log(fly.z0) + (Math.log(fly.z1) - Math.log(fly.z0)) * e); setScale(); }
      if (u >= 1) { const cb = fly.then; fly = null; if (cb) cb(); }
    } else if (!dragging) {
      rot[0] += vx * dt; rot[1] = clampLat(rot[1] + vy * dt);
      const decay = Math.exp(-dt * 3); vx *= decay; vy *= decay;
      const idle = now - lastInput > 2500 && !panel.open && !reduce && !pinHover() && zoom < 2.5;   // no auto-spin when zoomed in on a city
      if (zoom >= 2.5) spin = 0;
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
  dbGet('kv', 'state').then(d => { if (d && Array.isArray(d.visited)) { state = normalise(d); RT.clear(); cityRT.clear(); shade.value = state.prefs.shade; refreshAll(); } }).catch(fail);
})();