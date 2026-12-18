/* urss-plus.js — à charger APRÈS le script principal (juste avant </body>)
   Ajoute : photos des bâtiments (Wikimedia Commons), adresse → Maps / Apple Plans / Street View,
   et un itinéraire optimisé (le moins de km possible) avec liens Google Maps par segments. */
(() => {
  const $ = s => document.querySelector(s);
  const ll = p => p.lat + ',' + p.lng;
  const full = p => `${p.name.replace(/\[.*?\]/g, '').trim()}, ${p.address}, Chișinău, Moldova`;

  // ---------- SPOT AJOUTÉ : fresque olympique Paris 2024 ----------
  // Position approximative (angle bd. Ștefan cel Mare / str. Ismail) : corrige lat/lng si besoin.
  if (!PLACES.some(p => p.id === 42)) PLACES.push({
    id: 42, name: "Fresque « Visul Olimpic » (Paris 2024)", cat: "bonus", lat: 47.0158, lng: 28.8474,
    address: "bd. Ștefan cel Mare și Sfînt 6 (angle str. Ismail)",
    desc: "Fresque de 400 m² (Dmitri Potapov & Victor Zucker, mai 2024) sur le pignon d'un immeuble : flamme olympique, athlètes moldaves en vitrail. Peinte sur un bloc soviétique, pas une œuvre d'époque.",
    tip: "Plan large de nuit depuis le trottoir d'en face : la fresque est éclairée. Dézoom arrière sur la flamme.",
    extOnly: true });

  // ---------- CSS ----------
  const st = document.createElement('style');
  st.textContent = `#detail-modal>div{max-height:92vh;overflow-y:auto}
  .ph-row{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}
  .ph-row img{flex:0 0 82%;height:176px;object-fit:cover;border-radius:10px;scroll-snap-align:start;background:#0d0e11}`;
  document.head.appendChild(st);

  // ---------- PHOTOS (Wikimedia Commons, sans clé API) ----------
  const NAMEQ = { 42: 'Visul Olimpic mural Chișinău', 2: 'Circul Chișinău', 6: 'Casa de Modă Venus Chișinău', 8: 'Palatul Prezidențial Chișinău', 11: 'Guguță Chișinău',
    12: 'Fântâna Floarea de Piatră Chișinău', 19: 'Gara autogară mozaic Chișinău', 20: 'Moldtelecom mozaic Tighina Chișinău',
    22: 'Moldtelecom turn Chișinău', 24: 'Hotel Național Chișinău', 28: 'Hotel Cosmos Chișinău', 30: 'Gara Chișinău mozaic',
    32: 'Plowman of the Universe mosaic Chișinău', 37: 'Romanița Chișinău', 41: 'Porțile Orașului Chișinău', 40: 'Lenin Moldexpo Chișinău' };
  const API = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=700&iiextmetadatafilter=Artist|LicenseShortName&';
  const strip = s => (s || '').replace(/<[^>]+>/g, '').slice(0, 60);
  let PC = {};
  try { PC = JSON.parse(localStorage.getItem('urss_photos_v1') || '{}'); } catch (e) {}

  async function commons(params) {
    const j = await (await fetch(API + params)).json();
    return Object.values((j.query && j.query.pages) || {})
      .sort((a, b) => (a.index || 0) - (b.index || 0))
      .filter(p => p.imageinfo && /\.(jpe?g|png|webp)$/i.test(p.title))
      .map(p => { const i = p.imageinfo[0], m = i.extmetadata || {};
        return { src: i.thumburl || i.url, page: i.descriptionurl, by: strip(m.Artist && m.Artist.value), lic: m.LicenseShortName && m.LicenseShortName.value }; });
  }

  async function getPhotos(p) {
    if (PC[p.id]) return PC[p.id];
    let out = [];
    try {
      const q = NAMEQ[p.id] || p.name.replace(/\[.*?\]|\(.*?\)|[„”«»"]/g, '').trim() + ' Chișinău';
      out = await commons('generator=search&gsrnamespace=6&gsrlimit=6&gsrsearch=' + encodeURIComponent(q));
    } catch (e) {}
    if (out.length < 3) {
      try {
        const g = await commons('generator=geosearch&ggsnamespace=6&ggslimit=8&ggsradius=250&ggscoord=' + encodeURIComponent(p.lat + '|' + p.lng));
        g.forEach(x => { if (!out.some(o => o.src === x.src)) out.push(x); });
      } catch (e) {}
    }
    out = out.slice(0, 5);
    if (out.length) { PC[p.id] = out; try { localStorage.setItem('urss_photos_v1', JSON.stringify(PC)); } catch (e) {} }
    return out;
  }

  // ---------- MODAL : photos + liens adresse ----------
  const origOpen = window.openDetail;
  window.openDetail = function (id) {
    origOpen(id);
    const p = PLACES.find(x => x.id === id), box = $('#detail-content');
    if (!p || !box) return;

    // Le bouton Maps existant cherche désormais par nom + adresse
    const mapsBtn = box.querySelector('a[href*="maps/search"]');
    if (mapsBtn) mapsBtn.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(full(p));

    const tip = box.querySelector('.border-l-2');
    const ph = document.createElement('div');
    ph.className = 'space-y-1.5';
    ph.innerHTML = '<div class="text-[11px] text-gray-400">Recherche de photos…</div>';
    if (tip) tip.parentNode.insertBefore(ph, tip);

    const extra = document.createElement('div');
    extra.className = 'grid grid-cols-3 gap-2';
    const b = 'py-2 px-2 rounded-lg bg-[#0d0e11] border border-[#292c35] text-[11px] font-bold text-center text-[#ede9df] hover:border-[#e0ae3f]';
    extra.innerHTML = `
      <a class="${b}" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ll(p)}&travelmode=walking">Y aller</a>
      <a class="${b}" target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ll(p)}">Street View</a>
      <a class="${b}" target="_blank" rel="noopener" href="https://maps.apple.com/?daddr=${ll(p)}&q=${encodeURIComponent(p.name)}">Apple Plans</a>
      <button type="button" id="cp-addr" class="${b} col-span-3">Copier l'adresse : ${p.address}</button>`;
    box.appendChild(extra);
    extra.querySelector('#cp-addr').onclick = async () => {
      try { await navigator.clipboard.writeText(full(p)); showToast('Adresse copiée.'); } catch (e) { showToast(full(p)); }
    };

    getPhotos(p).then(list => {
      if (activeId !== id || !ph.isConnected) return;
      if (!list.length) {
        ph.innerHTML = `<a class="text-[11px] text-[#e0ae3f] underline" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(p.name + ' Chișinău')}">Aucune photo trouvée : voir sur Google Images ↗</a>`;
        return;
      }
      ph.innerHTML = `<div class="ph-row">${list.map(x => `<img src="${x.src}" loading="lazy" alt="${p.name}" onerror="this.remove()">`).join('')}</div>
        <div class="text-[9px] text-gray-500">Photos Wikimedia Commons, parfois approximatives · ${list.map((x, i) => `<a class="underline" target="_blank" rel="noopener" href="${x.page}">${i + 1}${x.by ? ' ' + x.by : ''}${x.lic ? ' (' + x.lic + ')' : ''}</a>`).join(' · ')}</div>`;
    });
  };

  // ---------- ITINÉRAIRE OPTIMISÉ ----------
  const hav = (a, b) => {
    const t = x => x * Math.PI / 180, dl = t(b.lat - a.lat), dn = t(b.lng - a.lng);
    const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dn / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3; // ×1,3 = détour des rues
  };
  const len = r => r.reduce((s, p, i) => i ? s + hav(r[i - 1], p) : s, 0);

  function solve(start, pts, loop) {
    let rest = [...pts], route = [], cur = start;
    while (rest.length) {
      let bi = 0, bd = 1e9;
      rest.forEach((p, i) => { const d = hav(cur, p); if (d < bd) { bd = d; bi = i; } });
      cur = rest.splice(bi, 1)[0]; route.push(cur);
    }
    const wrap = r => [start, ...r, ...(loop ? [start] : [])];
    for (let imp = true; imp;) {
      imp = false;
      for (let i = 0; i < route.length - 1; i++)
        for (let j = i + 1; j < route.length; j++) {
          const c = [...route.slice(0, i), ...route.slice(i, j + 1).reverse(), ...route.slice(j + 1)];
          if (len(wrap(c)) < len(wrap(route)) - 1e-6) { route = c; imp = true; }
        }
    }
    return route;
  }

  state.plus = Object.assign({ scope: 'unfilmed', mode: 'mixte', from: 'hotel', loop: false, skip: [] }, state.plus || {});
  if (!Array.isArray(state.plus.skip)) state.plus.skip = [];
  let gpsPos = null, optLayer = L.layerGroup().addTo(map);

  const sel = 'px-2 py-1.5 rounded-lg bg-[#0d0e11] border border-[#292c35] text-xs text-[#ede9df] outline-none w-full';
  const panel = document.createElement('div');
  panel.className = 'bg-[#15171c] border border-[#e0ae3f]/60 rounded-xl p-3 space-y-3';
  panel.innerHTML = `
    <h2 class="text-xs font-bold text-[#e0ae3f]">Itinéraire optimisé (ordre le plus court)</h2>
    <div class="grid grid-cols-2 gap-2">
      <select id="op-scope" class="${sel}">
        <option value="unfilmed">Tous les non filmés</option>
        <option value="short">Short YT non filmés</option>
        <option value="shortmosaic">Short + mosaïques</option>
        <option value="all">Tous les spots</option>
      </select>
      <select id="op-mode" class="${sel}">
        <option value="mixte">Mixte (à pied / Bolt)</option>
        <option value="walking">Tout à pied</option>
        <option value="driving">Tout en Bolt</option>
      </select>
      <select id="op-from" class="${sel}">
        <option value="hotel">Départ : Hotel Iris</option>
        <option value="gps">Départ : ma position</option>
      </select>
      <label class="flex items-center gap-2 text-xs text-gray-300 px-1"><input type="checkbox" id="op-loop" class="accent-[#e0ae3f]"> Retour à l'hôtel</label>
    </div>
    <div id="op-out" class="space-y-2"></div>`;
  const host = $('#tab-routes .max-w-3xl');
  host.insertBefore(panel, host.firstChild);
  $('#op-scope').value = state.plus.scope; $('#op-mode').value = state.plus.mode;
  $('#op-from').value = state.plus.from; $('#op-loop').checked = state.plus.loop;

  function pool() {
    const o = state.plus, nf = p => !state.filmed.includes(p.id);
    return PLACES.filter(p => p.id !== 0 && (
      o.scope === 'all' ? true :
      o.scope === 'unfilmed' ? nf(p) :
      o.scope === 'short' ? p.cat === 'short' && nf(p) :
      (p.cat === 'short' || p.cat === 'mosaic') && nf(p)));
  }

  const skipSet = () => new Set(state.plus.skip);
  const pick = () => { const s = skipSet(); return pool().filter(p => !s.has(p.id)); };

  // ----- liste avec cases à cocher + miniatures -----
  const thumb = p => `<img data-ph="${p.id}" alt="" onclick="openDetail(${p.id})" class="w-14 h-14 rounded-lg object-cover bg-[#292c35] flex-shrink-0">`;
  const rowHtml = (p, label, info, on) => `
    <div class="flex items-center gap-2 p-1.5 rounded-lg bg-[#0d0e11] border border-[#292c35] text-[11px] ${on ? '' : 'opacity-50'}">
      <input type="checkbox" ${on ? 'checked' : ''} onchange="urssTog(${p.id})" class="w-5 h-5 accent-[#e0ae3f] flex-shrink-0">
      ${thumb(p)}
      <div class="flex-1 min-w-0">
        <div class="font-mono-tech text-[#e0ae3f]">${label}</div>
        <button type="button" class="block w-full text-left truncate text-[#ede9df]" onclick="focusOnMap(${p.id})">${p.name}</button>
        <div class="font-mono-tech text-gray-400 truncate">${info}</div>
      </div>
    </div>`;
  const bcls = 'flex-1 py-1.5 rounded-lg bg-[#0d0e11] border border-[#292c35] text-[11px] font-bold text-[#ede9df]';
  const ctrl = `<div class="flex gap-2"><button type="button" class="${bcls}" onclick="urssAll(true)">Tout cocher</button><button type="button" class="${bcls}" onclick="urssAll(false)">Tout décocher</button></div>`;
  const excl = () => { const s = skipSet(); return pool().filter(p => s.has(p.id)).map(p => rowHtml(p, '—', 'exclu : décoché', false)).join(''); };

  let tq = [], busy = 0;
  function pump() { while (busy < 3 && tq.length) { busy++; tq.shift()().catch(() => {}).finally(() => { busy--; pump(); }); } }
  function loadThumbs(root) {
    tq = [];
    root.querySelectorAll('img[data-ph]').forEach(img => {
      const p = PLACES.find(x => x.id == img.dataset.ph);
      tq.push(() => getPhotos(p).then(l => { if (l[0] && img.isConnected) img.src = l[0].src.replace('/700px-', '/250px-'); }));
    });
    pump();
  }
  function syncMarkers() {
    const s = skipSet();
    PLACES.forEach(p => {
      const m = markers[p.id]; if (!m) return;
      if (s.has(p.id)) { if (map.hasLayer(m)) map.removeLayer(m); } else if (!map.hasLayer(m)) m.addTo(map);
    });
  }
  window.urssTog = id => { const s = state.plus.skip, i = s.indexOf(id); if (i < 0) s.push(id); else s.splice(i, 1); saveState(); compute(); renderMap(); };
  window.urssAll = on => { state.plus.skip = on ? [] : pool().map(p => p.id); saveState(); compute(); renderMap(); };

  const mapsUrl = (seq, mode) => {
    const w = seq.slice(1, -1).map(ll).join('|');
    return `https://www.google.com/maps/dir/?api=1&origin=${ll(seq[0])}&destination=${ll(seq[seq.length - 1])}${w ? '&waypoints=' + w : ''}&travelmode=${mode}`;
  };

  function compute() {
    const o = state.plus, out = $('#op-out');
    const start = o.from === 'gps' && gpsPos ? { id: -1, name: 'Ma position', ...gpsPos } : PLACES[0];
    const pts = pick();
    optLayer.clearLayers();
    if (!pts.length) { out.innerHTML = '<div class="text-xs text-gray-400 py-2">Rien de coché : coche des spots pour recalculer.</div>' + ctrl + '<div class="space-y-1.5">' + excl() + '</div>'; loadThumbs(out); return; }
    const route = solve(start, pts, o.loop), seq = [start, ...route, ...(o.loop ? [start] : [])];
    let km = 0, min = 0, bolts = 0;
    const rows = seq.slice(1).map((p, i) => {
      const d = hav(seq[i], p), bolt = o.mode === 'driving' || (o.mode === 'mixte' && d > 1.0);
      const m = bolt ? 4 + d * 3 : d * 12.5;
      km += d; min += m; if (bolt) bolts++;
      return { p, d, m, bolt, back: o.loop && i === seq.length - 2 };
    });
    const film = route.length * 4, tot = Math.round(min + film);
    L.polyline(seq.map(p => [p.lat, p.lng]), { color: '#ede9df', weight: 3, opacity: 0.9 }).addTo(optLayer);

    const gm = o.mode === 'driving' ? 'driving' : 'walking', chunks = [];
    for (let i = 0; i < seq.length - 1; i += 10) chunks.push(seq.slice(i, i + 11));

    out.innerHTML = `
      <div class="text-[11px] font-mono-tech text-gray-300">${route.length} spots · ≈ ${km.toFixed(1)} km · ≈ ${Math.floor(tot / 60)} h ${String(tot % 60).padStart(2, '0')} (dont ${film} min de tournage)${bolts ? ` · ${bolts} course${bolts > 1 ? 's' : ''} Bolt` : ''}</div>
      <div class="grid grid-cols-2 gap-2">
        ${chunks.map((c, i) => `<a target="_blank" rel="noopener" href="${mapsUrl(c, gm)}" class="py-2 rounded-lg bg-[#d92626] text-white text-[11px] font-bold text-center">Maps — segment ${i + 1}/${chunks.length}</a>`).join('')}
        <button type="button" id="op-show" class="py-2 rounded-lg bg-[#0d0e11] border border-[#292c35] text-[11px] font-bold text-[#ede9df]">Voir sur la carte</button>
      </div>
      ${ctrl}
      <div class="space-y-1.5">${rows.map((r, i) => rowHtml(r.p, r.back ? '↩ retour' : i + 1, `${r.bolt ? '🚕' : '🚶'} ${r.d.toFixed(1)} km`, true)).join('')}${excl()}</div>
      <div class="text-[9px] text-gray-500">Distances estimées à vol d'oiseau ×1,3 : Google Maps recalcule le trajet réel. Les segments partent chacun du dernier arrêt du précédent.</div>`;
    loadThumbs(out);
    $('#op-show').onclick = () => { setTab('map'); setTimeout(() => { map.invalidateSize(); map.fitBounds(L.latLngBounds(seq.map(p => [p.lat, p.lng])), { padding: [40, 40] }); }, 160); };
  }

  function onChange() {
    state.plus = { scope: $('#op-scope').value, mode: $('#op-mode').value, from: $('#op-from').value, loop: $('#op-loop').checked, skip: state.plus.skip };
    saveState();
    if (state.plus.from === 'gps' && !gpsPos) {
      if (!navigator.geolocation) { showToast('GPS indisponible.'); return compute(); }
      showToast('Recherche position GPS...');
      navigator.geolocation.getCurrentPosition(
        pos => { gpsPos = { lat: pos.coords.latitude, lng: pos.coords.longitude }; compute(); },
        () => { showToast('Autorise le GPS, départ Hotel Iris utilisé.'); compute(); });
    } else compute();
  }
  ['#op-scope', '#op-mode', '#op-from', '#op-loop'].forEach(s => $(s).addEventListener('change', onChange));

  const origRender = window.renderMap;
  window.renderMap = function () { origRender(); syncMarkers(); };

  // Recalcule quand on coche « filmé » ailleurs dans l'appli
  const origUI = window.updateAllUI;
  window.updateAllUI = function () { origUI(); compute(); };

  window.updateAllUI(); // affiche le spot 42 sur la carte et dans les listes
  onChange();
})();
