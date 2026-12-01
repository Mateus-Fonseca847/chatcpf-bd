/* Editor de DER do projeto ChatCPF.
   Sem bibliotecas externas. Funciona abrindo o index.html direto no navegador. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var W = 240, HEAD = 42, ROW = 26, PAD = 16;      // medidas fixas da caixa (iguais ao CSS)
  var WORLD_W = 2400, WORLD_H = 1600;
  var PALETTE = ['#2563eb', '#7c3aed', '#059669', '#0891b2', '#ea580c', '#db2777',
                 '#dc2626', '#ca8a04', '#4d7c0f', '#0d9488', '#c026d3', '#4f46e5'];
  var CARDS = ['1', '0..1', 'N', '0..N', '1..N'];
  var CARD_TXT = { '1': 'exatamente 1', '0..1': '0 ou 1', 'N': 'vários (N)', '0..N': '0 ou vários', '1..N': '1 ou vários' };
  var STORE = 'chatcpf-der-v1';
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(s) { return document.querySelector(s); }
  var world = $('#world'), links = $('#links'), sizer = $('#sizer'), scroller = $('#scroller');
  var panel = $('#panel'), banner = $('#banner'), toastEl = $('#toast'), statusEl = $('#status');

  var state, sel = null, zoom = 1, connectMode = false, pending = null;
  var els = {};            // id da entidade -> elemento
  var undoSnap = null;

  /* ---------- Utilidades ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function snap10(v) { return Math.round(v / 10) * 10; }
  function svg(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function uid(p) { state.seq += 1; return p + state.seq; }
  function ent(id) { for (var i = 0; i < state.entities.length; i++) if (state.entities[i].id === id) return state.entities[i]; return null; }
  function relById(id) { for (var i = 0; i < state.rels.length; i++) if (state.rels[i].id === id) return state.rels[i]; return null; }
  function box(e) { return { x: e.x, y: e.y, w: W, h: HEAD + PAD + Math.max(1, e.attrs.length) * ROW }; }
  function center(b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  function edgePoint(b, t) {
    var c = center(b), dx = t.x - c.x, dy = t.y - c.y;
    if (!dx && !dy) return c;
    var s = Math.min((b.w / 2) / (Math.abs(dx) || 1e-9), (b.h / 2) / (Math.abs(dy) || 1e-9));
    return { x: c.x + dx * s, y: c.y + dy * s };
  }
  function toWorld(ev) {
    var r = world.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / zoom, y: (ev.clientY - r.top) / zoom };
  }

  /* ---------- Dados iniciais ---------- */
  function A(n, t, pk, fk) { return { n: n, t: t, pk: !!pk, fk: !!fk }; }
  function defaultState() {
    // Modelo final do projeto: 9 entidades e 15 ligações (uma para cada chave estrangeira).
    var ents = [
      { id: 'e7', name: "Entrega", color: '#db2777', x: 60, y: 40, attrs: [A("id", "INT", 1), A("id_mensagem", "INT", 0, 1), A("cpf_destinatario", "CHAR(11)", 0, 1), A("id_grupo", "INT", 0, 1)] },
      { id: 'e4', name: "Grupo", color: '#059669', x: 1560, y: 40, attrs: [A("id", "INT", 1), A("nome", "VARCHAR(80)"), A("cpf_criador", "CHAR(11)", 0, 1), A("data_criacao", "DATETIME"), A("situacao", "VARCHAR(10)")] },
      { id: 'e9', name: "Mensagem Excluída", color: '#ca8a04', x: 310, y: 430, attrs: [A("id_mensagem", "INT", 1, 1), A("cpf_usuario", "CHAR(11)", 1, 1), A("data_exclusao", "DATETIME")] },
      { id: 'e2', name: "Usuário", color: '#2563eb', x: 890, y: 430, attrs: [A("cpf", "CHAR(11)", 1), A("nome", "VARCHAR(100)"), A("email", "VARCHAR(120)"), A("senha_hash", "VARCHAR(255)"), A("data_cadastro", "DATETIME"), A("situacao", "VARCHAR(10)")] },
      { id: 'e8', name: "Denúncia", color: '#dc2626', x: 1360, y: 420, attrs: [A("id", "INT", 1), A("cpf_denunciante", "CHAR(11)", 0, 1), A("id_grupo", "INT", 0, 1), A("motivo", "VARCHAR(100)"), A("data_denuncia", "DATETIME"), A("cpf_denunciado", "CHAR(11)", 0, 1)] },
      { id: 'e5', name: "Mensagem", color: '#ea580c', x: 40, y: 830, attrs: [A("id", "INT", 1), A("texto", "TEXT"), A("data_envio", "DATETIME"), A("data_edicao", "DATETIME"), A("cpf_remetente", "CHAR(11)", 0, 1)] },
      { id: 'e6', name: "Amizade", color: '#0d9488', x: 690, y: 830, attrs: [A("cpf_solicitante", "CHAR(11)", 1, 1), A("cpf_solicitado", "CHAR(11)", 1, 1), A("data_amizade", "DATETIME")] },
      { id: 'e1', name: "Administrador", color: '#7c3aed', x: 1120, y: 830, attrs: [A("cpf_administrador", "CHAR(11)", 1, 1), A("cargo", "VARCHAR(60)")] },
      { id: 'e3', name: "Participação", color: '#0891b2', x: 1620, y: 850, attrs: [A("id_grupo", "INT", 1, 1), A("cpf_usuario", "CHAR(11)", 1, 1), A("data_entrada", "DATETIME")] }
    ];
    var rels = [
      { id: 'r10', a: 'e7', b: 'e4', ca: 'N', cb: '0..1', label: "recebe" },
      { id: 'r11', a: 'e7', b: 'e2', ca: 'N', cb: '0..1', label: "recebe" },
      { id: 'r12', a: 'e7', b: 'e5', ca: 'N', cb: '1', label: "gera" },
      { id: 'r13', a: 'e9', b: 'e2', ca: 'N', cb: '1', label: "exclui" },
      { id: 'r14', a: 'e9', b: 'e5', ca: '0..N', cb: '1', label: "é removida" },
      { id: 'r15', a: 'e2', b: 'e5', ca: '1', cb: 'N', label: "envia" },
      { id: 'r16', a: 'e2', b: 'e4', ca: '1', cb: 'N', label: "cria" },
      { id: 'r17', a: 'e4', b: 'e8', ca: '1', cb: 'N', label: "recebe" },
      { id: 'r18', a: 'e2', b: 'e8', ca: '1', cb: 'N', label: "denuncia" },
      { id: 'r19', a: 'e2', b: 'e8', ca: '1', cb: 'N', label: "sofre" },
      { id: 'r20', a: 'e4', b: 'e3', ca: '1', cb: 'N', label: "reúne" },
      { id: 'r21', a: 'e2', b: 'e3', ca: '1', cb: 'N', label: "participa" },
      { id: 'r22', a: 'e2', b: 'e1', ca: '1', cb: '0..1', label: "é" },
      { id: 'r23', a: 'e2', b: 'e6', ca: '1', cb: 'N', label: "solicita" },
      { id: 'r24', a: 'e2', b: 'e6', ca: '1', cb: 'N', label: "aceita" }
    ];
    return { seq: 40, entities: ents, rels: rels };
  }

  function normalize(o) {
    if (!o || !Array.isArray(o.entities) || !Array.isArray(o.rels)) return null;
    var ids = {}, seq = +o.seq || 0, i;
    var out = { seq: 0, entities: [], rels: [] };
    for (i = 0; i < o.entities.length; i++) {
      var e = o.entities[i];
      if (!e || typeof e.id !== 'string' || typeof e.x !== 'number' || typeof e.y !== 'number') return null;
      var attrs = Array.isArray(e.attrs) ? e.attrs : [];
      out.entities.push({
        id: e.id, name: String(e.name || ''), color: /^#[0-9a-fA-F]{6}$/.test(e.color) ? e.color : PALETTE[0],
        x: clamp(e.x, 0, WORLD_W - W), y: clamp(e.y, 0, WORLD_H - 100),
        attrs: attrs.map(function (a) { return { n: String(a.n || ''), t: String(a.t || ''), pk: !!a.pk, fk: !!a.fk }; })
      });
      ids[e.id] = true;
      var m = /(\d+)$/.exec(e.id); if (m) seq = Math.max(seq, +m[1]);
    }
    for (i = 0; i < o.rels.length; i++) {
      var r = o.rels[i];
      if (!r || !ids[r.a] || !ids[r.b]) continue;
      out.rels.push({
        id: String(r.id || ('r' + (++seq))), a: r.a, b: r.b,
        ca: CARDS.indexOf(r.ca) >= 0 ? r.ca : '1', cb: CARDS.indexOf(r.cb) >= 0 ? r.cb : 'N',
        label: String(r.label || '')
      });
      var m2 = /(\d+)$/.exec(String(r.id)); if (m2) seq = Math.max(seq, +m2[1]);
    }
    out.seq = seq;
    return out;
  }

  /* ---------- Salvar e desfazer ---------- */
  var saveT;
  function queueSave() {
    clearTimeout(saveT);
    saveT = setTimeout(save, 300);
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
      var d = new Date();
      statusEl.textContent = 'Salvo ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    } catch (e) {
      statusEl.textContent = 'Sem salvamento automático';
    }
  }
  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) { var n = normalize(JSON.parse(raw)); if (n) return n; }
    } catch (e) { /* usa o exemplo */ }
    return defaultState();
  }
  function snapshot() { undoSnap = JSON.stringify(state); }
  function undo() {
    if (!undoSnap) return;
    state = JSON.parse(undoSnap);
    undoSnap = null; sel = null; pending = null;
    rebuildAll(false);
    queueSave();
  }

  /* ---------- Avisos ---------- */
  var toastT;
  function hideToast() { toastEl.classList.remove('show'); }
  function toast(msg, label, fn) {
    toastEl.innerHTML = '';
    var s = document.createElement('span'); s.textContent = msg; toastEl.appendChild(s);
    if (label) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.addEventListener('click', function () { fn(); hideToast(); });
      toastEl.appendChild(b);
    }
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(hideToast, label ? 6500 : 3400);
  }

  /* ---------- Entidades ---------- */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function attrHtml(a) {
    var k = '';
    if (a.pk) k += '<span class="key">PK</span>';
    if (a.fk) k += '<span class="key fk">FK</span>';
    return '<div class="attr' + (a.pk ? ' is-pk' : '') + '">' + k + '<span class="n">' + esc(a.n) + '</span><span class="t">' + esc(a.t) + '</span></div>';
  }

  function entityEl(e, order) {
    var el = els[e.id];
    if (!el) {
      el = document.createElement('div');
      el.className = 'entity enter';
      el.addEventListener('animationend', function (ev) { if (ev.animationName === 'pop') el.classList.remove('enter'); });
      el.dataset.id = e.id;
      el.style.setProperty('--i', order || 0);
      el.innerHTML = '<div class="e-head"><span class="dot"></span><span class="e-name"></span></div><div class="e-body"></div>' +
        '<button class="handle" type="button" aria-label="Arraste até outra entidade para ligar" title="Arraste até outra entidade para ligar">' + ICON + '</button>';
      world.appendChild(el);
      els[e.id] = el;
    }
    el.style.setProperty('--c', e.color);
    el.style.left = e.x + 'px';
    el.style.top = e.y + 'px';
    el.querySelector('.e-name').textContent = e.name || 'Sem nome';
    el.querySelector('.e-body').innerHTML = e.attrs.length
      ? e.attrs.map(attrHtml).join('')
      : '<div class="attr empty">sem atributos</div>';
    el.classList.toggle('selected', !!(sel && sel.type === 'e' && sel.id === e.id));
    el.classList.toggle('pending', pending === e.id);
    return el;
  }

  function rebuildAll(animate) {
    Object.keys(els).forEach(function (id) { els[id].remove(); });
    els = {};
    state.entities.forEach(function (e, i) { entityEl(e, animate === false ? 0 : i); });
    renderLinks();
    renderPanel();
    updateBanner();
  }

  /* ---------- Ligações ---------- */
  function geometry(rel, idx, n) {
    var a = ent(rel.a), b = ent(rel.b);
    if (!a || !b) return null;
    var bA = box(a), bB = box(b), cA = center(bA), cB = center(bB);
    var p = a.id < b.id ? cA : cB, q = a.id < b.id ? cB : cA;
    var dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
    var nx = -dy / len, ny = dx / len, off = (idx - (n - 1) / 2) * 110;
    var C = { x: (cA.x + cB.x) / 2 + nx * off, y: (cA.y + cB.y) / 2 + ny * off };
    var pA = edgePoint(bA, C), pB = edgePoint(bB, C);
    function qp(t) {
      var u = 1 - t;
      return { x: u * u * pA.x + 2 * u * t * C.x + t * t * pB.x, y: u * u * pA.y + 2 * u * t * C.y + t * t * pB.y };
    }
    function side(t) {
      var u = 1 - t, p0 = qp(t);
      var tx = 2 * u * (C.x - pA.x) + 2 * t * (pB.x - C.x), ty = 2 * u * (C.y - pA.y) + 2 * t * (pB.y - C.y);
      var l = Math.hypot(tx, ty) || 1;
      return { x: p0.x + (-ty / l) * 15, y: p0.y + (tx / l) * 15 };
    }
    return { a: a, b: b, pA: pA, pB: pB, C: C, mid: qp(0.5), endA: side(0.1), endB: side(0.9) };
  }

  function groupIndex() {
    var groups = {};
    state.rels.forEach(function (r) {
      var k = [r.a, r.b].sort().join('|');
      (groups[k] = groups[k] || []).push(r);
    });
    return groups;
  }

  function renderLinks(newId) {
    links.innerHTML = '';
    var defs = svg('defs', {});
    links.appendChild(defs);
    var groups = groupIndex();

    state.rels.forEach(function (r) {
      var list = groups[[r.a, r.b].sort().join('|')];
      var g = geometry(r, list.indexOf(r), list.length);
      if (!g) return;
      var isSel = !!(sel && sel.type === 'r' && sel.id === r.id);

      var gid = 'grad-' + r.id;
      var grad = svg('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: g.pA.x, y1: g.pA.y, x2: g.pB.x, y2: g.pB.y });
      grad.appendChild(svg('stop', { offset: '0', 'stop-color': g.a.color }));
      grad.appendChild(svg('stop', { offset: '1', 'stop-color': g.b.color }));
      defs.appendChild(grad);

      var d = 'M' + g.pA.x + ' ' + g.pA.y + ' Q' + g.C.x + ' ' + g.C.y + ' ' + g.pB.x + ' ' + g.pB.y;
      var grp = svg('g', { 'class': 'rel' + (isSel ? ' sel' : ''), 'data-id': r.id });
      grp.appendChild(svg('path', { 'class': 'hit', d: d }));
      var line = svg('path', { 'class': 'line', d: d, stroke: 'url(#' + gid + ')' });
      grp.appendChild(line);

      var ta = svg('text', { 'class': 'card', x: g.endA.x, y: g.endA.y }); ta.textContent = r.ca;
      var tb = svg('text', { 'class': 'card', x: g.endB.x, y: g.endB.y }); tb.textContent = r.cb;
      grp.appendChild(ta); grp.appendChild(tb);

      if (r.label) {
        var pill = svg('g', { 'class': 'pill' });
        var rect = svg('rect', { rx: 12, ry: 12, height: 24, y: -12 });
        var txt = svg('text', {}); txt.textContent = r.label;
        pill.appendChild(rect); pill.appendChild(txt);
        pill.setAttribute('transform', 'translate(' + g.mid.x + ' ' + g.mid.y + ')');
        grp.appendChild(pill);
        links.appendChild(grp);
        var w = txt.getComputedTextLength() + 24;
        rect.setAttribute('width', w); rect.setAttribute('x', -w / 2);
      } else {
        links.appendChild(grp);
      }

      grp.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        select({ type: 'r', id: r.id });
      });

      if (r.id === newId && !REDUCED) {
        var L = line.getTotalLength();
        line.style.strokeDasharray = L + ' ' + L;
        line.style.strokeDashoffset = L;
        line.getBoundingClientRect();
        line.style.transition = 'stroke-dashoffset .7s ease';
        line.style.strokeDashoffset = 0;
        setTimeout(function () { line.style.strokeDasharray = ''; line.style.strokeDashoffset = ''; line.style.transition = ''; }, 800);
      }
    });
  }

  var linksQueued = false;
  function queueLinks() {
    if (linksQueued) return;
    linksQueued = true;
    requestAnimationFrame(function () { linksQueued = false; renderLinks(); });
  }

  function addRel(aId, bId) {
    snapshot();
    var r = { id: uid('r'), a: aId, b: bId, ca: '1', cb: 'N', label: '' };
    state.rels.push(r);
    select({ type: 'r', id: r.id }, r.id);
    toast('Ligação criada. Ajuste o nome e as cardinalidades ao lado.', 'Desfazer', undo);
    queueSave();
  }

  /* ---------- Seleção ---------- */
  function select(s, newId) {
    sel = s;
    Object.keys(els).forEach(function (id) {
      els[id].classList.toggle('selected', !!(sel && sel.type === 'e' && sel.id === id));
    });
    renderLinks(newId);
    renderPanel();
  }

  /* ---------- Modo ligar ---------- */
  function updateBanner() {
    var on = connectMode || pending;
    document.body.classList.toggle('connect-mode', connectMode);
    $('#btnLink').setAttribute('aria-pressed', connectMode ? 'true' : 'false');
    if (!on) { banner.hidden = true; return; }
    var src = pending ? ent(pending) : null;
    banner.textContent = src
      ? 'Origem: ' + (src.name || 'Sem nome') + '. Clique na entidade de destino.'
      : 'Modo ligar: arraste de uma entidade até outra, ou clique em duas em sequência.';
    banner.hidden = false;
  }
  function setPending(id) {
    pending = (pending === id) ? null : id;
    Object.keys(els).forEach(function (k) { els[k].classList.toggle('pending', pending === k); });
    updateBanner();
  }
  function setConnectMode(on) {
    connectMode = on;
    if (!on) setPending(null);
    updateBanner();
  }
  function shake(el) {
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    setTimeout(function () { el.classList.remove('shake'); }, 450);
  }

  /* ---------- Arrastar e ligar ---------- */
  world.addEventListener('pointerdown', function (ev) {
    if (ev.button !== undefined && ev.button !== 0) return;
    var el = ev.target.closest('.entity');
    if (!el) return;
    var e = ent(el.dataset.id);
    if (!e) return;
    ev.preventDefault();
    var handle = ev.target.closest('.handle');
    if (pending && pending !== e.id) {
      var from = pending; setPending(null); addRel(from, e.id); return;
    }
    if (handle) { startLink(e, ev); return; }
    if (connectMode) { startLink(e, ev); return; }
    startDrag(e, ev);
  });

  scroller.addEventListener('pointerdown', function (ev) {
    if (ev.target.closest('.entity') || ev.target.closest('.rel')) return;
    if (pending) setPending(null);
    if (sel) select(null);
  });

  function startDrag(e, ev) {
    var el = els[e.id], p = toWorld(ev);
    var ox = p.x - e.x, oy = p.y - e.y, moved = false, sx = ev.clientX, sy = ev.clientY;
    if (!(sel && sel.type === 'e' && sel.id === e.id)) select({ type: 'e', id: e.id });
    function mv(m) {
      if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 4) return;
      if (!moved) { moved = true; snapshot(); el.classList.add('dragging'); }
      var q = toWorld(m);
      e.x = clamp(snap10(q.x - ox), 0, WORLD_W - W);
      e.y = clamp(snap10(q.y - oy), 0, WORLD_H - box(e).h);
      el.style.left = e.x + 'px'; el.style.top = e.y + 'px';
      queueLinks();
    }
    function up() {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      if (moved) queueSave();
    }
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function entityAt(x, y) {
    var t = document.elementFromPoint(x, y);
    return t && t.closest ? t.closest('.entity') : null;
  }

  function startLink(src, ev) {
    var path = svg('path', { 'class': 'temp' });
    links.appendChild(path);
    var srcEl = els[src.id], sx = ev.clientX, sy = ev.clientY, moved = false, target = null;
    srcEl.classList.add('linking');
    function mv(m) {
      if (Math.hypot(m.clientX - sx, m.clientY - sy) > 4) moved = true;
      var p = toWorld(m), a = edgePoint(box(src), p);
      path.setAttribute('d', 'M' + a.x + ' ' + a.y + ' L' + p.x + ' ' + p.y);
      var t = entityAt(m.clientX, m.clientY);
      if (target && target !== t) target.classList.remove('drop');
      target = (t && t !== srcEl) ? t : null;
      if (target) target.classList.add('drop');
    }
    function up(m) {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      path.remove();
      srcEl.classList.remove('linking');
      if (target) target.classList.remove('drop');
      var t = entityAt(m.clientX, m.clientY);
      if (t && t !== srcEl) addRel(src.id, t.dataset.id);
      else if (t === srcEl && !moved) setPending(src.id);
      else if (t === srcEl) { shake(srcEl); toast('Escolha outra entidade para completar a ligação.'); }
      else toast('Solte sobre outra entidade para criar a ligação.');
    }
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  /* ---------- Criar e apagar ---------- */
  function addEntity() {
    snapshot();
    var cx = (scroller.scrollLeft + scroller.clientWidth / 2) / zoom - W / 2;
    var cy = (scroller.scrollTop + scroller.clientHeight / 2) / zoom - 70;
    var e = {
      id: uid('e'), name: 'Nova entidade',
      color: PALETTE[state.entities.length % PALETTE.length],
      x: clamp(snap10(cx), 0, WORLD_W - W), y: clamp(snap10(cy), 0, WORLD_H - 200),
      attrs: [A('id', 'INT', 1)]
    };
    state.entities.push(e);
    entityEl(e, 0);
    select({ type: 'e', id: e.id });
    var inp = $('#p-name'); if (inp) { inp.focus(); inp.select(); }
    queueSave();
  }
  function deleteEntity(id) {
    snapshot();
    state.entities = state.entities.filter(function (e) { return e.id !== id; });
    state.rels = state.rels.filter(function (r) { return r.a !== id && r.b !== id; });
    if (els[id]) { els[id].remove(); delete els[id]; }
    if (pending === id) pending = null;
    select(null); updateBanner();
    toast('Entidade excluída.', 'Desfazer', undo);
    queueSave();
  }
  function deleteRel(id) {
    snapshot();
    state.rels = state.rels.filter(function (r) { return r.id !== id; });
    select(null);
    toast('Ligação excluída.', 'Desfazer', undo);
    queueSave();
  }

  /* ---------- Painel ---------- */
  function opts(v) {
    return CARDS.map(function (c) { return '<option value="' + c + '"' + (c === v ? ' selected' : '') + '>' + c + '</option>'; }).join('');
  }
  function reading(r) {
    var a = ent(r.a), b = ent(r.b);
    return 'Leitura: cada ' + esc(b.name) + ' se liga a ' + CARD_TXT[r.ca] + ' ' + esc(a.name) +
           ', e cada ' + esc(a.name) + ' se liga a ' + CARD_TXT[r.cb] + ' ' + esc(b.name) + '.';
  }

  function helpHtml() {
    return '<div class="p-sec help">' +
      '<h2>Cardinalidade</h2><p class="muted">Quantas vezes um lado se liga ao outro.</p>' +
      '<dl class="card-legend"><dt>1</dt><dd>exatamente um</dd><dt>0..1</dt><dd>nenhum ou um</dd><dt>N</dt><dd>vários</dd><dt>0..N</dt><dd>nenhum ou vários</dd><dt>1..N</dt><dd>um ou vários</dd></dl>' +
      '<h3>Termos</h3><dl>' +
      '<dt>Entidade</dt><dd>Algo sobre o que o sistema guarda dados. Vira uma tabela.</dd>' +
      '<dt>Atributo</dt><dd>Uma característica da entidade, como nome ou data. Vira uma coluna.</dd>' +
      '<dt>PK (chave primária)</dt><dd>Coluna que identifica cada linha de forma única.</dd>' +
      '<dt>FK (chave estrangeira)</dt><dd>Coluna que aponta para a chave primária de outra tabela.</dd></dl>' +
      '<p class="note">As entidades e os atributos que aparecem aqui são só um ponto de partida. Revise, mude e decida as ligações por conta própria. As decisões do modelo são suas.</p></div>';
  }

  function entityPanel(e) {
    var rows = e.attrs.map(function (a, i) {
      return '<div class="arow" data-i="' + i + '" style="--c:' + e.color + '">' +
        '<input class="a-name" value="' + esc(a.n) + '" aria-label="Nome do atributo">' +
        '<input class="a-type" value="' + esc(a.t) + '" aria-label="Tipo do atributo">' +
        '<button type="button" class="tg' + (a.pk ? ' on' : '') + '" data-act="pk" data-i="' + i + '" aria-pressed="' + (a.pk ? 'true' : 'false') + '" title="Chave primária: identifica cada linha de forma única">PK</button>' +
        '<button type="button" class="tg' + (a.fk ? ' on' : '') + '" data-act="fk" data-i="' + i + '" aria-pressed="' + (a.fk ? 'true' : 'false') + '" title="Chave estrangeira: aponta para a chave primária de outra tabela">FK</button>' +
        '<button type="button" class="x" data-act="del-attr" data-i="' + i + '" aria-label="Remover atributo">×</button></div>';
    }).join('');

    var sw = PALETTE.map(function (c) {
      return '<button type="button" class="sw' + (c === e.color ? ' on' : '') + '" data-act="color" data-color="' + c + '" style="--c:' + c + '" aria-label="Cor ' + c + '"></button>';
    }).join('');

    var mine = state.rels.filter(function (r) { return r.a === e.id || r.b === e.id; });
    var list = mine.length ? mine.map(function (r) {
      var o = ent(r.a === e.id ? r.b : r.a);
      return '<li><button type="button" class="lnk" data-act="goto-rel" data-id="' + r.id + '" style="--c:' + o.color + '"><span class="d"></span>' +
        esc(r.label || 'sem nome') + ' com ' + esc(o.name) + '</button></li>';
    }).join('') : '<li class="muted">Nenhuma ligação ainda. Arraste a bolinha da entidade até outra.</li>';

    return '<div class="p-sec"><h2>Entidade</h2>' +
      '<label class="fld">Nome<input id="p-name" value="' + esc(e.name) + '" maxlength="40"></label>' +
      '<div class="fld">Cor<div class="swatches">' + sw + '</div></div>' +
      '<div class="fld">Atributos (nome, tipo, PK, FK)<div class="arows">' + rows + '</div>' +
      '<button type="button" class="btn ghost" data-act="add-attr">+ Atributo</button></div>' +
      '<div class="fld">Ligações<ul class="rel-list">' + list + '</ul></div>' +
      '<div class="row-btns"><button type="button" class="btn danger" data-act="del-ent">Excluir entidade</button></div></div>';
  }

  function relPanel(r) {
    var a = ent(r.a), b = ent(r.b);
    return '<div class="p-sec"><h2>Ligação</h2>' +
      '<div class="ends"><button type="button" class="chip" data-act="goto-ent" data-id="' + a.id + '" style="--c:' + a.color + '">' + esc(a.name) + '</button>' +
      '<span class="arrow" aria-hidden="true">↔</span>' +
      '<button type="button" class="chip" data-act="goto-ent" data-id="' + b.id + '" style="--c:' + b.color + '">' + esc(b.name) + '</button></div>' +
      '<label class="fld">Nome da ligação (um verbo)<input id="p-label" value="' + esc(r.label) + '" placeholder="Ex.: envia, participa, cria" maxlength="40"></label>' +
      '<div class="two"><label class="fld">Lado de ' + esc(a.name) + '<select id="p-ca">' + opts(r.ca) + '</select></label>' +
      '<label class="fld">Lado de ' + esc(b.name) + '<select id="p-cb">' + opts(r.cb) + '</select></label></div>' +
      '<p class="reading" id="p-read">' + reading(r) + '</p>' +
      '<div class="row-btns"><button type="button" class="btn ghost" data-act="swap-rel">Inverter sentido</button>' +
      '<button type="button" class="btn danger" data-act="del-rel">Excluir ligação</button></div></div>';
  }

  function renderPanel() {
    var h;
    if (!sel) h = helpHtml();
    else if (sel.type === 'e') {
      var e = ent(sel.id);
      if (!e) { sel = null; return renderPanel(); }
      h = entityPanel(e);
    } else {
      var r = relById(sel.id);
      if (!r || !ent(r.a) || !ent(r.b)) { sel = null; return renderPanel(); }
      h = relPanel(r);
    }
    panel.innerHTML = h;
  }

  panel.addEventListener('input', function (ev) {
    var t = ev.target, e, r;
    if (!sel) return;
    if (t.id === 'p-name') {
      e = ent(sel.id); e.name = t.value; entityEl(e); queueSave();
    } else if (t.classList.contains('a-name') || t.classList.contains('a-type')) {
      e = ent(sel.id);
      var i = +t.closest('.arow').dataset.i;
      if (t.classList.contains('a-name')) e.attrs[i].n = t.value; else e.attrs[i].t = t.value;
      entityEl(e); queueSave();
    } else if (t.id === 'p-label') {
      r = relById(sel.id); r.label = t.value; queueLinks(); queueSave();
    }
  });

  panel.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!sel || sel.type !== 'r') return;
    var r = relById(sel.id);
    if (t.id === 'p-ca') r.ca = t.value;
    else if (t.id === 'p-cb') r.cb = t.value;
    else return;
    var p = $('#p-read'); if (p) p.innerHTML = reading(r);
    queueLinks(); queueSave();
  });

  panel.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act, e = sel && sel.type === 'e' ? ent(sel.id) : null, i = +b.dataset.i;
    if (act === 'add-attr' && e) {
      snapshot();
      e.attrs.push(A('novo_atributo', 'VARCHAR(50)'));
      entityEl(e); renderLinks(); renderPanel();
      var rowsIn = panel.querySelectorAll('.a-name');
      var last = rowsIn[rowsIn.length - 1]; if (last) { last.focus(); last.select(); }
      queueSave();
    } else if ((act === 'pk' || act === 'fk') && e) {
      e.attrs[i][act] = !e.attrs[i][act];
      entityEl(e); renderPanel(); queueSave();
    } else if (act === 'del-attr' && e) {
      snapshot();
      e.attrs.splice(i, 1);
      entityEl(e); renderLinks(); renderPanel(); queueSave();
    } else if (act === 'color' && e) {
      e.color = b.dataset.color;
      entityEl(e); renderLinks(); renderPanel(); queueSave();
    } else if (act === 'del-ent' && e) {
      deleteEntity(e.id);
    } else if (act === 'goto-rel') {
      select({ type: 'r', id: b.dataset.id });
    } else if (act === 'goto-ent') {
      select({ type: 'e', id: b.dataset.id });
    } else if (act === 'swap-rel' && sel && sel.type === 'r') {
      var r = relById(sel.id);
      snapshot();
      var t = r.a; r.a = r.b; r.b = t;
      t = r.ca; r.ca = r.cb; r.cb = t;
      renderLinks(); renderPanel(); queueSave();
    } else if (act === 'del-rel' && sel && sel.type === 'r') {
      deleteRel(sel.id);
    }
  });

  /* ---------- Zoom e layout ---------- */
  function setZoom(z) {
    zoom = Math.round(clamp(z, 0.3, 1.6) * 100) / 100;
    world.style.transform = 'scale(' + zoom + ')';
    sizer.style.width = WORLD_W * zoom + 'px';
    sizer.style.height = WORLD_H * zoom + 'px';
    var pct = Math.round(zoom * 100) + '%';
    $('#zVal').textContent = pct;
    $('#fsVal').textContent = pct;
  }

  /* ---------- Tela cheia ---------- */
  // Usa a tela cheia do navegador. Se ela for bloqueada, o editor ocupa a janela inteira.
  var fsNative = false;
  function inFs() { return document.body.classList.contains('fs'); }
  function refit() { setTimeout(fit, 60); }
  function enterFs() {
    document.body.classList.add('fs');
    fsNative = false;
    var root = document.documentElement;
    if (root.requestFullscreen) {
      root.requestFullscreen().then(function () { fsNative = true; refit(); }, function () { refit(); });
    }
    refit();
  }
  function exitFs() {
    document.body.classList.remove('fs');
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
    fsNative = false;
    refit();
  }
  function toggleFs() { if (inFs()) exitFs(); else enterFs(); }
  document.addEventListener('fullscreenchange', function () {
    if (!document.fullscreenElement && inFs() && fsNative) { document.body.classList.remove('fs'); fsNative = false; }
    refit();
  });
  function bounds() {
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    state.entities.forEach(function (e) {
      var b = box(e);
      minX = Math.min(minX, b.x); minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w); maxY = Math.max(maxY, b.y + b.h);
    });
    if (minX > maxX) { minX = 0; minY = 0; maxX = 800; maxY = 500; }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }
  function fit() {
    var b = bounds(), bw = b.maxX - b.minX + 80, bh = b.maxY - b.minY + 80;
    setZoom(Math.min(1, (scroller.clientWidth - 20) / bw, (scroller.clientHeight - 20) / bh));
    scroller.scrollLeft = Math.max(0, (b.minX - 40) * zoom);
    scroller.scrollTop = Math.max(0, (b.minY - 40) * zoom);
  }

  function organize() {
    snapshot();
    var cols = 4, gapX = 110, gapY = 70, i, rowH = [], target = {};
    state.entities.forEach(function (e, k) {
      var r = Math.floor(k / cols);
      rowH[r] = Math.max(rowH[r] || 0, box(e).h);
    });
    var y = 50, rowY = [];
    for (i = 0; i < rowH.length; i++) { rowY[i] = y; y += rowH[i] + gapY; }
    state.entities.forEach(function (e, k) {
      target[e.id] = { x: 50 + (k % cols) * (W + gapX), y: rowY[Math.floor(k / cols)] };
    });
    var from = {}; state.entities.forEach(function (e) { from[e.id] = { x: e.x, y: e.y }; });
    var dur = REDUCED ? 1 : 650, t0 = performance.now();
    function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function tick(now) {
      var k = ease(Math.min(1, (now - t0) / dur));
      state.entities.forEach(function (e) {
        e.x = from[e.id].x + (target[e.id].x - from[e.id].x) * k;
        e.y = from[e.id].y + (target[e.id].y - from[e.id].y) * k;
        els[e.id].style.left = e.x + 'px'; els[e.id].style.top = e.y + 'px';
      });
      renderLinks();
      if (k < 1) requestAnimationFrame(tick);
      else { queueSave(); fit(); toast('Entidades organizadas.', 'Desfazer', undo); }
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Exportar PNG ---------- */
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mixWhite(h, amt) {
    var c = hexRgb(h);
    return 'rgb(' + c.map(function (v) { return Math.round(v * (1 - amt) + 255 * amt); }).join(',') + ')';
  }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fitText(ctx, s, maxW) {
    if (ctx.measureText(s).width <= maxW) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }
  var FONT = '"Segoe UI", system-ui, Arial, sans-serif', MONO = 'Consolas, "Courier New", monospace';

  function drawEntity(ctx, e) {
    var b = box(e), c = e.color;
    ctx.save();
    ctx.shadowColor = rgba(c, .35); ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fillStyle = mixWhite(c, .93); ctx.fill();
    ctx.restore();
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.lineWidth = 2; ctx.strokeStyle = c; ctx.stroke();
    ctx.save(); rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.clip();
    ctx.fillStyle = c; ctx.fillRect(b.x, b.y, b.w, HEAD); ctx.restore();

    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(b.x + 18.5, b.y + HEAD / 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 16px ' + FONT;
    ctx.fillText(fitText(ctx, e.name || 'Sem nome', b.w - 50), b.x + 32, b.y + HEAD / 2 + 1);

    var y0 = b.y + HEAD + 8;
    if (!e.attrs.length) {
      ctx.fillStyle = '#6b7280'; ctx.font = 'italic 13px ' + FONT;
      ctx.fillText('sem atributos', b.x + 14, y0 + ROW / 2);
    }
    e.attrs.forEach(function (a, i) {
      var yc = y0 + i * ROW + ROW / 2, x = b.x + 14;
      ['pk', 'fk'].forEach(function (k) {
        if (!a[k]) return;
        ctx.font = '700 10px ' + MONO;
        rr(ctx, x, yc - 8, 23, 16, 5);
        if (k === 'pk') { ctx.fillStyle = c; ctx.fill(); ctx.fillStyle = '#fff'; }
        else { ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = c; ctx.stroke(); ctx.fillStyle = c; }
        ctx.textAlign = 'center'; ctx.fillText(k.toUpperCase(), x + 11.5, yc + 0.5); ctx.textAlign = 'left';
        x += 29;
      });
      ctx.font = (a.pk ? '700 ' : '400 ') + '13px ' + FONT;
      ctx.fillStyle = '#1f2937';
      var typeW = 0;
      ctx.font = '11px ' + MONO; typeW = ctx.measureText(a.t).width;
      ctx.font = (a.pk ? '700 ' : '400 ') + '13px ' + FONT;
      var nm = fitText(ctx, a.n, Math.max(30, b.x + b.w - 14 - typeW - 10 - x));
      ctx.fillText(nm, x, yc + 0.5);
      if (a.pk) { var w = ctx.measureText(nm).width; ctx.fillStyle = rgba(c, .6); ctx.fillRect(x, yc + 8, w, 1.5); }
      ctx.font = '11px ' + MONO; ctx.fillStyle = '#6b7280'; ctx.textAlign = 'right';
      ctx.fillText(a.t, b.x + b.w - 14, yc + 0.5); ctx.textAlign = 'left';
    });
  }

  function drawLinks(ctx) {
    var groups = groupIndex();
    state.rels.forEach(function (r) {
      var list = groups[[r.a, r.b].sort().join('|')];
      var g = geometry(r, list.indexOf(r), list.length);
      if (!g) return;
      var grad = ctx.createLinearGradient(g.pA.x, g.pA.y, g.pB.x, g.pB.y);
      grad.addColorStop(0, g.a.color); grad.addColorStop(1, g.b.color);
      ctx.beginPath(); ctx.moveTo(g.pA.x, g.pA.y); ctx.quadraticCurveTo(g.C.x, g.C.y, g.pB.x, g.pB.y);
      ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.strokeStyle = grad; ctx.stroke();

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.font = '700 13px ' + FONT;
      [[r.ca, g.endA], [r.cb, g.endB]].forEach(function (p) {
        ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.strokeText(p[0], p[1].x, p[1].y);
        ctx.fillStyle = '#111827'; ctx.fillText(p[0], p[1].x, p[1].y);
      });
      if (r.label) {
        ctx.font = '600 12px ' + FONT;
        var w = ctx.measureText(r.label).width + 24;
        rr(ctx, g.mid.x - w / 2, g.mid.y - 12, w, 24, 12);
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#d1d5db'; ctx.stroke();
        ctx.fillStyle = '#1f2937'; ctx.fillText(r.label, g.mid.x, g.mid.y + 0.5);
      }
    });
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
  }

  function exportPng() {
    if (!state.entities.length) { toast('Não há entidades para exportar.'); return; }
    var b = bounds(), pad = 110, S = 2;
    var w = b.maxX - b.minX + pad * 2, h = b.maxY - b.minY + pad * 2;
    var cv = document.createElement('canvas');
    cv.width = Math.round(w * S); cv.height = Math.round(h * S);
    var ctx = cv.getContext('2d');
    ctx.scale(S, S);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.translate(pad - b.minX, pad - b.minY);
    drawLinks(ctx);
    state.entities.forEach(function (e) { drawEntity(ctx, e); });
    cv.toBlob(function (blob) {
      if (!blob) { toast('Não foi possível gerar o PNG.'); return; }
      download(blob, 'diagrama-der.png');
      toast('PNG exportado. Renomeie para nome-sobrenome-diagrama.png.');
    }, 'image/png');
  }

  /* ---------- Arquivo JSON ---------- */
  function saveFile() {
    download(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), 'diagrama-chatcpf.json');
    toast('Arquivo salvo na pasta de downloads.');
  }
  function openFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var n = null;
      try { n = normalize(JSON.parse(fr.result)); } catch (e) { n = null; }
      if (!n) { toast('Arquivo inválido. Use um JSON salvo por este editor.'); return; }
      snapshot(); state = n; sel = null; pending = null;
      rebuildAll(true); fit(); queueSave();
      toast('Diagrama carregado.', 'Desfazer', undo);
    };
    fr.readAsText(file);
  }

  /* ---------- Botões e teclado ---------- */
  $('#btnAdd').addEventListener('click', addEntity);
  $('#btnLink').addEventListener('click', function () { setConnectMode(!connectMode); });
  $('#zIn').addEventListener('click', function () { setZoom(zoom + 0.1); });
  $('#zOut').addEventListener('click', function () { setZoom(zoom - 0.1); });
  $('#zFit').addEventListener('click', fit);
  $('#btnOrg').addEventListener('click', organize);
  $('#btnFs').addEventListener('click', toggleFs);
  $('#fsExit').addEventListener('click', exitFs);
  $('#fsIn').addEventListener('click', function () { setZoom(zoom + 0.1); });
  $('#fsOut').addEventListener('click', function () { setZoom(zoom - 0.1); });
  $('#fsFit').addEventListener('click', fit);
  $('#btnPng').addEventListener('click', exportPng);
  $('#btnSave').addEventListener('click', saveFile);
  $('#btnOpen').addEventListener('click', function () { $('#file').click(); });
  $('#file').addEventListener('change', function (ev) {
    var f = ev.target.files && ev.target.files[0];
    if (f) openFile(f);
    ev.target.value = '';
  });
  $('#btnReset').addEventListener('click', function () {
    snapshot(); state = defaultState(); sel = null; pending = null;
    rebuildAll(true); fit(); queueSave();
    toast('Modelo do projeto restaurado.', 'Desfazer', undo);
  });

  document.addEventListener('keydown', function (ev) {
    var tag = (ev.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (ev.key === 'Escape') {
      if (inFs() && !fsNative) { exitFs(); return; }
      if (pending) setPending(null); else if (connectMode) setConnectMode(false); else if (sel) select(null);
      if (typing) ev.target.blur();
      return;
    }
    if (typing) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    else if (ev.key === 'l' || ev.key === 'L') { setConnectMode(!connectMode); }
    else if (ev.key === 'f' || ev.key === 'F') { toggleFs(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel) {
      ev.preventDefault();
      if (sel.type === 'e') deleteEntity(sel.id); else deleteRel(sel.id);
    }
  });

  /* ---------- Início ---------- */
  state = load();
  setZoom(1);
  rebuildAll(true);
  fit();
  save();
})();
