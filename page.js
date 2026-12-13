/* Mind map + infographic: shared AI client, infographic renderer, page shell. */
(function () {
  'use strict';
  var AI_EP = 'https://ai.mekkycs.com/';
  var AI_TOKEN = 'mm_ff7def51bd79508c2413116bce7accb5';
  var KEY = 'mindmap-karim.v1';
  var FONT = '"Noto Naskh Arabic","Segoe UI",Tahoma,system-ui,Arial,sans-serif';

  var L = {
    ar: { ttl: 'خريطة ذهنية وإنفوجرافيك', map: 'خريطة', info: 'إنفوجرافيك', both: 'الاثنين', file: 'اختر ملفًا', text: 'نص', go: 'حوّل',
      pastePh: 'الصق النص هنا ثم اضغط تحويل', busy: 'جارٍ التحويل بالذكاء الاصطناعي… قد يستغرق نصف دقيقة', ok: 'تم التحويل', bad: 'لم يكتمل التحويل هذه المرة',
      empty: 'لم أجد نصًا في الملف', big: 'الملف كبير جدًا (الحد 20 ميجابايت)', pal: 'اللوحة', baseCol: 'اللون الأساسي', tone: 'الدرجة', lighter: 'فاتح', darker: 'غامق', dl: 'تنزيل', clear: 'مسح', need: 'ارفع مستندًا أو الصق نصًا أولًا',
      mapDone: 'خريطة', infoDone: 'إنفوجرافيك', noInfo: 'لا يوجد إنفوجرافيك بعد', infoFail: 'الإنفوجرافيك نسخة محلية', localNote: 'نسخة محلية', modeAi: 'نسخة الذكاء الاصطناعي', modeLocal: 'نسخة محلية', modeNone: 'غير متاح', mapFail: 'الخريطة لم تُنشأ — جرّب نصًا أطول أو أعد المحاولة', readBusy: 'جارٍ قراءة الملف…', theme: 'الوضع', lang: 'اللغة', credit: 'مصنوع من أجل كريم مكي' },
    en: { ttl: 'Mind map & infographic', map: 'Mind map', info: 'Infographic', both: 'Both', file: 'Choose a file', text: 'Text', go: 'Convert',
      pastePh: 'Paste the text here, then press convert', busy: 'Converting with AI… this can take half a minute', ok: 'Converted', bad: 'the conversion did not complete this time',
      empty: 'No text found in the file', big: 'File too large (20 MB limit)', pal: 'Palette', baseCol: 'Base colour', tone: 'Tone', lighter: 'Light', darker: 'Dark', dl: 'Download', clear: 'Clear', need: 'Upload a document or paste text first',
      mapDone: 'mind map', infoDone: 'infographic', noInfo: 'no infographic yet', infoFail: 'infographic local copy', localNote: 'local copy', modeAi: 'AI', modeLocal: 'local copy', modeNone: 'not available', mapFail: 'the map was not created — try a longer text or retry', readBusy: 'Reading the file…', theme: 'Appearance', lang: 'Language', credit: 'Made for Karim Mekky' },
    fr: { ttl: 'Carte mentale et infographie', map: 'Carte', info: 'Infographie', both: 'Les deux', file: 'Choisir un fichier', text: 'Texte', go: 'Convertir',
      pastePh: 'Collez le texte ici, puis lancez la conversion', busy: 'Conversion par IA en cours… une trentaine de secondes', ok: 'Converti', bad: 'la conversion n\'a pas abouti cette fois',
      empty: 'Aucun texte trouvé dans le fichier', big: 'Fichier trop volumineux (20 Mo)', pal: 'Palette', baseCol: 'Couleur de base', tone: 'Teinte', lighter: 'Clair', darker: 'Foncé', dl: 'Télécharger', clear: 'Effacer', need: 'Téléversez un document ou collez du texte',
      mapDone: 'carte', infoDone: 'infographie', noInfo: "pas encore d'infographie", infoFail: "infographie en version locale", localNote: 'version locale', modeAi: 'IA', modeLocal: 'version locale', modeNone: 'non disponible', mapFail: "la carte n'a pas été créée — essayez un texte plus long", readBusy: 'Lecture du fichier…', theme: 'Apparence', lang: 'Langue', credit: 'Fait pour Karim Mekky' }
  };

  var lang = 'ar', theme = 'clay', mode = 'both', pal = 0, palHue = 0, palL = 50, pendingMap = null, mapApp = null, infoData = null;

  function T(k) { return (L[lang] && L[lang][k]) || L.ar[k] || k; }
  function uid(p) { return (p || 'n') + Math.random().toString(36).slice(2, 9); }
  function arDig(v) { if (lang !== 'ar') return String(v == null ? '' : v); return String(v == null ? '' : v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }).replace(/%/g, '٪'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- AI call ---------- */
  var AI_WAIT = 25000;
  function aiCall(op, text, name, cb, lateCb) {
    var body = JSON.stringify({ op: op, text: String(text).slice(0, 120000), lang: lang, name: name || '' });
    var done = false, late = false;
    var to = setTimeout(function () { if (!done) { done = true; late = true; cb(new Error('timeout')); } }, AI_WAIT);
    function end(err, j) {
      if (!done) { done = true; clearTimeout(to); cb(err, j); return; }
      if (late && !err && j && j.ok !== false && lateCb) { late = false; lateCb(j); }
    }
    try {
      if (/[?&]fail=1/.test(location.search)) { return end(new Error('simulated')); }
      fetch(AI_EP, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', 'X-MM-Token': AI_TOKEN }, body: body, redirect: 'follow' })
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) { j = null; }
          if (!j) return end(new Error('bad_response'));
          if (j.error) return end(new Error(j.error));
          if (j.ok === false) return end(new Error((j.errors && j.errors[0]) ? String(j.errors[0]).slice(0, 80) : 'ai_failed'));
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
        var it = list[i] || {}, tx = String(it.t || it.text || it.title || '')
          .replace(/\s*\((?:ai|gpt|gemini)[^)]*\)\s*/gi, ' ')
          .replace(/\s+/g, ' ').trim();
        if (!tx) continue;
        var id = add(pid, tx.slice(0, 160)); count++;
        walk(it.children || it.nodes || [], id, depth + 1);
      }
    })(kids, 'r', 1);
    if (count < 3) return null;
    if (count > 120) Object.keys(m.nodes).forEach(function (k) { var d = 0, n = m.nodes[k]; while (n && n.p) { d++; n = m.nodes[n.p]; } if (d >= 2 && m.nodes[k].c.length) m.nodes[k].fold = true; });
    return m;
  }

  /* ---------- infographic: clay renderer, palettes, illustration library ---------- */
  var PALETTES = [
    { names: { ar: 'طيني', en: 'Earthy', fr: 'Terreux' }, band: '#243b57', bandInk: '#f9efd9', bg1: '#f7ecd6', bg2: '#efe0c4', card: '#fffaf0', edge: '#e7d6b8', ink: '#4a2f1e', mut: '#8a6b52', body: '#5c4432', shadow: '#8e5a35', acc: ['#c4623a', '#c9871f', '#6b8f45', '#5b7fb0'] },
    { names: { ar: 'عسلي', en: 'Honey', fr: 'Miel' }, band: '#3d2f16', bandInk: '#fdf6e6', bg1: '#f9f0d9', bg2: '#f1e2c2', card: '#fffdf3', edge: '#e8d3a6', ink: '#4a3720', mut: '#8b7350', body: '#5e4a2c', shadow: '#8b6a32', acc: ['#c9871f', '#b3701a', '#a8912a', '#8a6a2a'] },
    { names: { ar: 'زيتوني', en: 'Olive', fr: 'Olive' }, band: '#2c3a22', bandInk: '#f4f6e4', bg1: '#f3f0d8', bg2: '#e7e3c4', card: '#fdfcf1', edge: '#d9d6b4', ink: '#3d4028', mut: '#767a58', body: '#4f5335', shadow: '#6d7042', acc: ['#6b8f45', '#7f9a3a', '#a08a2c', '#4f7d63'] },
    { names: { ar: 'أزرق', en: 'Blue', fr: 'Bleu' }, band: '#1e3350', bandInk: '#eef3f9', bg1: '#eef1e9', bg2: '#e2e7de', card: '#fbfcf7', edge: '#d3dacb', ink: '#2b3a3a', mut: '#63736f', body: '#3c4a48', shadow: '#4c5f5c', acc: ['#5b7fb0', '#4a7f86', '#6f6aa0', '#8a6a4a'] },
    { names: { ar: 'كحلي ذهبي', en: 'Navy gold', fr: 'Bleu nuit or' }, flat: true, band: '#c9a227', bandInk: '#1d2c47', bg1: '#1d2c47', bg2: '#18243b', card: '#243654', edge: '#354d72', ink: '#f4efe2', mut: '#b7c2d4', body: '#e3e0d4', shadow: '#0b1526', acc: ['#c9a227', '#d9b44a', '#93a9c6', '#b08d57'] }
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

  /* ---------- colour maths: base-colour shift ---------- */
  function hx2rgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsl2hex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    function t2(v) { v = Math.round((v + m) * 255); v = v < 0 ? 0 : v > 255 ? 255 : v; return ('0' + v.toString(16)).slice(-2); }
    return '#' + t2(r) + t2(g) + t2(b);
  }
  function shiftHex(hex, deg) { if (!deg) return hex; var c = rgb2hsl.apply(null, hx2rgb(hex)); return hsl2hex(c[0] + deg, c[1], c[2]); }
  function mixHex(a, b, t) {
    var A = hx2rgb(a), B = hx2rgb(b), o = [];
    for (var i = 0; i < 3; i++) o.push(Math.round(A[i] * (1 - t) + B[i] * t));
    return '#' + o.map(function (v) { return ('0' + Math.max(0, Math.min(255, v)).toString(16)).slice(-2); }).join('');
  }
  function darkHex(hex, k) { var c = rgb2hsl.apply(null, hx2rgb(hex)); return hsl2hex(c[0], Math.min(1, c[1] * 1.05), Math.max(0.08, c[2] * (1 - (k || 0.2)))); }
  var TONE = {
    bg1: { d: [0.11, 0.24], l: [0.975, 0.45] },
    bg2: { d: [0.10, 0.30], l: [0.950, 0.40] },
    card: { d: [0.17, 0.16], l: [0.995, 0.30] },
    edge: { d: [0.32, 0.22], l: [0.900, 0.40] },
    shadow: { d: [0.05, 0.30], l: [0.800, 0.35] },
    ink: { d: [0.95, 0.07], l: [0.130, 0.25] },
    body: { d: [0.89, 0.09], l: [0.220, 0.30] },
    mut: { d: [0.73, 0.11], l: [0.440, 0.28] },
    acc: { d: [0.62, null], l: [0.700, null] }
  };
  function toneHex(hex, t, dir, kind) {
    if (!t) return hex;
    var tg = TONE[kind] || TONE.card, pair = dir < 0 ? tg.d : tg.l;
    var c = rgb2hsl.apply(null, hx2rgb(hex));
    c[2] = c[2] + (pair[0] - c[2]) * t;
    if (pair[1] != null) c[1] = c[1] + (pair[1] - c[1]) * Math.min(1, t * 1.6);
    return hsl2hex(c[0], c[1], Math.min(0.99, Math.max(0.02, c[2])));
  }
  function lumHex(hex) {
    var c = hx2rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    var la = lumHex(a), lb = lumHex(b), hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }
  function fitText(hex, a, b, target) {
    if (contrast(hex, a) >= target && contrast(hex, b) >= target) return hex;
    var c = rgb2hsl.apply(null, hx2rgb(hex)), up = (lumHex(a) + lumHex(b)) / 2 < 0.42;
    var cur = c[2], step = up ? 0.035 : -0.035;
    for (var i = 0; i < 28; i++) {
      cur += step;
      if (cur > 0.99 || cur < 0.02) break;
      var t2 = hsl2hex(c[0], c[1], cur);
      if (contrast(t2, a) >= target && contrast(t2, b) >= target) return t2;
    }
    return hsl2hex(c[0], c[1], up ? 0.99 : 0.02);
  }
  function palAt(i, deg, lvl) {
    var n = PALETTES.length, P = PALETTES[((i % n) + n) % n];
    var L0 = (lvl == null ? 50 : lvl), t = Math.abs(L0 - 50) / 50, dir = L0 < 50 ? 1 : -1;
    if (!deg && !t) return P;
    var o = {}, k;
    for (k in P) o[k] = P[k];
    function T2(c, kind) { return toneHex(shiftHex(c, deg * (kind === 'acc' ? 1 : 0.6)), t, dir, kind); }
    o.acc = P.acc.map(function (c) { return T2(c, 'acc'); });
    o.bg1 = T2(P.bg1, 'bg1');
    o.bg2 = T2(P.bg2, 'bg2');
    o.card = T2(P.card, 'card');
    o.edge = toneHex(shiftHex(P.edge, deg * 0.35), t, dir, 'edge');
    o.shadow = toneHex(shiftHex(P.shadow, deg), t, dir, 'shadow');
    o.band = toneHex(shiftHex(P.band, deg * 0.6), t, dir, 'ink');
    o.bandInk = toneHex(shiftHex(P.bandInk, deg * 0.25), t, dir, 'card');
    o.ink = fitText(T2(P.ink, 'ink'), o.card, o.bg1, 9);
    o.body = fitText(T2(P.body, 'body'), o.card, o.bg1, 6.6);
    o.mut = fitText(T2(P.mut, 'mut'), o.card, o.bg1, 4.6);
    return o;
  }

  /* ---------- illustration library (clay set, chosen by the content) ---------- */
  var ART = ['idea', 'money', 'growth', 'target', 'time', 'people', 'doc', 'shield', 'check', 'analysis', 'steps', 'market', 'flow'];
  var ARTKEYS = {
    idea: ['فكرة', 'أفكار', 'حل', 'حلول', 'ابتكار', 'رؤية', 'استراتيج', 'إبداع', 'فكر', 'idea', 'solution', 'strategy', 'vision', 'creative'],
    money: ['مال', 'تكلفة', 'سعر', 'إيراد', 'ايراد', 'ربح', 'دخل', 'ميزانية', 'جنيه', 'دولار', 'قيمة', 'حساب', 'وسيط', 'عمولة', 'رسوم', 'إيداع', 'money', 'cost', 'price', 'revenue', 'budget', 'income', 'profit', 'account', 'broker', 'fee'],
    growth: ['نمو', 'زيادة', 'ارتفاع', 'تطور', 'تحسن', 'نسبة', 'معدل', 'توسع', 'growth', 'increase', 'rate', 'up', 'scale', 'expansion'],
    target: ['هدف', 'أهداف', 'غاية', 'غرض', 'مستهدف', 'target', 'goal', 'objective', 'aim'],
    time: ['وقت', 'موعد', 'جدول', 'ساعة', 'أسبوع', 'شهر', 'يوم', 'مرحلة', 'خطة', 'زمن', 'سنة', 'time', 'deadline', 'week', 'month', 'phase', 'schedule'],
    people: ['فريق', 'عميل', 'عملاء', 'ناس', 'مجتمع', 'شركاء', 'تواصل', 'موظف', 'جمهور', 'مستخدم', 'team', 'customer', 'people', 'user', 'partner', 'community'],
    doc: ['عقد', 'مستند', 'ورق', 'تقرير', 'قانون', 'سياسة', 'شروط', 'ملف', 'document', 'contract', 'report', 'policy', 'legal', 'file'],
    shield: ['خطر', 'مخاطر', 'مخاطرة', 'أمان', 'حماية', 'مشكلة', 'تحدي', 'تحديات', 'عقبة', 'تحوط', 'درع', 'محفظة', 'تنويع', 'توزيع', 'قطاعات', 'وقف الخسارة', 'risk', 'safety', 'security', 'challenge', 'problem', 'hedge', 'portfolio', 'diversif'],
    analysis: ['تحليل', 'أساسي', 'اساسي', 'ميزان', 'تقييم', 'قياس', 'مضاعف', 'analysis', 'fundamental', 'measure', 'compare', 'valuation'],
    market: ['بورصة', 'سوق', 'تداول', 'أسهم', 'اسهم', 'شركات مقيدة', 'market', 'exchange', 'stock', 'bourse'],
    flow: ['تدفق', 'تدفقات', 'أجنبي', 'أجانب', 'صافي شراء', 'استثمار أجنبي', 'flow', 'inflow', 'foreign'],
    steps: ['خطوة', 'خطوات', 'مراحل', 'مرحلة', 'تنفيذ', 'إجراء', 'ترتيب', 'سلّم', 'سلم', 'step', 'steps', 'phase', 'action'],
    check: ['نتيجة', 'مكسب', 'انجاز', 'إنجاز', 'result', 'done', 'check', 'success']
  };
  function artFor(txt, i) {
    var s = String(txt || '').toLowerCase(), best = '', bestN = 0;
    for (var k = 0; k < ART.length; k++) {
      var keys = ARTKEYS[ART[k]], n = 0;
      for (var j = 0; j < keys.length; j++) if (s.indexOf(keys[j]) >= 0) n += keys[j].length > 3 ? 2 : 1;
      if (n > bestN) { bestN = n; best = ART[k]; }
    }
    return bestN ? best : ART[i % ART.length];
  }
  function clayArt(kind, P, acc, puck) {
    var d = darkHex(acc, 0.22), w = '#ffffff', g = [], i2 = [];
    if (puck === 'badge') {
      g.push('<circle cx="50" cy="50" r="49" fill="' + mixHex(acc, P.card, 0.86) + '"/>');
    } else if (puck) {
      g.push('<g filter="url(#cl)"><circle cx="50" cy="50" r="47" fill="' + P.card + '" stroke="' + P.edge + '" stroke-width="2"/></g>');
      g.push('<ellipse cx="44" cy="29" rx="26" ry="12" fill="' + w + '" opacity="' + (P.flat ? '.16' : '.40') + '"/>');
    }
    if (kind === 'money') {
      i2.push('<ellipse cx="50" cy="74" rx="23" ry="7" fill="' + d + '"/>');
      i2.push('<ellipse cx="50" cy="66" rx="23" ry="7" fill="' + acc + '"/>');
      i2.push('<circle cx="50" cy="43" r="20" fill="' + acc + '"/>');
      i2.push('<circle cx="50" cy="43" r="12" fill="none" stroke="' + w + '" stroke-width="4.5" opacity=".92"/>');
    } else if (kind === 'growth') {
      i2.push('<rect x="23" y="52" width="14" height="27" rx="6" fill="' + d + '"/>');
      i2.push('<rect x="43" y="38" width="14" height="41" rx="6" fill="' + acc + '"/>');
      i2.push('<rect x="63" y="24" width="14" height="55" rx="6" fill="' + d + '"/>');
    } else if (kind === 'target') {
      i2.push('<circle cx="50" cy="50" r="26" fill="none" stroke="' + d + '" stroke-width="7"/>');
      i2.push('<circle cx="50" cy="50" r="15" fill="none" stroke="' + acc + '" stroke-width="7"/>');
      i2.push('<circle cx="50" cy="50" r="5" fill="' + acc + '"/>');
    } else if (kind === 'time') {
      i2.push('<circle cx="50" cy="50" r="25" fill="none" stroke="' + acc + '" stroke-width="7"/>');
      i2.push('<line x1="50" y1="50" x2="50" y2="33" stroke="' + d + '" stroke-width="5" stroke-linecap="round"/>');
      i2.push('<line x1="50" y1="50" x2="63" y2="55" stroke="' + d + '" stroke-width="5" stroke-linecap="round"/>');
      i2.push('<circle cx="50" cy="50" r="4" fill="' + d + '"/>');
    } else if (kind === 'people') {
      i2.push('<circle cx="37" cy="37" r="11" fill="' + d + '"/>');
      i2.push('<circle cx="64" cy="42" r="9" fill="' + acc + '"/>');
      i2.push('<path d="M18 76c0-12 8.5-20 19-20s19 8 19 20z" fill="' + d + '"/>');
      i2.push('<path d="M52 76c0-10 6-16 13-16s13 6 13 16z" fill="' + acc + '"/>');
    } else if (kind === 'doc') {
      i2.push('<rect x="30" y="22" width="40" height="56" rx="7" fill="#ffffff" stroke="' + d + '" stroke-width="4"/>');
      i2.push('<line x1="39" y1="37" x2="61" y2="37" stroke="' + acc + '" stroke-width="4.5" stroke-linecap="round"/>');
      i2.push('<line x1="39" y1="48" x2="61" y2="48" stroke="' + acc + '" stroke-width="4.5" stroke-linecap="round"/>');
      i2.push('<line x1="39" y1="59" x2="52" y2="59" stroke="' + d + '" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>');
    } else if (kind === 'shield') {
      i2.push('<path d="M50 21l23 8v20c0 14-10 23-23 28-13-5-23-14-23-28V29z" fill="' + acc + '"/>');
      i2.push('<path d="M39 49l8 9 15-17" stroke="' + w + '" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>');
    } else if (kind === 'check') {
      i2.push('<circle cx="50" cy="50" r="23" fill="' + acc + '"/>');
      i2.push('<path d="M38 51l8 9 16-18" stroke="' + w + '" stroke-width="5.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>');
    } else if (kind === 'analysis') {
      i2.push('<rect x="24" y="60" width="12" height="20" rx="5" fill="' + d + '"/>');
      i2.push('<rect x="42" y="50" width="12" height="30" rx="5" fill="' + acc + '"/>');
      i2.push('<rect x="60" y="42" width="12" height="38" rx="5" fill="' + d + '"/>');
      i2.push('<circle cx="54" cy="38" r="16" fill="none" stroke="' + acc + '" stroke-width="6"/>');
      i2.push('<line x1="66" y1="50" x2="78" y2="62" stroke="' + acc + '" stroke-width="7" stroke-linecap="round"/>');
    } else if (kind === 'market') {
      i2.push('<rect x="24" y="64" width="52" height="8" rx="3" fill="' + d + '"/>');
      i2.push('<rect x="26" y="44" width="9" height="20" rx="3" fill="' + acc + '"/>');
      i2.push('<rect x="45" y="44" width="9" height="20" rx="3" fill="' + acc + '"/>');
      i2.push('<rect x="65" y="44" width="9" height="20" rx="3" fill="' + acc + '"/>');
      i2.push('<path d="M22 42L50 24l28 18z" fill="' + d + '"/>');
    } else if (kind === 'flow') {
      i2.push('<path d="M22 30c14 4 22 14 24 26" stroke="' + acc + '" stroke-width="6" fill="none" stroke-linecap="round"/>');
      i2.push('<circle cx="38" cy="40" r="7" fill="' + d + '"/>');
      i2.push('<circle cx="45" cy="55" r="7" fill="' + d + '"/>');
      i2.push('<path d="M44 70c0-6 5-10 12-10s12 4 12 10z" fill="' + acc + '"/>');
      i2.push('<rect x="46" y="66" width="20" height="14" rx="6" fill="' + acc + '"/>');
    } else if (kind === 'steps') {
      i2.push('<rect x="22" y="64" width="22" height="14" rx="5" fill="' + d + '"/>');
      i2.push('<rect x="40" y="48" width="22" height="30" rx="5" fill="' + acc + '"/>');
      i2.push('<rect x="58" y="32" width="22" height="46" rx="5" fill="' + d + '"/>');
      i2.push('<path d="M30 56l12-12 10 6 14-16" stroke="' + acc + '" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>');
    } else {
      i2.push('<circle cx="50" cy="42" r="19" fill="' + acc + '"/>');
      i2.push('<ellipse cx="44" cy="35" rx="7" ry="5" fill="' + w + '" opacity=".5"/>');
      i2.push('<rect x="43" y="62" width="14" height="7" rx="3.5" fill="' + d + '"/>');
      i2.push('<rect x="45" y="71" width="10" height="5" rx="2.5" fill="' + d + '"/>');
      i2.push('<line x1="50" y1="13" x2="50" y2="19" stroke="' + d + '" stroke-width="4" stroke-linecap="round"/>');
      i2.push('<line x1="25" y1="24" x2="30" y2="29" stroke="' + d + '" stroke-width="4" stroke-linecap="round"/>');
      i2.push('<line x1="75" y1="24" x2="70" y2="29" stroke="' + d + '" stroke-width="4" stroke-linecap="round"/>');
    }
    var sc = puck === 'badge' ? 1.14 : (puck ? 1 : 1.22);
    return g.join('') + '<g transform="translate(50,50) scale(' + sc + ') translate(-50,-50)">' + i2.join('') + '</g>';
  }

  /* ---------- clay infographic ---------- */
  function infoSvg(d, cols) {
    var P = palAt(pal, palHue, palL), one = cols === 1;
    var W = one ? 440 : 1180, pad = one ? 18 : 44, inner = W - pad * 2;
    var rtl = lang === 'ar', dir = rtl ? 'rtl' : 'ltr';
    var x0 = rtl ? W - pad : pad;
    var SZ = one
      ? { k: 12.5, t: 27, s: 14, sn: 21, sl: 13.5, h: 18, b: 14, f: 11.5, r: 22, st: 88 }
      : { k: 16, t: 38, s: 19, sn: 30, sl: 18, h: 25, b: 19, f: 15, r: 26, st: 128 };
    var o = [];
    function F(sz, w) { return (w || 400) + ' ' + sz + 'px ' + FONT; }
    function T(x, yy, s, size, weight, fill, anchor) {
      return '<text x="' + x + '" y="' + yy + '" font-family="' + esc(FONT) + '" font-size="' + size +
        '" font-weight="' + (weight || 400) + '" fill="' + fill + '" text-anchor="' + (anchor || 'start') +
        '" direction="' + dir + '">' + esc(arDig(s)) + '</text>';
    }
    function card(x, yy, w, h, r) {
      return '<g filter="url(#cl)"><rect x="' + x + '" y="' + yy + '" width="' + w + '" height="' + h + '" rx="' + r +
        '" fill="' + P.card + '" stroke="' + P.edge + '" stroke-width="1"/></g>' +
        '<rect x="' + (x + 2) + '" y="' + (yy + 2) + '" width="' + (w - 4) + '" height="' + Math.max(8, h * 0.4) +
        '" rx="' + r + '" fill="url(#gloss)" opacity="' + (P.flat ? '.26' : '.55') + '"/>';
    }
    function coin(cx, cy, r, acc, txt) {
      return '<g filter="url(#cl)"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + acc + '"/></g>' +
        '<circle cx="' + (cx - r * 0.22) + '" cy="' + (cy - r * 0.3) + '" r="' + (r * 0.52) + '" fill="#ffffff" opacity=".16"/>' +
        T(cx, cy + r * 0.3, txt, Math.round(r * 0.9), 700, '#fff', 'middle');
    }
    function art(kind, x, yy, size, acc, puck) {
      var img = (typeof window !== 'undefined' && window.MM_CLAY) ? window.MM_CLAY[kind] : '';
      if (img) {
        var hf = palHue ? ' style="filter:hue-rotate(' + palHue + 'deg)"' : '';
        return '<g transform="translate(' + x + ',' + yy + ')"><image x="0" y="0" width="' + size + '" height="' + size +
          '" preserveAspectRatio="xMidYMid meet" href="' + img + '"' + hf + '/></g>';
      }
      return '<g transform="translate(' + x + ',' + yy + ') scale(' + (size / 100) + ')">' + clayArt(kind, P, acc, puck) + '</g>';
    }

    var title = String(d.title || '').trim(), sub = String(d.subtitle || '').trim();
    var kick = String(d.kicker || '').trim();
    var titleLines = title ? wrap(title, inner - (one ? 28 : 44), F(SZ.t, 700)).slice(0, 3) : [];
    var subLines = sub ? wrap(sub, inner - 12, F(SZ.s)).slice(0, 3) : [];

    var y = pad;
    var heroS = one ? 62 : 84;
    o.push(art(artFor(title + ' ' + sub, 0), Math.round((W - heroS) / 2), y, heroS, P.acc[0], true));
    y += heroS + (one ? 10 : 16);

    if (kick) {
      var kLine = wrap(kick, inner - 40, F(SZ.k, 600))[0];
      var kDot = Math.round(SZ.k * 0.42);
      y += Math.round(SZ.k * 1.6);
      o.push('<circle cx="' + (rtl ? x0 - kDot : x0 + kDot) + '" cy="' + (y - Math.round(SZ.k * 0.42)) + '" r="' + kDot + '" fill="' + P.acc[0] + '"/>');
      o.push(T(rtl ? x0 - kDot * 2 - 10 : x0 + kDot * 2 + 10, y, kLine, SZ.k, 600, P.acc[0], 'start'));
      y += one ? 10 : 14;
    }

    if (titleLines.length) {
      var tpad = one ? 13 : 18, lh = SZ.t * 1.24;
      var bandH = tpad * 2 + titleLines.length * lh;
      o.push('<rect x="' + pad + '" y="' + y + '" width="' + inner + '" height="' + Math.round(bandH) + '" rx="' + (one ? 12 : 16) + '" fill="' + P.band + '"/>');
      titleLines.forEach(function (l, i) {
        o.push(T(rtl ? x0 - tpad : pad + tpad, y + tpad + lh * 0.78 + i * lh, l, SZ.t, 700, P.bandInk));
      });
      y += Math.round(bandH) + (one ? 8 : 12);
    }
    subLines.forEach(function (l) { y += SZ.s * 1.35; o.push(T(x0, y - SZ.s * 0.28, l, SZ.s, 400, P.mut)); });
    y += one ? 10 : 16;


    var secs = (d.sections || []).filter(function (s2) { return s2 && (s2.h || s2.heading) && (s2.pts || s2.points || []).length; }).slice(0, 6);
    var secKinds = [], seenK = {};
    secs.forEach(function (s3, i) {
      var k = artFor(String(s3.h || s3.heading || '') + ' ' + (s3.pts || s3.points || []).join(' '), i);
      if (seenK[k]) { for (var t3 = 1; t3 <= ART.length; t3++) { var cand = ART[(i + t3) % ART.length]; if (!seenK[cand]) { k = cand; break; } } }
      seenK[k] = 1; secKinds.push(k);
    });

    var LBL_VERB = { 'افتح': 'فتح', 'أفتح': 'فتح', 'اغلق': 'إغلاق', 'أغلق': 'إغلاق', 'ابدأ': 'بدء', 'إبدأ': 'بدء', 'حدد': 'تحديد', 'اختر': 'اختيار', 'راجع': 'مراجعة', 'قيّم': 'تقييم', 'قيم': 'تقييم', 'ادرس': 'دراسة', 'احسب': 'حساب', 'استثمر': 'استثمار', 'تابع': 'متابعة', 'وزّع': 'توزيع', 'وزع': 'توزيع', 'اشتر': 'شراء', 'راقب': 'مراقبة', 'خطط': 'تخطيط', 'استخدم': 'استخدام', 'جهّز': 'تجهيز', 'جهز': 'تجهيز', 'قارن': 'مقارنة', 'قسّم': 'تقسيم', 'قسم': 'تقسيم', 'سجّل': 'تسجيل', 'سجل': 'تسجيل', 'اضبط': 'ضبط', 'حلّل': 'تحليل', 'حلل': 'تحليل', 'طبّق': 'تطبيق', 'طبق': 'تطبيق', 'أنشئ': 'إنشاء', 'انشئ': 'إنشاء', 'افهم': 'فهم', 'اطلع': 'اطلاع', 'تواصل': 'تواصل', 'اشترك': 'اشتراك' };
    var LBL_STOP = { 'بين': 1, 'على': 1, 'في': 1, 'من': 1, 'إلى': 1, 'الى': 1, 'عن': 1, 'مع': 1, 'أو': 1, 'او': 1, 'ثم': 1, 'عند': 1, 'خلال': 1, 'عبر': 1, 'حتى': 1, 'بعد': 1, 'قبل': 1, 'ضد': 1, 'حول': 1, 'لدى': 1, 'نحو': 1, 'لكل': 1, 'ومن': 1, 'وفي': 1, 'و': 1, 'التي': 1, 'الذي': 1 };
    var NUM_STOP = { 'و': 1, 'عند': 1, 'نسبة': 1, 'بنسبة': 1, 'من': 1, 'في': 1, 'على': 1, 'إلى': 1, 'الى': 1, 'حوالي': 1, 'نحو': 1, 'بنحو': 1, 'يبلغ': 1, 'تبلغ': 1, 'بلغ': 1, 'يساوي': 1, 'تقدر': 1, 'يقدر': 1, 'وصل': 1, 'وصلت': 1, 'إجمالي': 1, 'لا': 1, 'أكثر': 1, 'أقل': 1, 'ثم': 1, 'أو': 1, 'او': 1 };
    function statLabel(preRaw, postRaw) {
      var w = String(preRaw || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      if (w.length && w[0].length > 3 && w[0].charAt(0) === 'و') w[0] = w[0].slice(1);
      while (w.length > 1 && NUM_STOP[w[w.length - 1]]) w.pop();
      if (w.length > 3) w = w.slice(-3);
      for (var t2 = w.length - 2; t2 >= 0; t2--) {
        if (w[t2].length > 3 && w[t2].charAt(0) === 'و') { w = w.slice(t2); w[0] = w[0].slice(1); break; }
      }
      if (!w.length || NUM_STOP[w[w.length - 1]] || w.join(' ').length < 6) return '';
      var post = String(postRaw || '').split(/[،,.:؛!؟\n]/)[0].replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      if (post.length) {
        var tail = post.slice(0, 3);
        while (tail.length > 1 && NUM_STOP[tail[tail.length - 1]]) tail.pop();
        if (tail.length > 1 && !/^(و|أو|او|ثم)$/.test(tail[0])) w = w.concat(tail).slice(0, 5);
      }
      return w.join(' ');
    }
    function statsOf(texts) {
      var out = [], seen = {}, re2 = /([0-9٠-٩][0-9٠-٩.,٫]*\s*(?:٪|%|جنيه|دولار|مليار|مليون|ألف)?)/;
      for (var i2 = 0; i2 < texts.length && out.length < 2; i2++) {
        var s4 = String(texts[i2] || ''), mm = s4.match(re2);
        if (!mm) continue;
        var v = mm[1].replace(/\s+/g, '');
        if (seen[v]) continue;
        if (!/[٪%]|جنيه|دولار|مليار|مليون|ألف/.test(v)) continue;
        var parts = s4.split(mm[1]);
        var lbl = statLabel(parts[0], parts[1] || '');
        if (!lbl) continue;
        seen[v] = 1;
        out.push({ v: v, l: lbl });
      }
      return out;
    }
    function shortLabel(t) {
      var q = String(t || '').split(/[،,:؛.!؟]/)[0].replace(/\s+/g, ' ').trim();
      var w = q.split(' ').filter(Boolean);
      if (w.length) { var vb = LBL_VERB[w[0]]; if (vb) w[0] = vb; }
      if (w.length > 3) w = w.slice(0, 3);
      while (w.length > 1 && (LBL_STOP[w[w.length - 1]] || w.join(' ').length > 18)) w.pop();
      return w.join(' ');
    }
    function dateOf(t) {
      var m = String(t || '').match(/([0-9٠-٩]{4})\s*(?:[-–—]|إلى)\s*([0-9٠-٩]{4})|([0-9٠-٩]{4})/);
      return m ? m[0] : '';
    }

    secs.forEach(function (s3, idx) {
      var head = String(s3.h || s3.heading || ''), pts = (s3.pts || s3.points || []).slice(0, 5).map(String);
      var hl = wrap(head, inner - 30, F(SZ.h, 700)).slice(0, 2);
      var bh = (one ? 34 : 44) + (hl.length - 1) * SZ.h * 1.12;
      o.push('<rect x="' + pad + '" y="' + Math.round(y) + '" width="' + inner + '" height="' + Math.round(bh) + '" rx="' + (one ? 10 : 12) + '" fill="' + P.band + '"/>');
      hl.forEach(function (l, i) {
        o.push(T(rtl ? x0 - (one ? 13 : 18) : pad + (one ? 13 : 18), y + bh / 2 + SZ.h * 0.34 + (i - (hl.length - 1) / 2) * SZ.h * 1.12, l, SZ.h, 700, P.bandInk));
      });
      y += bh + (one ? 6 : 8);

      var dt = dateOf(pts.join(' ') + ' ' + head);
      if (dt) { y += SZ.sl * 1.35; o.push(T(x0, y - SZ.sl * 0.3, dt, SZ.sl, 700, P.mut)); y += one ? 2 : 4; }

      var lead = pts[0] || '';
      if (lead) {
        var ll2 = wrap(lead, inner - 10, F(SZ.b)).slice(0, 4);
        ll2.forEach(function (l) { y += SZ.b * 1.52; o.push(T(x0, y - SZ.b * 0.36, l, SZ.b, 400, P.body)); });
        y += one ? 8 : 12;
      }

      var sstats = statsOf(pts);
      if (sstats.length) {
        var sg = one ? 10 : 14, sn = sstats.length, sw2 = (inner - sg * (sn - 1)) / sn;
        var nf2 = one ? 21 : 27, sH = 0;
        var sLabs = sstats.map(function (s5) { return wrap(s5.l, sw2 - 24, F(SZ.sl, 600)).slice(0, 2); });
        var sMax = 0; sLabs.forEach(function (l) { if (l.length > sMax) sMax = l.length; });
        sH = (one ? 12 : 16) + nf2 + 4 + sMax * SZ.sl * 1.35 + (one ? 10 : 14);
        sstats.forEach(function (s5, k) {
          var scx = rtl ? (x0 - sw2 * (k + 1) - sg * k) : (pad + sw2 * k + sg * k);
          o.push(card(scx, y, sw2, sH, one ? 12 : 14));
          var spx = rtl ? scx + sw2 - (one ? 13 : 16) : scx + (one ? 13 : 16);
          var sty = y + (one ? 12 : 16) + nf2 * 0.92;
          o.push(T(spx, sty, s5.v, nf2, 700, P.acc[(idx + k) % P.acc.length]));
          var sly = sty + (one ? 5 : 7);
          sLabs[k].forEach(function (l) { sly += SZ.sl * 1.35; o.push(T(spx, sly - SZ.sl * 0.35, l, SZ.sl, 600, P.body)); });
        });
        y += sH + (one ? 8 : 10);
      }

      var chips = [];
      pts.slice(1).forEach(function (q) { var sl = shortLabel(q); if (sl && chips.length < 3) chips.push(sl); });
      if (!chips.length && pts.length) { var one0 = shortLabel(pts[0]); if (one0) chips = [one0]; }
      if (chips.length) {
        var cg = one ? 9 : 14, cn = chips.length, cwid = (inner - cg * (cn - 1)) / cn;
        var isz = Math.min(one ? 86 : 96, cwid - 22, one ? 96 : 110);
        var labs = chips.map(function (lbl) { return wrap(lbl, cwid - 16, F(SZ.f + 1, 700)).slice(0, 2); });
        var maxl = 0; labs.forEach(function (l) { if (l.length > maxl) maxl = l.length; });
        var cellH = isz + (one ? 26 : 32) + maxl * (SZ.f + 1) * 1.35;
        chips.forEach(function (lbl, i) {
          var cx = rtl ? (x0 - cwid * (i + 1) - cg * i) : (pad + cwid * i + cg * i);
          o.push(card(cx, y, cwid, cellH, one ? 14 : 18));
          o.push(art(artFor(lbl, idx + i + 1), cx + (cwid - isz) / 2, y + (one ? 10 : 13), isz, P.acc[(idx + i + 2) % P.acc.length], false));
          var ly = y + (one ? 10 : 13) + isz + (SZ.f + 1) * 1.05;
          labs[i].forEach(function (l) {
            o.push(T(cx + cwid / 2, ly, l, SZ.f + 1, 700, P.ink, 'middle'));
            ly += (SZ.f + 1) * 1.35;
          });
        });
        y += cellH + (one ? 8 : 12);
      }
      y += one ? 10 : 14;
    });

    y += one ? 6 : 12;
    o.push('<line x1="' + pad + '" y1="' + y + '" x2="' + (W - pad) + '" y2="' + y + '" stroke="' + P.edge + '" stroke-width="1"/>');
    var foot = String(d.footer || 'مصنوع من أجل كريم مكي');
    o.push(T(x0, y + (one ? 22 : 30), foot, SZ.f, 400, P.mut));
    y += one ? 34 : 46;

    var H = Math.round(y);
    var VIG_C = (P.flat || lumHex(P.bg1) < 0.45) ? '#ffffff' : '#fff8e6';
    var VIG_O = (P.flat || lumHex(P.bg1) < 0.45) ? '.10' : '.9';
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" style="max-width:100%;height:auto">' +
      '<defs>' +
        '<filter id="cl" x="-20%" y="-30%" width="140%" height="180%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="' + P.shadow + '" flood-opacity="0.20"/></filter>' +
        '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P.bg1 + '"/><stop offset="1" stop-color="' + P.bg2 + '"/></linearGradient>' +
        '<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>' +
        '<radialGradient id="vig" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="' + VIG_C + '" stop-opacity="' + VIG_O + '"/><stop offset="1" stop-color="' + VIG_C + '" stop-opacity="0"/></radialGradient>' +
        '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>' +
      '</defs>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#bg)"/>' +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#vig)"/>' +
      o.join('') +
      '<rect x="0" y="0" width="' + W + '" height="' + H + '" filter="url(#grain)" opacity="' + (P.flat ? '0.035' : '0.05') + '" style="mix-blend-mode:multiply"/>' +
      '</svg>';
  }

  /* ---------- palette control ---------- */
  function renderPalRow() {
    var box = el('palRow'); if (!box) return;
    var h = '<div class="prow"><span class="plbl">' + esc(T('pal')) + '</span>';
    for (var i = 0; i < PALETTES.length; i++) {
      var p = palAt(i, palHue, palL), on = pal === i;
      h += '<button type="button" class="psw' + (on ? ' on' : '') + '" data-p="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="dots">' + p.acc.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</span>' +
        '<b>' + esc(PALETTES[i].names[lang] || PALETTES[i].names.ar) + '</b></button>';
    }
    h += '</div>';
    h += '<label class="phue" for="palL"><span class="plbl">' + esc(T('tone')) + '</span><em>' + esc(T('lighter')) + '</em>' +
      '<input type="range" id="palL" min="0" max="100" step="2" value="' + palL + '" aria-label="' + esc(T('tone')) + '"><em>' + esc(T('darker')) + '</em></label>';
    h += '<label class="phue" for="palHue"><span class="plbl">' + esc(T('baseCol')) + '</span>' +
      '<input type="range" id="palHue" min="-45" max="45" step="3" value="' + palHue + '" aria-label="' + esc(T('baseCol')) + '"></label>';
    box.innerHTML = h;
  }
  function refreshDots() {
    var rows = document.querySelectorAll('#palRow .psw .dots');
    for (var i = 0; i < rows.length && i < PALETTES.length; i++) {
      var ch = rows[i].children, p = palAt(i, palHue, palL);
      for (var j = 0; j < ch.length; j++) ch[j].style.background = p.acc[j];
    }
  }
  function setPal(i) {
    pal = (i + PALETTES.length) % PALETTES.length;
    saveShell(); renderPalRow(); renderInfo();
  }
  function setHue(v) {
    palHue = Math.max(-45, Math.min(45, parseInt(v, 10) || 0));
    saveShell(); refreshDots(); renderInfo();
  }
  function setTone(v) {
    var n = parseInt(v, 10);
    palL = isNaN(n) ? 50 : Math.max(0, Math.min(100, n));
    saveShell(); refreshDots(); renderInfo();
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
      var x = c.getContext('2d'); x.fillStyle = palAt(pal, palHue, palL).bg1; x.fillRect(0, 0, c.width, c.height); x.scale(s, s); x.drawImage(im, 0, 0);
      c.toBlob(function (bl) { download('infographic.png', 'image/png', bl); if (cb) setTimeout(cb, 600); }, 'image/png');
    };
    im.onerror = function () { if (cb) cb(); };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* ---------- local infographic fallback (always produces an output) ---------- */
  function sentSplit(t) {
    return String(t || '').split(/(?:[.!؟\u061F]+|\n+)\s*/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return x.length > 3; });
  }
  function analyzeText(text, name) {
    var raw = String(text || '').replace(/\r/g, '');
    var lines = raw.split('\n').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return x.length > 1; });
    var title = String(name || lines[0] || '').trim().slice(0, 70);
    var bodyLines = name ? lines : lines.slice(1);
    if (!bodyLines.length) bodyLines = lines.slice(0);
    var sents = sentSplit(bodyLines.join('\n'));
    var secs = [], cur = null;
    for (var i = 0; i < sents.length; i++) {
      var sn = sents[i], m = sn.match(/^(.{3,48}?)\s*[:：]\s*(.{8,})$/);
      if (m) {
        cur = { h: m[1].replace(/[.،]$/, '').trim(), pts: [m[2].trim()] };
        secs.push(cur);
      } else {
        if (!cur) { cur = { h: '', pts: [] }; secs.push(cur); }
        cur.pts.push(sn);
      }
    }
    secs = secs.filter(function (x) { return x.pts.length; });
    var named = secs.filter(function (x) { return !!x.h; });
    if (named.length) {
      var orphan = [];
      secs.forEach(function (x) { if (!x.h) orphan = orphan.concat(x.pts); });
      secs = named;
      if (orphan.length) secs[0].pts = secs[0].pts.concat(orphan);
    } else {
      secs = [{ h: title || T('secInfo'), pts: [].concat.apply([], secs.map(function (x) { return x.pts; })) }];
    }
    secs = secs.slice(0, 6);
    secs.forEach(function (x) {
      x.pts = x.pts.slice(0, 5).map(function (q) { return String(q).slice(0, 150); });
    });
    var stats = [], seen = {};
    var re = /([0-9٠-٩][0-9٠-٩.,٫]*\s*(?:٪|%|جنيه|دولار|مليار|مليون|ألف)?)/;
    for (var j = 0; j < sents.length && stats.length < 3; j++) {
      var mm = sents[j].match(re);
      if (!mm) continue;
      var v = mm[1].replace(/\s+/g, '');
      if (seen[v]) continue;
      if (!/[٪%]|جنيه|دولار|مليار|مليون|ألف/.test(v)) continue;
      seen[v] = 1;
      var pre = sents[j].split(mm[1])[0].replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      while (pre.length > 1 && pre.join(' ').length > 26) pre.shift();
      var STP = { 'و': 1, 'عند': 1, 'نسبة': 1, 'بنسبة': 1, 'من': 1, 'في': 1, 'على': 1, 'إلى': 1, 'الى': 1, 'حوالي': 1, 'نحو': 1, 'بنحو': 1, 'يبلغ': 1, 'تبلغ': 1, 'بلغ': 1, 'يساوي': 1, 'تقدر': 1, 'يقدر': 1, 'وصل': 1, 'وصلت': 1, 'إجمالي': 1, 'لا': 1, 'أكثر': 1, 'أقل': 1 };
      while (pre.length && /^و./.test(pre[0]) && pre[0].length > 1) pre[0] = pre[0].slice(1);
      while (pre.length > 1 && STP[pre[pre.length - 1]]) pre.pop();
      if (pre.length > 3) pre = pre.slice(-3);
      var post = sents[j].split(mm[1])[1] || '';
      stats.push({ v: v, l: pre.length ? pre.join(' ') : post.replace(/\s+/g, ' ').trim().slice(0, 26) });
    }
    return { title: title, secs: secs, stats: stats, sents: sents };
  }
  function localInfoFromText(text, name) {
    var A = analyzeText(text, name);
    var secs = A.secs.length ? A.secs : [{ h: T('axisLbl') + ' 1', pts: A.sents.slice(0, 3) }];
    return {
      title: A.title || T('secInfo'),
      subtitle: secs.length ? String(T('sumAxes')).replace('{n}', arDig(secs.length)) : '',
      stats: A.stats, sections: secs, footer: ''
    };
  }
  function localTree(text, name) {
    var A = analyzeText(text, name);
    if (!A.title || !A.secs.length) return null;
    return { title: A.title, children: A.secs.map(function (x) { return { t: x.h, children: x.pts.map(function (q) { return { t: q }; }) }; }) };
  }
  function localInfo(tree, text, name) {
    var kids = (tree && (tree.children || tree.nodes)) || [];
    if (kids.length) {
      var secs = [];
      for (var i = 0; i < kids.length && secs.length < 6; i++) {
        var c = kids[i], pts = [];
        (c.children || []).forEach(function (g) { if (g && g.t && pts.length < 4) pts.push(String(g.t).slice(0, 150)); });
        if (!pts.length && c.t) pts = [String(c.t).slice(0, 150)];
        if (c.t) secs.push({ h: String(c.t).slice(0, 40), pts: pts });
      }
      if (secs.length) {
        return {
          title: String((tree && tree.title) || name || T('secInfo')).slice(0, 70),
          subtitle: String(T('sumAxes')).replace('{n}', arDig(secs.length)),
          stats: [], sections: secs, footer: ''
        };
      }
    }
    return localInfoFromText(text, name);
  }

  /* ================= shell: tabs + menu (page standard) + preferences ================= */
  var L2 = {
    ar: { ttl: 'خريطة ذهنية وإنفوجرافيك', menu: 'القائمة', searchPh: 'بحث في الصفحة…', qClear: 'مسح البحث',
      tab_map: 'الخريطة الذهنية', tab_info: 'الإنفوجرافيك',
      secConvert: 'التحويل', secMap: 'الخريطة', secInfo: 'الإنفوجرافيك', secExport: 'تصدير',
      all: 'عرض كل شيء', langP: 'اللغة', lookP: 'تفضيلات المظهر', printP: 'الطباعة', share: 'المشاركة',
      modeL: 'الوضع', day: 'نهاري', night: 'ليلي', auto: 'تلقائي',
      styleL: 'النمط', clay: 'صلصالي', classic: 'كلاسيكي', paper: 'ورقي',
      copyLink: 'نسخ الرابط', shareNow: 'مشاركة…', copied: 'تم نسخ الرابط',
      hint: 'الصق النص أو ارفع مستندًا ثم اضغط حوّل. يقبل docx و PDF النصي و txt.', axisLbl: 'المحور', sumAxes: 'ملخص في {n} محاور',
      noMap: 'لا توجد خريطة بعد. حوّل نصًا أو مستندًا أولًا.', noRes: 'لا توجد نتائج مطابقة.', results: 'نتيجة',
      clearAll: 'مسح الكل', nodesW: 'عقدة', credit: 'مصنوع من أجل كريم مكي', busyShort: 'جارٍ التحويل…', pct: '٪' },
    en: { ttl: 'Mind map & infographic', menu: 'Menu', searchPh: 'Search the page…', qClear: 'Clear search',
      tab_map: 'Mind map', tab_info: 'Infographic',
      secConvert: 'Convert', secMap: 'Map', secInfo: 'Infographic', secExport: 'Export',
      all: 'Show everything', langP: 'Language', lookP: 'Appearance preferences', printP: 'Print', share: 'Share',
      modeL: 'Mode', day: 'Day', night: 'Night', auto: 'Auto',
      styleL: 'Style', clay: 'Clay', classic: 'Classic', paper: 'Paper',
      copyLink: 'Copy link', shareNow: 'Share…', copied: 'Link copied',
      hint: 'Paste the text or upload a document, then press Convert. Accepts docx, text PDF and txt.', axisLbl: 'Axis', sumAxes: 'A summary in {n} axes',
      noMap: 'No map yet. Convert a text or a document first.', noRes: 'No matching results.', results: 'results',
      clearAll: 'Clear all', nodesW: 'nodes', credit: 'Made for Karim Mekky', busyShort: 'Converting…', pct: '%' },
    fr: { ttl: 'Carte mentale et infographie', menu: 'Menu', searchPh: 'Rechercher dans la page…', qClear: 'Effacer la recherche',
      tab_map: 'Carte mentale', tab_info: 'Infographie',
      secConvert: 'Convertir', secMap: 'Carte', secInfo: 'Infographie', secExport: 'Exporter',
      all: 'Tout afficher', langP: 'Langue', lookP: "Préférences d'apparence", printP: 'Imprimer', share: 'Partager',
      modeL: 'Mode', day: 'Jour', night: 'Nuit', auto: 'Auto',
      styleL: 'Style', clay: 'Argile', classic: 'Classique', paper: 'Papier',
      copyLink: 'Copier le lien', shareNow: 'Partager…', copied: 'Lien copié',
      hint: 'Collez le texte ou téléversez un document, puis lancez la conversion. Formats : docx, PDF texte et txt.', axisLbl: 'Axe', sumAxes: 'Un résumé en {n} axes',
      noMap: "Pas encore de carte. Convertissez d'abord un texte ou un document.", noRes: 'Aucun résultat.', results: 'résultats',
      clearAll: 'Tout effacer', nodesW: 'nœuds', credit: 'Fait pour Karim Mekky', busyShort: 'Conversion…', pct: '%' }
  };
  Object.keys(L2).forEach(function (k) { if (!L[k]) L[k] = {}; for (var j in L2[k]) L[k][j] = L2[k][j]; });

  var ALLSEC = ['convert', 'map', 'info', 'export'];
  var SECTIONS = { map: ['convert', 'map', 'export'], info: ['convert', 'info', 'export'] };
  var SECLAB = { convert: 'secConvert', map: 'secMap', info: 'secInfo', export: 'secExport' };
  var SK = 'mindmap-shell.v1';
  var shell = { tab: 'map', filter: null, lang: 'ar', modePref: 'day', style: 'clay', open: null, q: '' };
  var lastState = null, toastTimer = 0, rt = 0, mapMode = 'none', infoMode = 'none';
  function paintModes() {
    var a = el('hMap'), b = el('hInfo');
    function tag(m) { return ' · ' + (m === 'ai' ? T('modeAi') : m === 'local' ? T('modeLocal') : T('modeNone')); }
    if (a) a.textContent = T('secMap') + tag(mapMode);
    if (b) b.textContent = T('secInfo') + tag(infoMode);
  }

  function loadShell() {
    var raw = null; try { raw = localStorage.getItem(SK); } catch (e) { raw = null; }
    if (!raw) return;
    try {
      var o = JSON.parse(raw) || {};
      if (o.tab === 'map' || o.tab === 'info') shell.tab = o.tab;
      if (o.lang === 'ar' || o.lang === 'en' || o.lang === 'fr') shell.lang = o.lang;
      if (o.style === 'clay' || o.style === 'classic' || o.style === 'paper') shell.style = o.style;
      if (o.modePref === 'day' || o.modePref === 'night' || o.modePref === 'auto') shell.modePref = o.modePref;
      if (typeof o.pal === 'number' && o.pal >= 0 && o.pal < PALETTES.length) pal = o.pal;
      if (typeof o.hue === 'number' && o.hue >= -45 && o.hue <= 45) palHue = o.hue;
      if (typeof o.light === 'number' && o.light >= 0 && o.light <= 100) palL = o.light;
    } catch (e) { /* ignore */ }
  }
  function saveShell() { try { localStorage.setItem(SK, JSON.stringify({ tab: shell.tab, lang: shell.lang, modePref: shell.modePref, style: shell.style, pal: pal, hue: palHue, light: palL })); } catch (e) { /* ignore */ } }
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
    if (!mapApp) return;
    try { lastState = JSON.parse(JSON.stringify(mapApp.state())); } catch (e) { /* keep */ }
    destroyMap(); buildMap();
  }

  /* ---------- shell helpers ---------- */
  function el(id) { return document.getElementById(id); }
  function toast(t) {
    var e = el('toast'); if (!e) return;
    e.textContent = t || ''; e.hidden = !t;
    clearTimeout(toastTimer);
    if (t) toastTimer = setTimeout(function () { e.hidden = true; }, 4200);
  }
  function msg(t) { toast(t); }
  function openMenu(v) {
    shell.open = v; el('menu').hidden = !v;
    if (v) { var mm = el('menu'); if (mm) mm.scrollTop = 0; }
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
    set('hConvert', T('secConvert')); set('hExport', T('secExport')); paintModes();
    set('btnGo', T('go')); set('hint', T('hint'));
    set('btnClear', T('clearAll')); set('sig', T('credit')); set('noRes', T('noRes'));
    var me = el('mapEmpty'); if (me) me.textContent = T('noMap');
    var q = el('q'); if (q) { q.placeholder = T('searchPh'); q.setAttribute('aria-label', T('searchPh')); }
    var qc = el('qClear'); if (qc) qc.setAttribute('aria-label', T('qClear'));
    var pb = el('pasteBox'); if (pb) pb.placeholder = T('pastePh');
    renderPalRow();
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
      qc.textContent = (q && n > 0) ? (n + ' ' + T('results')) : '';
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
      var v = Math.min(96, 100 * (1 - Math.exp(-t / 7)));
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
    convSeq++;
    destroyMap(); infoData = null; pendingMap = null; lastState = null; mapMode = 'none'; infoMode = 'none'; paintModes();
    var out = el('infoOut'); if (out) out.innerHTML = '';
    var pb = el('pasteBox'); if (pb) { pb.value = ''; pb.rows = 4; }
    toast(''); renderInfo(); applyView();
  }
  var convSeq = 0;
  function convert(text, name) {
    if (!text || !text.trim()) return toast(T('need'));
    var mySeq = ++convSeq;
    showBusy(T('busyShort'));
    aiCall('both', text, name, function (err, j) {
      var okMap = false, okInfo = false, nodes = 0, usedLocal = false, usedLocalMap = false;
      if (!err && j) {
        if (j.map) { var m = treeToMap(j.map, name); if (m) { pendingMap = m; nodes = Object.keys(m.nodes).length; okMap = true; mapMode = 'ai'; } }
        if (j.infographic) { infoData = j.infographic; okInfo = true; infoMode = 'ai'; }
        else { infoData = localInfo(j.map || null, text, name); okInfo = true; usedLocal = true; infoMode = 'local'; }
      } else {
        infoData = localInfo(null, text, name); okInfo = true; usedLocal = true; infoMode = 'local'; mapMode = 'none';
        var lt = localTree(text, name), lm = lt ? treeToMap(lt, name) : null;
        if (lm) { pendingMap = lm; nodes = Object.keys(lm.nodes).length; okMap = true; usedLocalMap = true; mapMode = 'local'; }
      }
      if (!okMap) {
        var lt2 = localTree(text, name), lm2 = lt2 ? treeToMap(lt2, name) : null;
        if (lm2) { pendingMap = lm2; nodes = Object.keys(lm2.nodes).length; okMap = true; usedLocalMap = true; mapMode = 'local'; }
      }
      if (okMap) { destroyMap(); buildMap(); } else { destroyMap(); }
      renderInfo();
      finishBusy();
      if (shell.filter === 'convert') shell.filter = shell.tab === 'map' ? 'map' : 'info';
      paintModes(); renderMenu(); applyView();
      if (!okMap) { var me = el('mapEmpty'); if (me) { me.textContent = T('mapFail'); me.hidden = false; } }
      if (okMap || okInfo) {
        var parts = [];
        if (okMap) parts.push(T('mapDone') + ': ' + nodes + ' ' + T('nodesW') + (usedLocalMap ? ' (' + T('localNote') + ')' : ''));
        if (okInfo) parts.push(T('infoDone') + (usedLocal ? ' (' + T('localNote') + ')' : ''));
        toast(T('ok') + (parts.length ? ': ' + parts.join(' · ') : ''));
        var pb = el('pasteBox'); if (pb && window.innerWidth < 700) pb.rows = 2;
      } else {
        finishBusy();
        toast(T('bad') + (err && err.message ? ' [' + err.message + ']' : ''));
      }
    }, function (j) {
      if (mySeq !== convSeq) return;
      var m2 = j.map ? treeToMap(j.map, name) : null, got = false;
      var n2 = 0;
      if (m2) { pendingMap = m2; n2 = Object.keys(m2.nodes).length; mapMode = 'ai'; got = true; }
      if (j.infographic) { infoData = j.infographic; infoMode = 'ai'; got = true; }
      else if (m2) { infoData = localInfo(j.map, text, name); infoMode = 'local'; }
      if (!got) return;
      destroyMap(); buildMap(); renderInfo();
      paintModes(); renderMenu(); applyView();
      toast(T('ok') + ': ' + T('mapDone') + ': ' + n2 + ' ' + T('nodesW') + ' · ' + T('infoDone') + ' (' + T('modeAi') + ')');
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
      if (a === 'sec') { if ((v === 'map' || v === 'info') && shell.tab !== v) shell.tab = v; shell.filter = (shell.filter === v ? null : v); shell.open = null; openMenu(null); }
      else if (a === 'all') { shell.filter = null; shell.open = null; openMenu(null); }
      else if (a === 'tog') shell.open = (shell.open === v ? null : v);
      else if (a === 'lang') { setLang(v); shell.open = null; openMenu(null); }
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
    var sBtn = el('btnSearch'), sRow = el('srow');
    if (sRow) sRow.hidden = false;
    function setSearch(open) {
      if (!sRow || !sBtn) return;
      sRow.hidden = !open;
      sBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) setTimeout(function () { q.focus(); }, 30);
    }
    if (sBtn && sRow) sBtn.addEventListener('click', function () { setSearch(sRow.hidden); });
    q.addEventListener('keydown', function (e) { if (e.key === 'Escape') { q.blur(); setSearch(false); } });
    q.addEventListener('input', function () {
      shell.q = q.value.trim(); el('qClear').hidden = !shell.q; applyView();
    });
    el('qClear').addEventListener('click', function () { q.value = ''; shell.q = ''; el('qClear').hidden = true; applyView(); q.focus(); });
    var fi = el('mmFile');
    if (fi) fi.addEventListener('change', function () {
      var f = fi.files && fi.files[0];
      if (f) readFile(f);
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
    var pr = el('palRow');
    if (pr) {
      pr.addEventListener('click', function (e) {
        var t = e.target, b = null;
        while (t && t !== pr) { if (t.getAttribute && t.getAttribute('data-p') !== null) { b = t; break; } t = t.parentNode; }
        if (b) { e.preventDefault(); setPal(parseInt(b.getAttribute('data-p'), 10) || 0); }
      });
      pr.addEventListener('input', function (e) {
        var t = e.target; if (!t || !t.id) return;
        if (t.id === 'palL') setTone(t.value); else if (t.id === 'palHue') setHue(t.value);
      });
    }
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
    mapMode = 'none'; infoMode = 'none';
    destroyMap();
    paintModes();
    renderInfo();
    applyView();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) { navigator.serviceWorker.register('sw.js')['catch'](function () { /* offline only */ }); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
