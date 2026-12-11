/* Mind map + infographic: shared AI client, infographic renderer, page shell. */
(function () {
  'use strict';
  var AI_EP = 'https://ai.mekkycs.com/';
  var AI_TOKEN = 'mm_ff7def51bd79508c2413116bce7accb5';
  var KEY = 'mindmap-karim.v1';
  var FONT = '"Noto Naskh Arabic","Segoe UI",Tahoma,system-ui,Arial,sans-serif';

  var L = {
    ar: { ttl: 'خريطة ذهنية وإنفوجرافيك', map: 'خريطة', info: 'إنفوجرافيك', both: 'الاثنين', file: 'مستند', text: 'نص', go: 'حوّل',
      pastePh: 'الصق النص هنا ثم اضغط تحويل', busy: 'جارٍ التحويل بالذكاء الاصطناعي… قد يستغرق نصف دقيقة', ok: 'تم التحويل', bad: 'لم يكتمل التحويل هذه المرة',
      empty: 'لم أجد نصًا في الملف', big: 'الملف كبير جدًا (الحد 20 ميجابايت)', pal: 'اللوحة', dl: 'تنزيل', clear: 'مسح', need: 'ارفع مستندًا أو الصق نصًا أولًا',
      mapDone: 'خريطة', infoDone: 'إنفوجرافيك', noInfo: 'لا يوجد إنفوجرافيك بعد', infoFail: 'الإنفوجرافيك نسخة محلية', localNote: 'نسخة محلية', mapFail: 'لم تُنشأ الخريطة هذه المرة', readBusy: 'جارٍ قراءة الملف…', theme: 'الوضع', lang: 'اللغة', credit: 'مصنوع من أجل كريم مكي' },
    en: { ttl: 'Mind map & infographic', map: 'Mind map', info: 'Infographic', both: 'Both', file: 'File', text: 'Text', go: 'Convert',
      pastePh: 'Paste the text here, then press convert', busy: 'Converting with AI… this can take half a minute', ok: 'Converted', bad: 'the conversion did not complete this time',
      empty: 'No text found in the file', big: 'File too large (20 MB limit)', pal: 'Palette', dl: 'Download', clear: 'Clear', need: 'Upload a document or paste text first',
      mapDone: 'mind map', infoDone: 'infographic', noInfo: 'no infographic yet', infoFail: 'infographic local copy', localNote: 'local copy', mapFail: 'the map was not created this time', readBusy: 'Reading the file…', theme: 'Appearance', lang: 'Language', credit: 'Made for Karim Mekky' },
    fr: { ttl: 'Carte mentale et infographie', map: 'Carte', info: 'Infographie', both: 'Les deux', file: 'Fichier', text: 'Texte', go: 'Convertir',
      pastePh: 'Collez le texte ici, puis lancez la conversion', busy: 'Conversion par IA en cours… une trentaine de secondes', ok: 'Converti', bad: 'la conversion n\'a pas abouti cette fois',
      empty: 'Aucun texte trouvé dans le fichier', big: 'Fichier trop volumineux (20 Mo)', pal: 'Palette', dl: 'Télécharger', clear: 'Effacer', need: 'Téléversez un document ou collez du texte',
      mapDone: 'carte', infoDone: 'infographie', noInfo: "pas encore d'infographie", infoFail: "infographie en version locale", localNote: 'version locale', mapFail: "la carte n'a pas été créée cette fois", readBusy: 'Lecture du fichier…', theme: 'Apparence', lang: 'Langue', credit: 'Fait pour Karim Mekky' }
  };

  var lang = 'ar', theme = 'clay', mode = 'both', pal = 0, pendingMap = null, mapApp = null, infoData = null;

  function T(k) { return (L[lang] && L[lang][k]) || L.ar[k] || k; }
  function uid(p) { return (p || 'n') + Math.random().toString(36).slice(2, 9); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- AI call ---------- */
  function aiCall(op, text, name, cb) {
    var body = JSON.stringify({ op: op, text: String(text).slice(0, 120000), lang: lang, name: name || '' });
    var done = false, to = setTimeout(function () { if (!done) { done = true; cb(new Error('timeout')); } }, 150000);
    function end(err, j) { if (done) return; done = true; clearTimeout(to); cb(err, j); }
    try {
      if (/[?&]fail=1/.test(location.search)) { return end(new Error('simulated')); }
      fetch(AI_EP, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', 'X-MM-Token': AI_TOKEN }, body: body, redirect: 'follow' })
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) { j = null; }
          if (!j) return end(new Error('bad_response'));
          if (j.error) return end(new Error(j.error));
          end(null, j);
        })['catch'](function (e) { end(e || new Error('net')); });
    } catch (e) { end(e); }
  }

  /* ---------- AI tree -> map object (the editor's own format) ---------- */
  function treeToMap(t, name) {
    if (!t || typeof t !== 'object') return null;
    var kids = t.children || t.nodes || [], title = String(t.title || t.name || name || '').trim();
    if (!title || !kids.length) return null;
    var m = { id: uid('m'), name: name || title, root: 'r', layout: 'both', link: 'curve', nodes: {} }, count = 1, MAX = 260;
    m.nodes.r = { id: 'r', t: title.slice(0, 120), p: null, c: [], col: -1, shape: 'pill', note: '', fold: false, dx: 0, dy: 0 };
    function add(pid, tx) { var id = uid(); m.nodes[id] = { id: id, t: tx, p: pid, c: [], col: -1, shape: 'round', note: '', fold: false, dx: 0, dy: 0 }; m.nodes[pid].c.push(id); return id; }
    (function walk(list, pid, depth) {
      if (!list || !list.length || depth > 5) return;
      for (var i = 0; i < list.length && count < MAX; i++) {
        var it = list[i] || {}, tx = String(it.t || it.text || it.title || '').replace(/\s+/g, ' ').trim();
        if (!tx) continue;
        var id = add(pid, tx.slice(0, 160)); count++;
        walk(it.children || it.nodes || [], id, depth + 1);
      }
    })(kids, 'r', 1);
    if (count < 3) return null;
    if (count > 120) Object.keys(m.nodes).forEach(function (k) { var d = 0, n = m.nodes[k]; while (n && n.p) { d++; n = m.nodes[n.p]; } if (d >= 2 && m.nodes[k].c.length) m.nodes[k].fold = true; });
    return m;
  }

  /* ---------- infographic ---------- */
  var PALS = [
    { bg: '#f6ecd9', card: '#fff8ea', ink: '#4a2f1e', mut: '#8a6b52', line: '#e6d6bd', acc: ['#c4623a', '#d9a030', '#b24d3a', '#5b7fb0', '#8a63a0', '#6b8f45'] },
    { bg: '#f4f5f0', card: '#ffffff', ink: '#1c2b2b', mut: '#5d6b6b', line: '#d5dad3', acc: ['#1f6f6b', '#c9871f', '#b8453a', '#4a6fa5', '#7a5aa6', '#3f8f4f'] },
    { bg: '#10181a', card: '#16262a', ink: '#eef3f1', mut: '#9fb3ad', line: '#24383c', acc: ['#57b3a6', '#e0b04a', '#d97a63', '#7fa8dd', '#b892d0', '#8bc34a'] },
    { bg: '#f6f1ea', card: '#ffffff', ink: '#3a2b21', mut: '#7d6a5c', line: '#e3d8cc', acc: ['#b4531f', '#0f766e', '#7c3aed', '#b91c1c', '#0e7490', '#4d7c0f'] }
  ];
  var mc = document.createElement('canvas').getContext('2d');
  function wrap(t, maxW, font) {
    mc.font = font;
    var words = String(t == null ? '' : t).replace(/\s+/g, ' ').trim().split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (mc.measureText(test).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function infoSvg(d, cols) {
    var P = PALS[pal % PALS.length], one = cols === 1;
    var W = one ? 440 : 1200, pad = one ? 20 : 48, inner = W - 2 * pad;
    var FT = one ? 28 : 42, FS = one ? 16 : 20, FV = one ? 26 : 34, FH = one ? 19 : 22, FP = one ? 15 : 16, FF = one ? 13 : 15;
    var rtl = lang === 'ar', anchor = 'start', x0 = rtl ? W - pad : pad;
    var o = [];
    function t(x, y, s, size, weight, fill) {
      return '<text x="' + x + '" y="' + y + '" font-family=' + JSON.stringify(FONT) + ' font-size="' + size + '" font-weight="' + (weight || 400) + '" fill="' + fill + '" text-anchor="' + anchor + '"' + (rtl ? ' direction="rtl"' : '') + '>' + esc(s) + '</text>';
    }
    function rect(x, y, w, h, r, fill, stroke) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '"' : '') + '/>'; }
    function line(y) { return '<line x1="' + pad + '" y1="' + y + '" x2="' + (W - pad) + '" y2="' + y + '" stroke="' + P.line + '" stroke-width="2"/>'; }

    var title = String(d.title || '').trim(), sub = String(d.subtitle || '').trim();
    var tLines = wrap(title, inner, '700 ' + FT + 'px ' + FONT).slice(0, 4);
    var sLines = sub ? wrap(sub, inner, '400 ' + FS + 'px ' + FONT).slice(0, 3) : [];
    var y = pad + FT + 6;
    for (var i = 0; i < tLines.length; i++) { o.push(t(x0, y, tLines[i], FT, 700, P.ink)); y += FT * 1.2; }
    for (var j = 0; j < sLines.length; j++) { y += FS * 0.4; o.push(t(x0, y, sLines[j], FS, 400, P.mut)); y += FS * 1.15; }
    y += 14; o.push(line(y)); y += one ? 20 : 28;

    var stats = (d.stats || []).filter(function (s2) { return s2 && (s2.v || s2.value); }).slice(0, 4);
    if (stats.length) {
      var gap = one ? 10 : 16, cw = (inner - gap * (stats.length - 1)) / stats.length, ch = one ? 92 : 116;
      for (var k = 0; k < stats.length; k++) {
        var cx = rtl ? (W - pad - cw * (k + 1) - gap * k) : (pad + cw * k + gap * k);
        o.push(rect(cx, y, cw, ch, 16, P.card, P.line));
        var sv = String(stats[k].v || stats[k].value || ''), sl = String(stats[k].l || stats[k].label || '');
        var tx = rtl ? cx + cw - (one ? 12 : 20) : cx + (one ? 12 : 20);
        o.push(t(tx, y + ch * 0.46, sv, FV, 700, P.acc[k % P.acc.length]));
        var slL = wrap(sl, cw - (one ? 24 : 40), '400 ' + (one ? 12 : 16) + 'px ' + FONT).slice(0, 2);
        for (var m = 0; m < slL.length; m++) o.push(t(tx, y + ch * 0.72 + m * (one ? 15 : 20), slL[m], one ? 12 : 16, 400, P.mut));
      }
      y += ch + (one ? 16 : 24);
    }

    var secs = (d.sections || []).filter(function (s2) { return s2 && (s2.h || s2.heading) && (s2.pts || s2.points || []).length; }).slice(0, 8);
    if (secs.length) {
      var cols2 = one ? 1 : 2, gap2 = one ? 12 : 20, cw2 = (inner - gap2 * (cols2 - 1)) / cols2, hp = one ? 16 : 24;
      var heights = [], cards = [];
      for (var n = 0; n < secs.length; n++) {
        var s3 = secs[n], head = String(s3.h || s3.heading || ''), pts = (s3.pts || s3.points || []).slice(0, 6).map(String);
        var hL = wrap(head, cw2 - hp * 2 - 24, '700 ' + FH + 'px ' + FONT).slice(0, 2), pL = [], h = hp + hL.length * FH * 1.35 + 4;
        for (var q = 0; q < pts.length; q++) { var wl = wrap(pts[q], cw2 - hp * 2 - 24, '400 ' + FP + 'px ' + FONT).slice(0, 5); pL.push(wl); h += wl.length * FP * 1.5 + 12; }
        h += hp - 6; heights.push(h); cards.push({ h: head, hL: hL, pL: pL, i: n });
      }
      var colY = [y, y];
      for (var c2 = 0; c2 < cards.length; c2++) {
        var ci = cols2 === 1 ? 0 : (colY[0] <= colY[1] ? 0 : 1);
        var card = cards[c2], cx2 = rtl ? (W - pad - cw2 * (ci + 1) - gap2 * ci) : (pad + cw2 * ci + gap2 * ci);
        var cy = colY[ci], ac = P.acc[card.i % P.acc.length];
        o.push(rect(cx2, cy, cw2, heights[c2], 16, P.card, P.line));
        o.push('<rect x="' + (rtl ? cx2 + cw2 - 6 : cx2) + '" y="' + (cy + 14) + '" width="6" height="' + Math.max(20, heights[c2] - 28) + '" rx="3" fill="' + ac + '"/>');
        var tx2 = rtl ? cx2 + cw2 - hp : cx2 + hp, ty = cy + hp + FH;
        for (var h1 = 0; h1 < card.hL.length; h1++) { o.push(t(tx2, ty, card.hL[h1], FH, 700, P.ink)); ty += FH * 1.35; }
        ty += 6;
        for (var p1 = 0; p1 < card.pL.length; p1++) {
          var px = rtl ? tx2 + 9 : tx2 - 9;
          o.push('<circle cx="' + px + '" cy="' + (ty - FP * 0.35) + '" r="' + (one ? 3 : 3.5) + '" fill="' + ac + '"/>');
          for (var l1 = 0; l1 < card.pL[p1].length; l1++) { o.push(t(tx2, ty, card.pL[p1][l1], FP, 400, P.ink)); ty += FP * 1.5; }
          ty += 12;
        }
        colY[ci] = cy + heights[c2] + gap2;
      }
      y = Math.max(colY[0], colY[1]) + 2;
    }

    var foot = String(d.footer || '').trim() || T('credit');
    y += 16; o.push(line(y)); y += FF + 12;
    o.push(t(x0, y, foot, FF, 400, P.mut));
    y += pad;

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + Math.round(y) + '" width="' + W + '" height="' + Math.round(y) + '" style="width:100%;max-width:100%;height:auto;display:block;border-radius:14px">' +
      rect(0, 0, W, Math.round(y), 0, P.bg) + o.join('') + '</svg>';
  }

  function renderInfo() {
    var out = document.getElementById('infoOut');
    if (!out) return;
    if (!infoData) { out.innerHTML = '<p class="empty">' + esc(T('need')) + '</p>'; return; }
    var cols = (document.getElementById('infoPane').clientWidth || window.innerWidth) < 720 ? 1 : 2;
    out.innerHTML = infoSvg(infoData, cols);
  }
  function infoSvgString() { var cols = (document.getElementById('infoPane').clientWidth || window.innerWidth) < 720 ? 1 : 2; return infoData ? infoSvg(infoData, cols) : ''; }
  function download(name, mime, data) {
    var bl = new Blob([data], { type: mime }), a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); URL.revokeObjectURL(a.href); }, 800);
  }
  function infoPng(cb) {
    var svg = infoSvgString(); if (!svg) return cb && cb();
    var im = new Image();
    im.onload = function () {
      var w = im.width || 1200, h = im.height || 800, s = Math.min(2, 4000 / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
      var x = c.getContext('2d'); x.fillStyle = PALS[pal % PALS.length].bg; x.fillRect(0, 0, c.width, c.height); x.scale(s, s); x.drawImage(im, 0, 0);
      c.toBlob(function (bl) { download('infographic.png', 'image/png', bl); if (cb) setTimeout(cb, 600); }, 'image/png');
    };
    im.onerror = function () { if (cb) cb(); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* ---------- local infographic fallback (always produces an output) ---------- */
  function localInfoFromTree(t, name) {
    var kids = (t && t.children) || [];
    var secs = [];
    for (var i = 0; i < kids.length && secs.length < 6; i++) {
      var c = kids[i], pts = [];
      (c.children || []).forEach(function (g) { if (g && g.t && pts.length < 4) pts.push(String(g.t).slice(0, 110)); });
      if (!pts.length && c.t) pts = [String(c.t).slice(0, 110)];
      if (c.t) secs.push({ h: String(c.t).slice(0, 30), pts: pts });
    }
    return {
      title: String((t && t.title) || name || 'إنفوجرافيك').slice(0, 60),
      subtitle: kids.length ? ('ملخص في ' + kids.length + ' محاور') : '',
      stats: [], sections: secs, footer: ''
    };
  }
  function localInfoFromText(text, name) {
    var parts = String(text || '').split(/[\n،؛.!؟]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 4; });
    if (!parts.length) parts = ['لا يوجد نص كافٍ'];
    var n = Math.min(4, Math.max(1, Math.ceil(parts.length / 3)));
    var per = Math.ceil(parts.length / n), secs = [];
    for (var i = 0; i < n; i++) {
      var chunk = parts.slice(i * per, (i + 1) * per);
      if (!chunk.length) continue;
      secs.push({ h: 'المحور ' + (i + 1), pts: chunk.slice(0, 4).map(function (x) { return x.slice(0, 110); }) });
    }
    return { title: String(name || 'إنفوجرافيك').slice(0, 60), subtitle: '', stats: [], sections: secs, footer: '' };
  }
  function localInfo(tree, text, name) {
    var built = localInfoFromTree(tree, name);
    if (!built.sections.length) built = localInfoFromText(text, name);
    return built;
  }

  /* ---------- map app ---------- */
  var opts_css = (window.MM_CSS || '') + '\n' +
    '.top,.tools,.side,.foot,.hint{display:none !important}' +
    '.body{display:block !important;grid-template-columns:none !important;grid-template-rows:none !important;min-height:0 !important}' +
    '.mm{height:var(--h) !important;min-height:0 !important;background:transparent !important}' +
    '.cvw{margin:0 !important;border-radius:0 !important;box-shadow:none !important;background:transparent !important}' +
    '.cv{background:transparent !important;border-radius:0 !important}';

  function mapOpts() {
    return {
      css: opts_css,
      standalone: true,
      height: mapHeight(),
      aiConvert: function (text, name, cb) { aiCall('map', text, name, cb); },
      mapFromTree: treeToMap,
      load: function () {
        var st = { v: 1, lang: lang, theme: theme, claySet: 1, cur: '', maps: [] };
        if (pendingMap) { st.maps.push(pendingMap); st.cur = pendingMap.id; pendingMap = null; }
        st.lang = lang; st.theme = theme;
        return JSON.stringify(st);
      },
      save: function () { return true; },
      onLang: function () { }
    };
  }
  function mapHeight() { return Math.max(240, Math.min(400, Math.round((window.innerHeight || 700) * 0.4))); }

  function appRoot() { var h = document.getElementById('app'); var k = h && h.firstElementChild; return k && k.shadowRoot ? k.shadowRoot : null; }

  function buildMap() {
    var host = document.getElementById('app'); if (!host) return;
    host.innerHTML = '';
    var d = document.createElement('div'); host.appendChild(d);
    mapApp = window.MindMapApp(d, mapOpts());
    setTimeout(function () { try { mapApp.fit(); } catch (e) { /* keep */ } tightMap(); }, 420);
  }
  /* shrink the canvas to the map itself so no empty space is left under it */
  function tightMap() {
    var sr = appRoot(); if (!sr) return;
    var g = sr.querySelector('.vp'), el = sr.querySelector('.mm'); if (!g || !el) return;
    var tr = g.getAttribute('transform') || '', m = tr.match(/scale\(([-\d.]+)\)/), k = m ? parseFloat(m[1]) : 1;
    var bb; try { bb = g.getBBox(); } catch (e) { return; }
    var hpx = Math.round(bb.height * k) + 34;
    var maxH = Math.round((window.innerHeight || 700) * 0.62);
    hpx = Math.max(220, Math.min(maxH, hpx));
    el.style.setProperty('--h', hpx + 'px'); el.style.setProperty('--ch', hpx + 'px');
    setTimeout(function () { try { mapApp.fit(); } catch (e) { /* keep */ } }, 90);
  }
  function destroyMap() { var host = document.getElementById('app'); if (host) host.innerHTML = ''; mapApp = null; }

  /* ---------- shell ---------- */
  function msg(t) { var e = document.getElementById('msg'); if (e) e.textContent = t || ''; }
  function el(id) { return document.getElementById(id); }
  function syncLang() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (el('ttl')) el('ttl').textContent = T('ttl');
    if (el('btnFile')) el('btnFile').textContent = T('file');
    if (el('btnGo')) el('btnGo').textContent = T('go');
    if (el('btnDl')) el('btnDl').textContent = T('dl');
    if (el('btnClear')) el('btnClear').textContent = T('clear');
    var pb = el('pasteBox'); if (pb) pb.placeholder = T('pastePh');
    var mb = document.querySelectorAll('#modes button');
    for (var j = 0; j < mb.length; j++) mb[j].textContent = T(mb[j].getAttribute('data-mode'));
  }
  function applyMode() {
    var mb = document.querySelectorAll('#modes button');
    for (var i = 0; i < mb.length; i++) mb[i].className = mb[i].getAttribute('data-mode') === mode ? 'on' : '';
    document.body.setAttribute('data-mode', mode);
    showResult();
  }
  function showResult() {
    var hasMap = !!mapApp, hasInfo = !!infoData;
    var mp = el('mapPane'), ip = el('infoPane'), rb = el('resBar');
    if (mp) mp.hidden = !(hasMap && mode !== 'info');
    if (ip) ip.hidden = !(hasInfo && mode !== 'map');
    if (rb) rb.hidden = !(hasMap || hasInfo);
  }
  function clearAll() {
    destroyMap(); infoData = null; pendingMap = null;
    var out = el('infoOut'); if (out) out.innerHTML = '';
    var pb = el('pasteBox'); if (pb) { pb.value = ''; pb.rows = 4; }
    msg(''); showResult();
  }

  function convert(text, name) {
    if (!text || !text.trim()) return msg(T('need'));
    msg(T('busy'));
    var op = mode === 'map' ? 'map' : 'both';
    aiCall(op, text, name, function (err, j) {
      var okMap = false, okInfo = false, nodes = 0, usedLocal = false;
      if (!err && j) {
        if ((op === 'map' || op === 'both') && j.map) { var m = treeToMap(j.map, name); if (m) { pendingMap = m; nodes = Object.keys(m.nodes).length; okMap = true; } }
        if ((op === 'info' || op === 'both')) {
          if (j.infographic) { infoData = j.infographic; okInfo = true; }
          else { infoData = localInfo(j.map, text, name); okInfo = true; usedLocal = true; }
        }
      } else if (op === 'both' || op === 'info') {
        infoData = localInfo(null, text, name); okInfo = true; usedLocal = true;
      }
      if (okMap && mode !== 'info') buildMap();
      if (okInfo || okMap) renderInfo();
      showResult();
      if (okMap || okInfo) {
        var parts = [];
        if (okMap && mode !== 'info') parts.push(T('mapDone') + ': ' + nodes + ' ' + (lang === 'ar' ? 'عقدة' : lang === 'fr' ? 'nœuds' : 'nodes'));
        if (okInfo) parts.push(T('infoDone') + (usedLocal ? ' (' + T('localNote') + ')' : ''));
        var fails = [];

        if (mode !== 'info' && !okMap) fails.push(T('mapFail'));
        msg(T('ok') + (parts.length ? ': ' + parts.join(' · ') : '') + (fails.length ? ' · ' + fails.join(' · ') : ''));
        var pb = el('pasteBox'); if (pb && window.innerWidth < 700) { pb.rows = 2; }
        setTimeout(function () { var t = el('mapPane'); if (t && !t.hidden) { try { t.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { /* noop */ } } }, 500);
      } else {
        msg(T('bad') + (err && err.message ? ' [' + err.message + ']' : ''));
      }
    });
  }
  function countNodes(t) { var n = 1; (t.children || []).forEach(function (c) { n += countNodes(c); }); return n; }

  function readFile(f) {
    if (!f) return;
    if (f.size > 20 * 1048576) return msg(T('big'));
    msg(T('readBusy'));
    var name = f.name.replace(/\.[^.]+$/, '');
    var fr = new FileReader();
    fr.onload = function () {
      var bytes = new Uint8Array(fr.result);
      window.MM_DOC.read(bytes, f.name).then(function (r) {
        var items = r.items.filter(function (x) { return x.t && x.t.trim(); });
        if (!items.length) return msg(T('empty'));
        var txt = items.map(function (x) { return x.t; }).join('\n');
        var pb = el('pasteBox'); if (pb) pb.value = txt.slice(0, 4000);
        convert(txt, name);
      }, function (e) { msg(T('bad') + ' [' + String((e && e.message) || e).slice(0, 40) + ']'); });
    };
    fr.onerror = function () { msg(T('bad')); };
    fr.readAsArrayBuffer(f);
  }

  function init() {
    window.onbeforeunload = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }

    el('btnFile').addEventListener('click', function () {
      var i = document.createElement('input'); i.type = 'file';
      i.accept = '.txt,.md,.markdown,.docx,.pdf,text/plain,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      i.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(i);
      i.addEventListener('change', function () { var f = i.files && i.files[0]; if (f) readFile(f); i.remove(); });
      i.click();
    });
    el('btnGo').addEventListener('click', function () {
      var t = el('pasteBox').value;
      if (!t.trim()) return msg(T('need'));
      convert(t, '');
    });
    var mb = document.querySelectorAll('#modes button');
    for (var i = 0; i < mb.length; i++) mb[i].addEventListener('click', function (e) { mode = e.currentTarget.getAttribute('data-mode'); applyMode(); });
    el('btnClear').addEventListener('click', clearAll);
    el('btnDl').addEventListener('click', function () {
      if (mapApp && infoData) { infoPng(function () { if (mapApp && mapApp.exportPng) mapApp.exportPng(); }); }
      else if (infoData) { infoPng(); }
      else if (mapApp && mapApp.exportPng) { mapApp.exportPng(); }
    });
    var rt = 0;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { renderInfo(); if (mapApp) { buildMap(); } }, 400);
    });
    syncLang(); applyMode(); renderInfo();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) { navigator.serviceWorker.register('sw.js')['catch'](function () { /* offline only */ }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
