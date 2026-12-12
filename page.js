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
      return '<text x="' + x + '" y="' + y + '" font-family="' + esc(FONT) + '" font-size="' + size + '" font-weight="' + (weight || 400) + '" fill="' + fill + '" text-anchor="' + anchor + '"' + (rtl ? ' direction="rtl"' : '') + '>' + esc(s) + '</text>';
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
    if (!infoData) { out.innerHTML = '<p class="empty">' + esc(T('noInfo')) + '</p>'; return; }
    var cols = ((document.getElementById('infoOut')||{clientWidth:0}).clientWidth || window.innerWidth) < 720 ? 1 : 2;
    out.innerHTML = infoSvg(infoData, cols);
  }
  function infoSvgString() { var cols = ((document.getElementById('infoOut')||{clientWidth:0}).clientWidth || window.innerWidth) < 720 ? 1 : 2; return infoData ? infoSvg(infoData, cols) : ''; }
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
      title: String((t && t.title) || name || T('secInfo')).slice(0, 60),
      subtitle: kids.length ? String(T('sumAxes')).replace('{n}', kids.length) : '',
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
      secs.push({ h: T('axisLbl') + ' ' + (i + 1), pts: chunk.slice(0, 4).map(function (x) { return x.slice(0, 110); }) });
    }
    return { title: String(name || T('secInfo')).slice(0, 60), subtitle: '', stats: [], sections: secs, footer: '' };
  }
  function localInfo(tree, text, name) {
    var built = localInfoFromTree(tree, name);
    if (!built.sections.length) built = localInfoFromText(text, name);
    return built;
  }

  /* ================= shell: tabs + menu (page standard) + preferences ================= */
  var L2 = {
    ar: { ttl: 'خريطة ذهنية وإنفوجرافيك', menu: 'القائمة', searchPh: 'بحث في الصفحة…', qClear: 'مسح البحث',
      tab_map: 'الخريطة الذهنية', tab_info: 'الإنفوجرافيك',
      secConvert: 'التحويل', secMap: 'الخريطة', secInfo: 'الإنفوجرافيك', secExport: 'تصدير',
      all: 'عرض كل شيء', langP: 'تفضيلات اللغة', lookP: 'تفضيلات المظهر', printP: 'طباعة', share: 'مشاركة',
      modeL: 'الوضع', day: 'نهاري', night: 'ليلي', auto: 'تلقائي',
      styleL: 'النمط', clay: 'صلصالي', classic: 'كلاسيكي', paper: 'ورقي',
      copyLink: 'نسخ الرابط', shareNow: 'مشاركة…', copied: 'تم نسخ الرابط',
      hint: 'الصق النص أو ارفع مستندًا ثم اضغط حوّل. يقبل docx و PDF النصي و txt.', axisLbl: 'المحور', sumAxes: 'ملخص في {n} محاور',
      noMap: 'لا توجد خريطة بعد. حوّل نصًا أو مستندًا أولًا.', noRes: 'لا نتائج مطابقة.', results: 'الأقسام المطابقة',
      clearAll: 'مسح الكل', nodesW: 'عقدة', credit: 'مصنوع من أجل كريم مكي', busyShort: 'جارٍ التحويل…', pct: '٪' },
    en: { ttl: 'Mind map & infographic', menu: 'Menu', searchPh: 'Search the page…', qClear: 'Clear search',
      tab_map: 'Mind map', tab_info: 'Infographic',
      secConvert: 'Convert', secMap: 'Map', secInfo: 'Infographic', secExport: 'Export',
      all: 'Show everything', langP: 'Language preferences', lookP: 'Appearance preferences', printP: 'Print', share: 'Share',
      modeL: 'Mode', day: 'Day', night: 'Night', auto: 'Auto',
      styleL: 'Style', clay: 'Clay', classic: 'Classic', paper: 'Paper',
      copyLink: 'Copy link', shareNow: 'Share…', copied: 'Link copied',
      hint: 'Paste the text or upload a document, then press Convert. Accepts docx, text PDF and txt.', axisLbl: 'Axis', sumAxes: 'A summary in {n} axes',
      noMap: 'No map yet. Convert a text or a document first.', noRes: 'No matching results.', results: 'Matching sections',
      clearAll: 'Clear all', nodesW: 'nodes', credit: 'Made for Karim Mekky', busyShort: 'Converting…', pct: '%' },
    fr: { ttl: 'Carte mentale et infographie', menu: 'Menu', searchPh: 'Rechercher dans la page…', qClear: 'Effacer la recherche',
      tab_map: 'Carte mentale', tab_info: 'Infographie',
      secConvert: 'Convertir', secMap: 'Carte', secInfo: 'Infographie', secExport: 'Exporter',
      all: 'Tout afficher', langP: 'Préférences de langue', lookP: "Préférences d'apparence", printP: 'Imprimer', share: 'Partager',
      modeL: 'Mode', day: 'Jour', night: 'Nuit', auto: 'Auto',
      styleL: 'Style', clay: 'Argile', classic: 'Classique', paper: 'Papier',
      copyLink: 'Copier le lien', shareNow: 'Partager…', copied: 'Lien copié',
      hint: 'Collez le texte ou téléversez un document, puis lancez la conversion. Formats : docx, PDF texte et txt.', axisLbl: 'Axe', sumAxes: 'Un résumé en {n} axes',
      noMap: "Pas encore de carte. Convertissez d'abord un texte ou un document.", noRes: 'Aucun résultat.', results: 'Sections correspondantes',
      clearAll: 'Tout effacer', nodesW: 'nœuds', credit: 'Fait pour Karim Mekky', busyShort: 'Conversion…', pct: '%' }
  };
  Object.keys(L2).forEach(function (k) { if (!L[k]) L[k] = {}; for (var j in L2[k]) L[k][j] = L2[k][j]; });

  var SECTIONS = { map: ['convert', 'map', 'export'], info: ['convert', 'info', 'export'] };
  var SECLAB = { convert: 'secConvert', map: 'secMap', info: 'secInfo', export: 'secExport' };
  var SK = 'mindmap-shell.v1';
  var shell = { tab: 'map', filter: null, lang: 'ar', modePref: 'day', style: 'clay', open: null, q: '' };
  var lastState = null, toastTimer = 0, rt = 0;

  function loadShell() {
    var raw = null; try { raw = localStorage.getItem(SK); } catch (e) { raw = null; }
    if (!raw) return;
    try {
      var o = JSON.parse(raw) || {};
      if (o.tab === 'map' || o.tab === 'info') shell.tab = o.tab;
      if (o.lang === 'ar' || o.lang === 'en' || o.lang === 'fr') shell.lang = o.lang;
      if (o.style === 'clay' || o.style === 'classic' || o.style === 'paper') shell.style = o.style;
      if (o.modePref === 'day' || o.modePref === 'night' || o.modePref === 'auto') shell.modePref = o.modePref;
    } catch (e) { /* ignore */ }
  }
  function saveShell() { try { localStorage.setItem(SK, JSON.stringify({ tab: shell.tab, lang: shell.lang, modePref: shell.modePref, style: shell.style })); } catch (e) { /* ignore */ } }
  function resolvedMode() {
    if (shell.modePref === 'auto') { try { return matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'; } catch (e) { return 'day'; } }
    return shell.modePref;
  }
  function appTheme() {
    if (shell.style === 'paper') return 'paper';
    if (shell.style === 'clay') return 'clay';
    return resolvedMode() === 'night' ? 'dark' : 'light';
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
        var st = null;
        if (lastState) { try { st = JSON.parse(JSON.stringify(lastState)); } catch (e) { st = null; } }
        if (!st) st = { v: 1, lang: lang, theme: appTheme(), claySet: 1, cur: '', maps: [] };
        st.lang = lang; st.theme = appTheme();
        if (pendingMap) { st.maps = [pendingMap]; st.cur = pendingMap.id; pendingMap = null; }
        return JSON.stringify(st);
      },
      save: function (js) { try { lastState = JSON.parse(js); } catch (e) { /* ignore */ } return true; },
      onLang: function () { }
    };
  }
  function mapHeight() { return Math.max(240, Math.min(400, Math.round((window.innerHeight || 700) * 0.42))); }
  function appRoot() { var h = document.getElementById('app'); var k = h && h.firstElementChild; return k && k.shadowRoot ? k.shadowRoot : null; }

  function buildMap() {
    var host = document.getElementById('app'); if (!host) return;
    host.innerHTML = '';
    var d = document.createElement('div'); host.appendChild(d);
    mapApp = window.MindMapApp(d, mapOpts());
    try { lastState = JSON.parse(JSON.stringify(mapApp.state())); } catch (e) { /* ignore */ }
    setTimeout(function () { try { mapApp.fit(); } catch (e) { /* keep */ } tightMap(); }, 420);
  }
  /* shrink the canvas to the map itself so no empty space is left under it */
  function tightMap() {
    var sr = appRoot(); if (!sr) return;
    var g = sr.querySelector('.vp'), box = sr.querySelector('.mm'); if (!g || !box) return;
    var tr = g.getAttribute('transform') || '', m = tr.match(/scale\(([-\d.]+)\)/), k = m ? parseFloat(m[1]) : 1;
    var bb; try { bb = g.getBBox(); } catch (e) { return; }
    var hpx = Math.round(bb.height * k) + 34;
    var maxH = Math.round((window.innerHeight || 700) * 0.62);
    hpx = Math.max(220, Math.min(maxH, hpx));
    box.style.setProperty('--h', hpx + 'px'); box.style.setProperty('--ch', hpx + 'px');
    setTimeout(function () { try { mapApp.fit(); } catch (e) { /* keep */ } }, 90);
  }
  function destroyMap() { var host = document.getElementById('app'); if (host) host.innerHTML = ''; mapApp = null; }
  function rebuildMap() {
    if (!mapApp) { buildMap(); return; }
    try { lastState = JSON.parse(JSON.stringify(mapApp.state())); } catch (e) { /* keep */ }
    destroyMap(); buildMap();
  }

  /* ---------- shell helpers ---------- */
  function el(id) { return document.getElementById(id); }
  function toast(t) {
    var e = el('toast'); if (!e) return;
    e.textContent = t || ''; e.hidden = !t;
    clearTimeout(toastTimer);
    if (t) toastTimer = setTimeout(function () { e.hidden = true; }, 7000);
  }
  function msg(t) { toast(t); }
  function openMenu(v) {
    shell.open = v; el('menu').hidden = !v;
    el('btnMenu').setAttribute('aria-expanded', v ? 'true' : 'false');
    el('menuLbl').textContent = T('menu');
  }
  function renderTabs() {
    ['map', 'info'].forEach(function (t) {
      var b = el(t === 'map' ? 'tabMap' : 'tabInfo');
      if (!b) return;
      var on = shell.tab === t;
      b.className = on ? 'on' : '';
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function renderMenu() {
    var m = el('menu'); if (!m) return;
    var h = '';
    SECTIONS[shell.tab].forEach(function (id) {
      h += '<button type="button" class="mi' + (shell.filter === id ? ' on' : '') + '" data-m="sec" data-v="' + id + '">' + esc(T(SECLAB[id])) + '</button>';
    });
    h += '<button type="button" class="mi' + (shell.filter === null ? ' on' : '') + '" data-m="all">' + esc(T('all')) + '</button>';
    h += '<button type="button" class="mi' + (shell.open === 'lang' ? ' on' : '') + '" data-m="tog" data-v="lang" aria-expanded="' + (shell.open === 'lang' ? 'true' : 'false') + '">' + esc(T('langP')) + ' <i aria-hidden="true">' + (shell.open === 'lang' ? '▴' : '▾') + '</i></button>';
    if (shell.open === 'lang') {
      h += '<div class="sub">' + [['ar', 'العربية'], ['en', 'English'], ['fr', 'Français']].map(function (p) {
        return '<button type="button"' + (shell.lang === p[0] ? ' class="on"' : '') + ' data-m="lang" data-v="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div>';
    }
    h += '<button type="button" class="mi' + (shell.open === 'look' ? ' on' : '') + '" data-m="tog" data-v="look" aria-expanded="' + (shell.open === 'look' ? 'true' : 'false') + '">' + esc(T('lookP')) + ' <i aria-hidden="true">' + (shell.open === 'look' ? '▴' : '▾') + '</i></button>';
    if (shell.open === 'look') {
      h += '<div class="sub"><span class="lbl">' + esc(T('modeL')) + '</span>' + [['day', 'day'], ['night', 'night'], ['auto', 'auto']].map(function (p) {
        return '<button type="button"' + (shell.modePref === p[0] ? ' class="on"' : '') + ' data-m="mode" data-v="' + p[0] + '">' + esc(T(p[1])) + '</button>';
      }).join('') + '</div>';
      h += '<div class="sub"><span class="lbl">' + esc(T('styleL')) + '</span>' + [['clay', 'clay'], ['classic', 'classic'], ['paper', 'paper']].map(function (p) {
        return '<button type="button"' + (shell.style === p[0] ? ' class="on"' : '') + ' data-m="style" data-v="' + p[0] + '">' + esc(T(p[1])) + '</button>';
      }).join('') + '</div>';
    }
    h += '<button type="button" class="mi" data-m="print">' + esc(T('printP')) + '</button>';
    h += '<button type="button" class="mi' + (shell.open === 'share' ? ' on' : '') + '" data-m="tog" data-v="share" aria-expanded="' + (shell.open === 'share' ? 'true' : 'false') + '">' + esc(T('share')) + ' <i aria-hidden="true">' + (shell.open === 'share' ? '▴' : '▾') + '</i></button>';
    if (shell.open === 'share') {
      h += '<div class="sub"><button type="button" data-m="copy">' + esc(T('copyLink')) + '</button><button type="button" data-m="native">' + esc(T('shareNow')) + '</button></div>';
    }
    m.innerHTML = h;
  }
  function syncTexts() {
    document.documentElement.lang = shell.lang;
    document.documentElement.dir = shell.lang === 'ar' ? 'rtl' : 'ltr';
    var set = function (id, v) { var e = el(id); if (e) e.textContent = v; };
    set('ttl', T('ttl')); set('menuLbl', T('menu'));
    set('tabMap', T('tab_map')); set('tabInfo', T('tab_info'));
    set('hConvert', T('secConvert')); set('hMap', T('secMap')); set('hInfo', T('secInfo')); set('hExport', T('secExport'));
    set('btnFile', T('file')); set('btnGo', T('go')); set('hint', T('hint'));
    set('btnClear', T('clearAll')); set('sig', T('credit')); set('noRes', T('noRes'));
    var me = el('mapEmpty'); if (me) me.textContent = T('noMap');
    var q = el('q'); if (q) { q.placeholder = T('searchPh'); q.setAttribute('aria-label', T('searchPh')); }
    var qc = el('qClear'); if (qc) qc.setAttribute('aria-label', T('qClear'));
    var pb = el('pasteBox'); if (pb) pb.placeholder = T('pastePh');
  }

  /* ---------- sections, tabs, search ---------- */
  function sectionText(s) {
    var t = s.textContent || '', id = s.getAttribute('data-sec');
    if (id === 'convert') { var pb = el('pasteBox'); if (pb) t += ' ' + (pb.value || ''); }
    if (id === 'map' && mapApp) { var sr = appRoot(); if (sr) t += ' ' + (sr.textContent || ''); }
    return t;
  }
  function applyView() {
    var secs = SECTIONS[shell.tab], q = (shell.q || '').toLowerCase(), any = false;
    var list = document.querySelectorAll('section.sec');
    for (var i = 0; i < list.length; i++) {
      var s = list[i], id = s.getAttribute('data-sec');
      var show = secs.indexOf(id) >= 0 && (!shell.filter || shell.filter === id);
      if (show && q) show = sectionText(s).toLowerCase().indexOf(q) >= 0;
      s.hidden = !show;
      if (show) any = true;
    }
    var em = el('expMap'), ei = el('expInfo');
    if (em) em.hidden = shell.tab !== 'map';
    if (ei) ei.hidden = shell.tab !== 'info';
    var me = el('mapEmpty'); if (me) me.hidden = !!mapApp;
    var nr = el('noRes'); if (nr) nr.hidden = !(q && !any);
    var qc = el('qCount');
    if (qc) {
      var n = 0;
      for (var k = 0; k < list.length; k++) if (!list[k].hidden) n++;
      qc.hidden = !(q && n > 0);
      qc.textContent = (q && n > 0) ? (T('results') + ': ' + n) : '';
    }
    clearMarks(el('panes'));
    if (q) {
      var vis = document.querySelectorAll('section.sec:not([hidden])');
      for (var j = 0; j < vis.length; j++) markIn(vis[j], shell.q);
    }
  }
  function clearMarks(root) {
    if (!root) return;
    var ms = root.querySelectorAll('mark');
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], p = m.parentNode;
      while (m.firstChild) p.insertBefore(m.firstChild, m);
      p.removeChild(m); p.normalize();
    }
  }
  function markIn(root, q) {
    if (!q) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentNode; if (!p) return NodeFilter.FILTER_REJECT;
        var tag = p.nodeName.toLowerCase();
        if (tag === 'script' || tag === 'style' || tag === 'mark' || tag === 'textarea' || tag === 'input' || tag === 'button') return NodeFilter.FILTER_REJECT;
        if (p.namespaceURI && p.namespaceURI.indexOf('svg') >= 0) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    var lq = q.toLowerCase();
    nodes.forEach(function (node) {
      var t = node.nodeValue, lt = t.toLowerCase(), idx = lt.indexOf(lq);
      if (idx < 0) return;
      var frag = document.createDocumentFragment(), i = 0;
      while (idx >= 0) {
        if (idx > i) frag.appendChild(document.createTextNode(t.slice(i, idx)));
        var mk = document.createElement('mark'); mk.textContent = t.slice(idx, idx + lq.length); frag.appendChild(mk);
        i = idx + lq.length; idx = lt.indexOf(lq, i);
      }
      if (i < t.length) frag.appendChild(document.createTextNode(t.slice(i)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  function setTab(t) {
    if (shell.tab === t) { if (shell.filter) { shell.filter = null; renderMenu(); applyView(); } return; }
    shell.tab = t; shell.filter = null;
    renderTabs(); renderMenu(); applyView(); saveShell();
  }
  function setLang(l) {
    lang = l; shell.lang = l;
    syncTexts(); renderMenu(); renderTabs(); renderInfo(); applyView(); saveShell();
  }
  function setMode(v) { shell.modePref = v; applyLook(); saveShell(); }
  function setStyle(v) { shell.style = v; applyLook(); saveShell(); }
  function applyLook() {
    document.body.setAttribute('data-style', shell.style);
    document.body.setAttribute('data-mode', resolvedMode());
    rebuildMap(); renderMenu();
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { toast(T('copied')); }, function () { legacyCopy(t); });
    } else legacyCopy(t);
  }
  function legacyCopy(t) {
    var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand && document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove(); toast(ok ? T('copied') : t);
  }

  /* ---------- actions ---------- */
  function curMap() {
    try {
      var st = mapApp.state(), i;
      for (i = 0; i < st.maps.length; i++) if (st.maps[i].id === st.cur) return st.maps[i];
      return st.maps[0];
    } catch (e) { return null; }
  }
  function mdOut(m) {
    if (!m) return '';
    var lines = [];
    (function walk(id, d) {
      var n = m.nodes[id]; if (!n) return;
      lines.push(new Array(d + 1).join('  ') + '- ' + (n.t || ''));
      (n.c || []).forEach(function (k) { walk(k, d + 1); });
    })(m.root, 0);
    return lines.join('\n');
  }
  function svgToPng(svg, name, cb) {
    if (!svg) return cb && cb();
    var im = new Image();
    im.onload = function () {
      var w = im.width || 1200, h = im.height || 800, s = Math.min(2, 4000 / Math.max(w, h));
      var c = document.createElement('canvas');
      c.width = Math.round(w * s); c.height = Math.round(h * s);
      var x = c.getContext('2d');
      x.scale(s, s); x.drawImage(im, 0, 0);
      c.toBlob(function (bl) { if (bl) downloadFile(name, 'image/png', bl); cb && cb(); }, 'image/png');
    };
    im.onerror = function () { toast(T('bad')); cb && cb(); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function downloadFile(name, mime, data) {
    var bl = new Blob([data], { type: mime }), a = document.createElement('a');
    a.href = URL.createObjectURL(bl); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(a.href); }, 800);
  }
  /* ---------- busy indicator: hourglass + percentage ---------- */
  var busyRaf = 0, busyStart = 0, busyHide = 0;
  function showBusy(label) {
    var b = el('busy'); if (!b) return;
    clearTimeout(busyHide);
    toast('');
    b.hidden = false;
    var l = el('busyLbl'); if (l) l.textContent = label || T('busyShort');
    var pc = el('busyPct'); if (pc) pc.textContent = '0' + T('pct');
    var bar = el('busyBar'); if (bar) bar.style.width = '0%';
    busyStart = Date.now();
    cancelAnimationFrame(busyRaf);
    (function tick() {
      var t = (Date.now() - busyStart) / 1000;
      var v = Math.min(96, 100 * (1 - Math.exp(-t / 26)));
      var pct = el('busyPct'), bb = el('busyBar');
      if (pct) pct.textContent = Math.round(v) + T('pct');
      if (bb) bb.style.width = v.toFixed(1) + '%';
      busyRaf = requestAnimationFrame(tick);
    })();
  }
  function finishBusy() {
    cancelAnimationFrame(busyRaf);
    var b = el('busy'); if (!b) return;
    var pct = el('busyPct'), bb = el('busyBar');
    if (pct) pct.textContent = '100' + T('pct');
    if (bb) bb.style.width = '100%';
    clearTimeout(busyHide);
    busyHide = setTimeout(function () { if (el('busy')) el('busy').hidden = true; }, 750);
  }
  function clearAll() {
    destroyMap(); infoData = null; pendingMap = null; lastState = null;
    var out = el('infoOut'); if (out) out.innerHTML = '';
    var pb = el('pasteBox'); if (pb) { pb.value = ''; pb.rows = 4; }
    toast(''); renderInfo(); applyView();
  }
  function convert(text, name) {
    if (!text || !text.trim()) return toast(T('need'));
    showBusy(T('busyShort'));
    aiCall('both', text, name, function (err, j) {
      var okMap = false, okInfo = false, nodes = 0, usedLocal = false;
      if (!err && j) {
        if (j.map) { var m = treeToMap(j.map, name); if (m) { pendingMap = m; nodes = Object.keys(m.nodes).length; okMap = true; } }
        if (j.infographic) { infoData = j.infographic; okInfo = true; }
        else { infoData = localInfo(j.map || null, text, name); okInfo = true; usedLocal = true; }
      } else {
        infoData = localInfo(null, text, name); okInfo = true; usedLocal = true;
      }
      if (okMap) { destroyMap(); buildMap(); }
      renderInfo();
      finishBusy();
      if (shell.filter === 'convert') shell.filter = shell.tab === 'map' ? 'map' : 'info';
      renderMenu(); applyView();
      if (okMap || okInfo) {
        var parts = [];
        if (okMap) parts.push(T('mapDone') + ': ' + nodes + ' ' + T('nodesW'));
        if (okInfo) parts.push(T('infoDone') + (usedLocal ? ' (' + T('localNote') + ')' : ''));
        toast(T('ok') + (parts.length ? ': ' + parts.join(' · ') : ''));
        var pb = el('pasteBox'); if (pb && window.innerWidth < 700) pb.rows = 2;
      } else {
        finishBusy();
        toast(T('bad') + (err && err.message ? ' [' + err.message + ']' : ''));
      }
    });
  }
  function readFile(f) {
    if (!f) return;
    if (f.size > 20 * 1048576) return toast(T('big'));
    toast(T('readBusy'));
    var name = f.name.replace(/\.[^.]+$/, '');
    var fr = new FileReader();
    fr.onload = function () {
      var bytes = new Uint8Array(fr.result);
      window.MM_DOC.read(bytes, f.name).then(function (r) {
        var items = r.items.filter(function (x) { return x.t && x.t.trim(); });
        if (!items.length) return toast(T('empty'));
        var txt = items.map(function (x) { return x.t; }).join('\n');
        var pb = el('pasteBox'); if (pb) pb.value = txt.slice(0, 4000);
        convert(txt, name);
      }, function (e) { toast(T('bad') + ' [' + String((e && e.message) || e).slice(0, 40) + ']'); });
    };
    fr.onerror = function () { toast(T('bad')); };
    fr.readAsArrayBuffer(f);
  }

  function bindShell() {
    el('btnMenu').addEventListener('click', function () { openMenu(!shell.open); renderMenu(); });
    el('menu').addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest ? e.target.closest('button[data-m]') : null; if (!b) return;
      var a = b.getAttribute('data-m'), v = b.getAttribute('data-v');
      if (a === 'sec') { shell.filter = (shell.filter === v ? null : v); shell.open = null; openMenu(null); }
      else if (a === 'all') { shell.filter = null; shell.open = null; openMenu(null); }
      else if (a === 'tog') shell.open = (shell.open === v ? null : v);
      else if (a === 'lang') { setLang(v); shell.open = null; }
      else if (a === 'mode') setMode(v);
      else if (a === 'style') setStyle(v);
      else if (a === 'copy') { copyText(location.href); shell.open = null; }
      else if (a === 'native') {
        shell.open = null;
        if (navigator.share) navigator.share({ title: document.title, url: location.href })['catch'](function () { });
        else copyText(location.href);
      } else if (a === 'print') { shell.open = null; renderMenu(); setTimeout(function () { window.print(); }, 80); return; }
      renderMenu(); applyView();
    });
    document.addEventListener('click', function (e) {
      if (!shell.open) return;
      if (e.target && e.target.isConnected === false) return;
      if (e.target.closest && e.target.closest('#hdr')) return;
      openMenu(null); renderMenu();
    });
    ['tabMap', 'tabInfo'].forEach(function (id) {
      var b = el(id); if (!b) return;
      b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
    });
    var q = el('q');
    q.addEventListener('input', function () {
      shell.q = q.value.trim(); el('qClear').hidden = !shell.q; applyView();
    });
    el('qClear').addEventListener('click', function () { q.value = ''; shell.q = ''; el('qClear').hidden = true; applyView(); q.focus(); });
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
      if (!t.trim()) return toast(T('need'));
      convert(t, '');
    });
    el('btnClear').addEventListener('click', clearAll);
    var ex = document.querySelectorAll('#sec-export [data-ex]');
    for (var i = 0; i < ex.length; i++) ex[i].addEventListener('click', function (e) {
      var k = e.currentTarget.getAttribute('data-ex');
      if (k === 'ipng') { if (!infoData) return toast(T('noInfo')); infoPng(); return; }
      if (!mapApp) return toast(T('noMap'));
      var m = curMap();
      if (k === 'png') svgToPng(mapApp.exportSvg(), 'mindmap.png');
      else if (k === 'svg') downloadFile('mindmap.svg', 'image/svg+xml;charset=utf-8', mapApp.exportSvg());
      else if (k === 'json') downloadFile('mindmap.json', 'application/json;charset=utf-8', JSON.stringify(m, null, 1));
      else if (k === 'md') downloadFile('mindmap.md', 'text/markdown;charset=utf-8', mdOut(m));
    });
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { renderInfo(); if (mapApp) rebuildMap(); }, 400);
    });
  }

  function init() {
    window.onbeforeunload = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ }
    loadShell();
    lang = shell.lang;
    document.body.setAttribute('data-style', shell.style);
    document.body.setAttribute('data-mode', resolvedMode());
    syncTexts(); renderTabs(); renderMenu(); openMenu(null);
    bindShell();
    buildMap();
    renderInfo();
    applyView();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) { navigator.serviceWorker.register('sw.js')['catch'](function () { /* offline only */ }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
