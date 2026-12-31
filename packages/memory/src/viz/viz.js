'use strict';
/* Brain — Task Tree visualizer. Zero dependencies; reads /api/tree (live) or an embedded snapshot. */
(function () {
  const embedded = (typeof window !== 'undefined' && window.__BRAIN_VIZ_DATA__) || null;

  const CARD_W = 236, CARD_H = 88, GAP_Y = 20, COL_W = 292, ROW_H = CARD_H + GAP_Y;
  const STATUSES = ['open', 'active', 'done', 'blocked', 'dropped'];
  const SVGNS = 'http://www.w3.org/2000/svg';

  const el = {
    svg: document.getElementById('treeSvg'),
    viewport: document.getElementById('viewport'),
    edgeLayer: document.getElementById('edgeLayer'),
    relationLayer: document.getElementById('relationLayer'),
    nodeLayer: document.getElementById('nodeLayer'),
    goalChip: document.getElementById('goalChip'),
    search: document.getElementById('searchInput'),
    statusFilters: document.getElementById('statusFilters'),
    kindFilter: document.getElementById('kindFilter'),
    toggleRelations: document.getElementById('toggleRelations'),
    expandAll: document.getElementById('expandAll'),
    collapseAll: document.getElementById('collapseAll'),
    resetView: document.getElementById('resetView'),
    emptyState: document.getElementById('emptyState'),
    placeholder: document.getElementById('detailPlaceholder'),
    body: document.getElementById('detailBody'),
    sbFile: document.getElementById('sbFile'),
    sbStats: document.getElementById('sbStats'),
    sbByStatus: document.getElementById('sbByStatus'),
    sbLive: document.getElementById('sbLive'),
    sbLiveText: document.getElementById('sbLiveText'),
  };

  const state = {
    data: null,
    collapsed: new Set(),
    selectedId: null,
    statusOn: new Set(STATUSES),
    kind: '',
    query: '',
    relations: true,
    view: { x: 60, y: 40, k: 1 },
    userMoved: false,
    lastOkAt: 0,
    firstRenderDone: false,
    prevStatus: new Map(),   // id -> last rendered status, for change-flash on poll
    changedIds: new Set(),   // cards to flash this render
  };

  const orderById = new Map();   // workOrder position
  const focusIds = new Set();    // nodes flagged focus in workOrder

  function indexOrder(workOrder) {
    orderById.clear(); focusIds.clear();
    for (const item of workOrder || []) {
      orderById.set(item.id, item.position);
      if (item.focus) focusIds.add(item.id);
    }
  }

  function forest() {
    const t = state.data && state.data.tree;
    if (!t) return [];
    const roots = [];
    if (t.root) roots.push(t.root);
    for (const o of t.orphans || []) roots.push(o);
    return roots;
  }

  /* Tidy layout: leaves consume rows top-to-bottom, parents sit at the mean of their children. */
  function layout(roots) {
    const pos = new Map();
    let leaf = 0;
    const place = (node, depth) => {
      const hidden = state.collapsed.has(node.id);
      const children = hidden ? [] : (node.children || []);
      let y;
      if (children.length === 0) { y = leaf * ROW_H; leaf += 1; }
      else {
        const ys = children.map((c) => place(c, depth + 1));
        y = (ys[0] + ys[ys.length - 1]) / 2;
      }
      pos.set(node.id, { x: depth * COL_W, y, depth });
      return y;
    };
    for (const r of roots) place(r, 0);
    return pos;
  }

  function visibleNodes(roots) {
    const out = [];
    const walk = (n) => {
      out.push(n);
      if (!state.collapsed.has(n.id)) for (const c of n.children || []) walk(c);
    };
    for (const r of roots) walk(r);
    return out;
  }

  function svgEl(name, attrs, parent) {
    const node = document.createElementNS(SVGNS, name);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, String(attrs[k]));
    if (parent) parent.appendChild(node);
    return node;
  }

  function clear(layer) { while (layer.firstChild) layer.removeChild(layer.firstChild); }

  function ensureDefs() {
    if (el.svg.querySelector('defs')) return;
    const defs = svgEl('defs', {}, el.svg);
    defs.innerHTML =
      '<filter id="focusGlow" x="-40%" y="-40%" width="180%" height="180%">' +
        '<feDropShadow dx="0" dy="2" stdDeviation="6" flood-color="#a9553a" flood-opacity="0.35"/>' +
      '</filter>';
  }

  function nodeMatches(n) {
    if (!state.statusOn.has(n.status)) return false;
    if (state.kind && n.kind !== state.kind) return false;
    if (state.query) {
      const hay = (n.title + ' ' + (n.body || '') + ' ' + (n.tags || []).join(' ') + ' ' + n.id).toLowerCase();
      if (!hay.includes(state.query)) return false;
    }
    return true;
  }

  function matchesQueryOnly(n) {
    if (!state.query) return true;
    const hay = (n.title + ' ' + (n.body || '') + ' ' + (n.tags || []).join(' ') + ' ' + n.id).toLowerCase();
    return hay.includes(state.query);
  }

  function render() {
    ensureDefs();
    clear(el.edgeLayer); clear(el.nodeLayer); clear(el.relationLayer);
    if (!state.data) return;
    const roots = forest();
    const hasNodes = roots.length > 0;
    el.emptyState.hidden = hasNodes;
    if (!hasNodes) { applyStatusBar(); return; }

    const pos = layout(roots);
    const nodes = visibleNodes(roots);
    const byId = new Map(nodes.map((n) => [n.id, n]));

    // connectors: orthogonal elbows
    for (const n of nodes) {
      if (state.collapsed.has(n.id)) continue;
      for (const c of n.children || []) {
        const a = pos.get(n.id), b = pos.get(c.id);
        if (!a || !b) continue;
        const x1 = a.x + CARD_W, y1 = a.y + CARD_H / 2, x2 = b.x, y2 = b.y + CARD_H / 2, mx = (x1 + x2) / 2;
        const doneCls = c.status === 'done' || c.status === 'dropped' ? ' done' : '';
        svgEl('path', { class: 'edge-path' + doneCls, d: `M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}` }, el.edgeLayer);
      }
    }

    // relation arcs (cross-branch), dashed amber
    if (state.relations) {
      for (const e of (state.data.tree.edges || [])) {
        const a = pos.get(e.from), b = pos.get(e.to);
        if (!a || !b) continue;
        const x1 = a.x + CARD_W / 2, y1 = a.y + CARD_H, x2 = b.x + CARD_W / 2, y2 = b.y + CARD_H;
        const lift = Math.min(70, Math.abs(x2 - x1) * 0.12 + 34);
        svgEl('path', { class: 'relation-arc', d: `M ${x1} ${y1} C ${x1} ${y1 + lift}, ${x2} ${y2 + lift}, ${x2} ${y2}` }, el.relationLayer).appendChild(titleEl(`${e.rel || 'relates_to'}${e.note ? ' — ' + e.note : ''}`));
      }
    }

    // cards
    let cardIndex = 0;
    for (const n of nodes) {
      const p = pos.get(n.id);
      const isFocus = focusIds.has(n.id);
      const isMatch = state.query ? matchesQueryOnly(n) : true;
      const firstRender = !state.firstRenderDone;
      const changed = state.changedIds.has(n.id);
      const cls = nodeCardClass(n, isFocus, isMatch)
        + (firstRender ? ' is-entering' : '')
        + (changed ? ' is-changed' : '');
      const g = svgEl('g', {
        class: cls,
        transform: `translate(${p.x}, ${p.y})`,
        tabindex: '0', role: 'button',
        'aria-label': `${n.kind} ${n.status}: ${n.title}`,
      }, el.nodeLayer);
      if (firstRender) g.style.setProperty('--d', Math.min(cardIndex * 26, 650) + 'ms');
      cardIndex += 1;

      svgEl('rect', { class: 'node-rect', x: 0, y: 0, width: CARD_W, height: CARD_H, rx: 10 }, g);
      svgEl('rect', { class: 'node-accent', x: 0, y: 10, width: 3.5, height: CARD_H - 20, rx: 1.75, fill: `var(--kind-${n.kind in KIND_VARS ? n.kind : 'note'})` }, g);

      // top row: kind + status dot + pin
      const kindText = svgEl('text', { class: 'node-kind', x: 14, y: 17 }, g);
      kindText.textContent = n.kind;
      svgEl('circle', { class: 'status-dot status-' + n.status, cx: CARD_W - 16, cy: 13, r: 4.5 }, g);
      if (n.pinned) {
        const pin = svgEl('path', { class: 'pin-glyph', transform: `translate(${CARD_W - 34}, 8) scale(0.62)`, d: 'M7 2h6l-1 6 3 3v2H5v-2l3-3-1-6z' }, g);
        pin.appendChild(titleEl('pinned'));
      }

      // title, wrapped to two lines
      const lines = wrapText(n.title, 34, 2);
      lines.forEach((line, i) => {
        const t = svgEl('text', { class: 'node-title', x: 14, y: 36 + i * 15 }, g);
        t.textContent = line;
      });

      // bottom row: tags + work-order badge + focus badge
      const tagY = CARD_H - 10;
      let tx = 14;
      for (const tag of (n.tags || []).slice(0, 2)) {
        const label = '#' + tag;
        const t = svgEl('text', { class: 'node-tag', x: tx, y: tagY }, g);
        t.textContent = label;
        tx += label.length * 5.4 + 10;
      }
      if (orderById.has(n.id)) {
        const badge = svgEl('g', { transform: `translate(${CARD_W - 46}, ${CARD_H - 20})` }, g);
        svgEl('rect', { class: 'order-badge', x: 0, y: 0, width: 34, height: 13, rx: 6.5 }, badge);
        const t = svgEl('text', { class: 'order-badge-text', x: 17, y: 9.5, 'text-anchor': 'middle' }, badge);
        t.textContent = '#' + orderById.get(n.id);
      }
      if (isFocus) {
        const badge = svgEl('g', { transform: `translate(${14}, ${-11})` }, g);
        svgEl('rect', { class: 'focus-badge', x: 0, y: 0, width: 44, height: 15, rx: 7.5 }, badge);
        const t = svgEl('text', { class: 'focus-badge-text', x: 22, y: 11, 'text-anchor': 'middle' }, badge);
        t.textContent = 'FOCUS';
      }

      // collapse toggle for parents
      const kids = n.children || [];
      if (kids.length > 0) {
        const hidden = state.collapsed.has(n.id);
        const btn = svgEl('g', { class: 'collapse-btn', transform: `translate(${CARD_W}, ${CARD_H / 2})`, role: 'button', tabindex: '0', 'aria-label': hidden ? `Expand ${kids.length} children` : 'Collapse children' }, g);
        svgEl('circle', { r: 9, cx: 0, cy: 0 }, btn);
        const t = svgEl('text', { x: 0, y: 3.5, 'text-anchor': 'middle' }, btn);
        t.textContent = hidden ? String(kids.length) : '–';
        const toggle = (ev) => { ev.stopPropagation(); toggleCollapse(n.id); };
        btn.addEventListener('click', toggle);
        btn.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggle(ev); } });
      }

      g.addEventListener('click', () => selectNode(n.id));
      g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectNode(n.id); } });
      if (n.id === state.selectedId) g.classList.add('is-selected');
    }

    applyStatusBar();
    if (!state.userMoved) fitView(pos);
    // flash + entrance play once per adoption; consume them
    state.changedIds = new Set();
    state.firstRenderDone = true;
  }

  const KIND_VARS = { goal: 1, task: 1, subtask: 1, fact: 1, decision: 1, question: 1, artifact: 1, note: 1, entity: 1 };

  function nodeCardClass(n, isFocus, isMatch) {
    const cls = ['node-card'];
    if (n.status === 'done' || n.status === 'dropped') cls.push('is-done');
    if (n.status === 'active') cls.push('is-active');
    if (n.status === 'blocked') cls.push('is-blocked');
    if (isFocus) cls.push('is-focus');
    if (!nodeMatches(n)) cls.push('is-dimmed');
    else if (state.query && isMatch) cls.push('is-match');
    return cls.join(' ');
  }

  function titleEl(text) { const t = document.createElementNS(SVGNS, 'title'); t.textContent = text; return t; }

  function wrapText(text, maxChars, maxLines) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? cur + ' ' + w : w;
      if (next.length <= maxChars) { cur = next; continue; }
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    const last = lines[lines.length - 1];
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
    }
    return lines.slice(0, maxLines);
  }

  function toggleCollapse(id) {
    if (state.collapsed.has(id)) state.collapsed.delete(id); else state.collapsed.add(id);
    render();
  }

  function expandAll() { state.collapsed.clear(); render(); }
  function collapseAll() {
    const t = state.data && state.data.tree;
    if (!t) return;
    const collect = (n) => { if ((n.children || []).length) state.collapsed.add(n.id); (n.children || []).forEach(collect); };
    if (t.root) { (t.root.children || []).forEach(collect); }
    for (const o of t.orphans || []) (o.children || []).forEach(collect);
    render();
  }

  /* ---------- viewport (pan / zoom) ---------- */
  function applyView() {
    el.viewport.setAttribute('transform', `translate(${state.view.x}, ${state.view.y}) scale(${state.view.k})`);
  }
  function screenToWorld(sx, sy) {
    const rect = el.svg.getBoundingClientRect();
    return { x: (sx - rect.left - state.view.x) / state.view.k, y: (sy - rect.top - state.view.y) / state.view.k };
  }
  function fitView(pos) {
    if (!pos || pos.size === 0) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pos.values()) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + CARD_W); maxY = Math.max(maxY, p.y + CARD_H);
    }
    const rect = el.svg.getBoundingClientRect();
    const pad = 48;
    const k = Math.max(0.3, Math.min(1.15, Math.min((rect.width - pad * 2) / (maxX - minX), (rect.height - pad * 2) / (maxY - minY))));
    state.view = { k, x: pad - minX * k + (rect.width - pad * 2 - (maxX - minX) * k) / 2, y: pad - minY * k + (rect.height - pad * 2 - (maxY - minY) * k) / 2 };
    applyView();
  }
  function resetView() { state.userMoved = false; const roots = forest(); fitView(layout(roots)); }

  let drag = null;
  el.svg.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('.node-card')) return;
    drag = { sx: ev.clientX, sy: ev.clientY, ox: state.view.x, oy: state.view.y };
    el.svg.setPointerCapture(ev.pointerId);
  });
  el.svg.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    state.view.x = drag.ox + (ev.clientX - drag.sx);
    state.view.y = drag.oy + (ev.clientY - drag.sy);
    state.userMoved = true;
    applyView();
  });
  const endDrag = () => { drag = null; };
  el.svg.addEventListener('pointerup', endDrag);
  el.svg.addEventListener('pointercancel', endDrag);
  el.svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
    const rect = el.svg.getBoundingClientRect();
    const wx = (ev.clientX - rect.left - state.view.x) / state.view.k;
    const wy = (ev.clientY - rect.top - state.view.y) / state.view.k;
    const k = Math.max(0.3, Math.min(2.2, state.view.k * delta));
    state.view.x = ev.clientX - rect.left - wx * k;
    state.view.y = ev.clientY - rect.top - wy * k;
    state.view.k = k;
    state.userMoved = true;
    applyView();
  }, { passive: false });

  /* ---------- selection / detail panel ---------- */
  function findNode(id) {
    const t = state.data && state.data.tree;
    if (!t) return null;
    let found = null;
    const walk = (n) => { if (found) return; if (n.id === id) { found = n; return; } for (const c of n.children || []) walk(c); };
    if (t.root) walk(t.root);
    for (const o of t.orphans || []) walk(o);
    return found;
  }

  function selectNode(id) {
    state.selectedId = id;
    render();
    renderDetail(findNode(id), true);
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  const fmtDate = (ts) => (ts ? new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');

  function renderDetail(n, fresh) {
    if (!n) { el.placeholder.hidden = false; el.body.hidden = true; return; }
    el.placeholder.hidden = true;
    el.body.hidden = false;
    if (fresh) {
      el.body.classList.remove('is-fresh');
      void el.body.offsetWidth; // restart the animation
      el.body.classList.add('is-fresh');
    }
    const isFocus = focusIds.has(n.id);
    const rels = (state.data.tree.edges || []).filter((e) => e.from === n.id || e.to === n.id);
    el.body.innerHTML = `
      <div class="detail-kicker">${esc(n.kind)}<span>·</span><span>${esc(n.status)}</span></div>
      <h2 class="detail-title">${esc(n.title)}</h2>
      <div class="detail-id"><span>${esc(n.id)}</span><button class="copy-btn" id="copyIdBtn" type="button">copy id</button></div>
      <div class="badge-row">
        <span class="badge status-${esc(n.status)}">${esc(n.status)}</span>
        ${isFocus ? '<span class="badge is-focus">focus</span>' : ''}
        ${n.pinned ? '<span class="badge is-pinned">pinned</span>' : ''}
        ${orderById.has(n.id) ? `<span class="badge">work order #${esc(orderById.get(n.id))}</span>` : ''}
      </div>
      ${n.body ? `<div><div class="detail-section-label">Notes</div><div class="detail-body-text">${esc(n.body)}</div></div>` : ''}
      ${(n.tags && n.tags.length) ? `<div><div class="detail-section-label">Tags</div><div class="tag-list">${n.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div></div>` : ''}
      ${rels.length ? `<div><div class="detail-section-label">Relations</div><div class="rel-list">${rels.map((e) => {
        const outgoing = e.from === n.id;
        return `<div class="rel-item"><b>${esc(e.rel || 'relates_to')}</b><span>${outgoing ? '→' : '←'} ${esc(outgoing ? e.to : e.from)}</span></div>`;
      }).join('')}</div></div>` : ''}
      <dl class="detail-meta">
        <dt>Parent</dt><dd>${esc(n.parentId || '— root —')}</dd>
        <dt>Children</dt><dd>${(n.children || []).length} shown${n.childCount != null ? ` of ${esc(n.childCount)}` : ''}</dd>
        <dt>Created</dt><dd>${esc(fmtDate(n.createdAt))}</dd>
        <dt>Updated</dt><dd>${esc(fmtDate(n.updatedAt))}</dd>
      </dl>`;
    const copyBtn = document.getElementById('copyIdBtn');
    if (copyBtn) copyBtn.addEventListener('click', () => {
      copyText(n.id).then((ok) => { copyBtn.textContent = ok ? 'copied' : 'copy failed'; setTimeout(() => { copyBtn.textContent = 'copy id'; }, 1200); });
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => false);
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    document.body.removeChild(ta);
    return Promise.resolve(ok);
  }

  /* ---------- toolbar ---------- */
  function renderStatusChips() {
    if (!state.data) return;
    const byStatus = (state.data.stats && state.data.stats.byStatus) || {};
    el.statusFilters.innerHTML = '';
    for (const s of STATUSES) {
      const n = byStatus[s] || 0;
      const chip = document.createElement('button');
      chip.className = 'filter-chip';
      chip.setAttribute('aria-pressed', String(state.statusOn.has(s)));
      chip.innerHTML = `${s}<span class="n">${n}</span>`;
      chip.addEventListener('click', () => {
        if (state.statusOn.has(s)) state.statusOn.delete(s); else state.statusOn.add(s);
        chip.setAttribute('aria-pressed', String(state.statusOn.has(s)));
        render();
      });
      el.statusFilters.appendChild(chip);
    }
  }

  function renderKindFilter() {
    if (!state.data) return;
    const byKind = (state.data.stats && state.data.stats.byKind) || {};
    const current = state.kind;
    el.kindFilter.innerHTML = '<option value="">all kinds</option>' + Object.keys(byKind).sort()
      .map((k) => `<option value="${esc(k)}"${k === current ? ' selected' : ''}>${esc(k)} (${byKind[k]})</option>`).join('');
  }

  function applyStatusBar() {
    const d = state.data;
    if (!d) return;
    el.sbFile.textContent = 'memory: ' + (d.file || '—');
    const nodeCount = (d.stats && d.stats.nodeCount) || 0;
    const edgeCount = (d.stats && d.stats.edgeCount) || 0;
    el.sbStats.textContent = `${nodeCount} nodes · ${edgeCount} edges`;
    const bs = (d.stats && d.stats.byStatus) || {};
    el.sbByStatus.textContent = STATUSES.map((s) => `${s} ${bs[s] || 0}`).join(' · ');
  }

  function setLive(mode, text) {
    el.sbLive.classList.remove('is-live', 'is-stale', 'is-snapshot');
    el.sbLive.classList.add(mode === 'live' ? 'is-live' : mode === 'stale' ? 'is-stale' : 'is-snapshot');
    el.sbLiveText.textContent = text;
  }

  el.search.addEventListener('input', () => { state.query = el.search.value.trim().toLowerCase(); render(); });
  el.kindFilter.addEventListener('change', () => { state.kind = el.kindFilter.value; render(); });
  el.toggleRelations.addEventListener('click', () => {
    state.relations = !state.relations;
    el.toggleRelations.setAttribute('aria-pressed', String(state.relations));
    render();
  });
  el.expandAll.addEventListener('click', expandAll);
  el.collapseAll.addEventListener('click', collapseAll);
  el.resetView.addEventListener('click', resetView);

  window.addEventListener('keydown', (ev) => {
    const tag = (ev.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'select' || tag === 'textarea';
    if (ev.key === '/' && !typing) { ev.preventDefault(); el.search.focus(); return; }
    if (ev.key === 'Escape') { state.query = ''; el.search.value = ''; state.selectedId = null; render(); renderDetail(null); return; }
    if (ev.key === '0' && !typing) { ev.preventDefault(); resetView(); }
  });

  /* Walk every node in the tree, incl. orphans. */
  function walkAll(fn) {
    const t = state.data && state.data.tree;
    if (!t) return;
    const walk = (n) => { fn(n); for (const c of n.children || []) walk(c); };
    if (t.root) walk(t.root);
    for (const o of t.orphans || []) walk(o);
  }

  function adopt(data) {
    // diff against previously rendered statuses so live polls can flash changed cards
    const curr = new Map();
    const prevData = state.data;
    state.data = data;
    walkAll((n) => curr.set(n.id, n.status));
    if (prevData) {
      state.changedIds = new Set();
      for (const [id, s] of curr) {
        const before = state.prevStatus.get(id);
        if (before !== undefined && before !== s) state.changedIds.add(id);
      }
    } else {
      state.changedIds = new Set();
    }
    state.prevStatus = curr;
    indexOrder((data.tree && data.tree.workOrder) || []);
    const rootTitle = data.tree && data.tree.root ? data.tree.root.title : null;
    const goal = data.stats && data.stats.rootTitle ? data.stats.rootTitle : rootTitle;
    el.goalChip.innerHTML = goal ? `<b>root</b> · ${esc(goal)}` : '— no root goal —';
    document.title = goal ? `Brain — ${goal.slice(0, 80)}` : 'Brain — Task Tree';
    renderStatusChips();
    renderKindFilter();
    render();
    if (state.selectedId) renderDetail(findNode(state.selectedId));
  }

  async function fetchTree() {
    try {
      const res = await fetch('/api/tree', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      state.lastOkAt = Date.now();
      adopt(data);
      setLive('live', 'live · polled ' + new Date().toLocaleTimeString());
    } catch {
      setLive('stale', 'stale · retrying…');
    }
  }

  if (embedded) {
    setLive('snapshot', 'snapshot · ' + (embedded.generatedAt ? new Date(embedded.generatedAt).toLocaleString() : 'embedded'));
    adopt(embedded);
  } else {
    setLive('live', 'connecting…');
    fetchTree();
    setInterval(fetchTree, 2000);
  }
})();
