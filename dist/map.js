(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const world = { width: 944, modelWidth: 796, minHeight: 315, columns: 3, top: 48, bottom: 64 };
  const card = { width: 222, height: 124, columnGap: 92, rowGap: 82 };
  const lane = { inset: 20, separation: 102, gap: 20, cardHeight: 110, heading: 52 };
  const sectionOrder = ['collection', 'analytics', 'exchange', 'simulation', 'overview', 'poly'];
  // Neighbours share short orthogonal paths. Keep the catalogue and scenario
  // step order unchanged and append any new processes after the known ones.
  const mapRows = {
    collection: ['pokercraft','data-collection','lite',
      'tracking','farm','parser-tools',
      'desktop','telegram','legacy'],
    analytics: ['market-server','rating','probability',
      'live-markets','quoting'],
    exchange: ['demo','orders','participant-api',
      'settlement','manual-tournament','accounts',
      'market-management'],
    poly: ['poly-opening','poly-trading','poly-dispatch',
      'poly-evidence','poly-settlement','poly-fallback']
  };
  const shortTitles = {
    collection:'Сбор данных', analytics:'Рейтинг и рынки', exchange:'Биржа и турниры',
    simulation:'Симуляции', overview:'Сквозные процессы', poly:'Интеграция с Poly'
  };
  // Map labels describe a section's role in this scenario, not the title
  // of any single step: several decisions can be made in one section.
  const routeLabels = {
    payout: { collection:'Проверка вылета', analytics:'Обновление рынка', exchange:'Расчёт и выплаты' },
    data: { overview:'Выбор назначения', analytics:'Рейтинг или рынки', collection:'Выгрузка lite' },
    'parser-outage': { analytics:'Контроль данных', exchange:'Ручной ввод и расчёт' },
  };
  const accent = {
    overview: ['#efebff', '#7055e9', '#b5caf4', 'M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM21 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM8 5h9a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h9'],
    collection: ['#e3f1ff', '#327ced', '#addbd0', 'M4 5.5a8 3.2 0 1 0 16 0 8 3.2 0 1 0-16 0ZM4 5.5v13c0 4.2 16 4.2 16 0v-13M4 12c0 4.2 16 4.2 16 0'],
    analytics: ['#ddf8f1', '#099a80', '#d2c2f0', 'M3 3v17h18M6 14l5-5 3.5 3.5L21 6m-5 0h5v5'],
    exchange: ['#fff0dd', '#eb842b', '#edd29b', 'M3 8h17l-4.5-4.5M21 16H4l4.5 4.5'],
    simulation: ['#ffe9ef', '#db4e7e', '#efbad3', 'M2 12h5l3-9 4.5 18 3-9H22'],
    poly: ['#e5f5ff', '#1686b6', '#c4cedc', 'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v4'],
    scenario: ['#f3edff', '#6b35a9', '#d2bff0', 'M4 5h6v5H4zM14 14h6v5h-6zM10 7.5h4v9h-4']
  };
  const typeNames = {
    sequence: 'Последовательность',
    call: 'Вызов',
    data: 'Передача данных',
    dependency: 'Зависимость',
    reference: 'Связанная модель',
    scenario: 'Переход по сквозному сценарию',
    membership: 'Участие в сценарии'
  };
  let instanceCount = 0;

  const div = (cls, value) => make('div', cls, value);
  const make = (tag, cls, value) => {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (value) element.textContent = value;
    return element;
  };
  const svg = (tag, attributes = {}) => {
    const element = document.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  };
  const pairKey = (a, b) => a + '/' + b;
  const plural = new Intl.PluralRules('ru');
  const counted = (n, forms) => n + ' ' + (forms[plural.select(n)] || forms.many);
  const processCount = n => counted(n, { one: 'процесс', few: 'процесса', many: 'процессов' });
  const modelCount = n => counted(n, { one: 'модель', few: 'модели', many: 'моделей' });
  const overviewCount = n => counted(n, { one: 'обзорная модель', few: 'обзорные модели', many: 'обзорных моделей' });
  const connectionCount = n => counted(n, { one: 'связь', few: 'связи', many: 'связей' });
  const pathLength = (a, b) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
  const segmentsOf = points => points.slice(1).map((b, i) => ({ a: points[i], b }));
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

  function port(rect, side, offset) {
    const middleX = rect.x + rect.w / 2;
    const middleY = rect.y + rect.h / 2;
    const [x, y, dx, dy] = {
      top: [middleX + offset, rect.y, 0, -1],
      right: [rect.x + rect.w, middleY + offset, 1, 0],
      bottom: [middleX + offset, rect.y + rect.h, 0, 1],
      left: [rect.x, middleY + offset, -1, 0]
    }[side];
    return { point: { x, y }, outer: { x: x + dx * 18, y: y + dy * 18 } };
  }

  function isClear(a, b, rects) {
    const left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
    const top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    return !rects.some(rect => {
      const r = { x: rect.x - 7, y: rect.y - 7, w: rect.w + 14, h: rect.h + 14 };
      return left < r.x + r.w && right > r.x && top < r.y + r.h && bottom > r.y;
    });
  }

  function cleanPoints(points) {
    return points.filter((p, index) => !index || pathLength(p, points[index - 1]) > 0).filter((p, index, clean) => {
      if (!index || index === clean.length - 1) return true;
      const before = clean[index - 1], after = clean[index + 1];
      const straight = pathLength(before, p) + pathLength(p, after) === pathLength(before, after);
      return !straight || !((p.x === before.x && p.x === after.x) || (p.y === before.y && p.y === after.y));
    });
  }

  function separationCost(a, b, reserved) {
    const horizontal = a.y === b.y;
    const min = Math.min(horizontal ? a.x : a.y, horizontal ? b.x : b.y);
    const max = Math.max(horizontal ? a.x : a.y, horizontal ? b.x : b.y);
    const laneCoordinate = horizontal ? a.y : a.x;
    let cost = 0;
    for (const { a: c, b: d } of reserved) {
      if (horizontal === (c.y === d.y)) {
        const c0 = horizontal ? c.x : c.y;
        const d0 = horizontal ? d.x : d.y;
        const overlap = Math.min(max, Math.max(c0, d0)) - Math.max(min, Math.min(c0, d0));
        const gap = Math.abs(laneCoordinate - (horizontal ? c.y : c.x));
        if (overlap > 0 && gap < 13) cost += overlap * (13 - gap) / 5;
        if (overlap > 2 && gap < .1) cost += 100;
        continue;
      }
      const cross = horizontal ? c.x : c.y;
      const c0 = horizontal ? c.y : c.x;
      const d0 = horizontal ? d.y : d.x;
      if (cross >= min && cross <= max && laneCoordinate >= Math.min(c0, d0) && laneCoordinate <= Math.max(c0, d0)) cost += 45;
    }
    return cost;
  }

  function routeLine(from, to, rects, offset, reserved = []) {
    const channelsX = [...new Set(rects.flatMap(r => [r.x - 18, r.x - 34, r.x + r.w + 18, r.x + r.w + 34]))];
    const channelsY = [...new Set(rects.flatMap(r => [r.y - 18, r.y - 34, r.y + r.h + 18, r.y + r.h + 34]))];
    let best = null, bestScore = Infinity;
    const sides = ['top', 'right', 'bottom', 'left'];
    for (const portOffset of [offset, offset - 15, offset + 15]) {
      // Avoid landing on the rounded corners, where a line appears detached.
      if (Math.abs(portOffset) > Math.min(from.h,to.h)/2 - 12) continue;
      for (const fromSide of sides) {
        for (const toSide of sides) {
          const a = port(from, fromSide, portOffset), b = port(to, toSide, portOffset);
          if (pathLength(a.outer, b.outer) + 36 > bestScore) continue;
          const p = a.outer, q = b.outer;
          const middleX = (p.x + q.x) / 2, middleY = (p.y + q.y) / 2;
          const candidates = [
            [p, { x: p.x, y: q.y }, q],
            [p, { x: q.x, y: p.y }, q],
            ...[middleX, ...channelsX].map(x => [p, { x, y: p.y }, { x, y: q.y }, q]),
            ...[middleY, ...channelsY].map(y => [p, { x: p.x, y }, { x: q.x, y }, q])
          ];
          for (const points of candidates) {
            if (!segmentsOf(points).every(({ a, b }) => isClear(a, b, rects))) continue;
            const path = cleanPoints([a.point, ...points, b.point]);
            const score = segmentsOf(path).reduce((sum, { a, b }) => sum + pathLength(a, b) + separationCost(a, b, reserved), 0)
              + (path.length - 2) * 15 + Math.abs(portOffset - offset) / 2;
            if (score < bestScore) {
              best = path;
              bestScore = score;
            }
          }
        }
      }
    }
    return best;
  }

  function pathSvg(points) {
    const xy = p => p.x + ',' + p.y;
    let d = 'M' + xy(points[0]);
    for (let i=1; i<points.length-1; i++) {
      const a = points[i-1], p = points[i], b = points[i+1];
      const r = Math.min(12, pathLength(p,a)/2, pathLength(p,b)/2);
      const toward = q => xy({x:p.x + Math.sign(q.x-p.x)*r, y:p.y + Math.sign(q.y-p.y)*r});
      d += 'L' + toward(a) + 'Q' + xy(p) + ' ' + toward(b);
    }
    return d + 'L' + xy(points.at(-1));
  }

  function connectionPath(points) {
    const tip = points.at(-1), before = points.at(-2);
    const length = pathLength(before, tip);
    const endGap = Math.min(4, length / 2);
    return pathSvg([...points.slice(0, -1), {
      x: tip.x - (tip.x - before.x) * endGap / length,
      y: tip.y - (tip.y - before.y) * endGap / length
    }]);
  }

  function lineLabel(points, used, rects, counted) {
    const segments = points.slice(1).map((b, i) => ({ a: points[i], b, length: pathLength(points[i], b) }));
    const candidates = segments.flatMap(({a, b, length}) => (length < 60 ? [.38] : [.5, .35, .65]).flatMap(portion => {
      const horizontal = a.y === b.y;
      const side = Math.sign(horizontal ? a.x - b.x : b.y - a.y);
      return (counted && length < 48 ? [side, -side] : [0]).map(offset => {
        const x = a.x + (b.x - a.x) * portion + (horizontal ? 0 : offset * 16);
        const y = a.y + (b.y - a.y) * portion + (horizontal ? offset * 13 : 0);
        const distance = used.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.y - y)), Infinity);
        const overlaps = counted && rects.some(r => x + 13 > r.x && x - 13 < r.x + r.w && y + 11 > r.y && y - 11 < r.y + r.h);
        const score = length * Math.min(portion, 1 - portion) - Math.max(0, 32 - distance) * 5 - (overlaps ? 200 : 0);
        return { x, y, score };
      });
    }));
    return candidates.reduce((best, point) => point.score > best.score ? point : best);
  }

  function icon(sectionId) {
    const element = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    element.append(svg('path', { d: (accent[sectionId] || accent.overview)[3] }));
    return element;
  }

  // A section can contain many steps. Show the number used by the step
  // panel and keep alternative destinations unnumbered until chosen.
  function projectRoute(route, state, locate, byStep = false) {
    const steps = new Map(route.steps.map(s => [s.id,s]));
    const current = steps.get(state.currentStepId);
    const trail = (state.routeTrail || []).map(id => steps.get(id)).filter(Boolean);
    if (!trail.length) trail.push(current || steps.get(route.initialStepId));
    const groups = new Map(), included = new Map(), paths = new Set(), branches = new Set();
    for (const step of route.steps) {
      const id = locate(step);
      if (!id) continue;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(step);
      for (const edge of step.next) {
        const to = locate(steps.get(edge.stepId));
        if (to && to !== id && (byStep || edge.type !== 'review')) branches.add(pairKey(id,to));
      }
    }
    for (const [i, step] of trail.entries()) {
      const id = locate(step);
      if (id) included.set(id,step);
      if (i) paths.add(pairKey(locate(trail[i-1]),id));
    }
    // Continue numbering through an unambiguous exit only. If a valid
    // ending can already be reached here the next section is optional.
    let pending = [trail.at(-1)];
    while (pending.length) {
      const id = locate(pending[0]), seen = new Set(), exits = new Map();
      let canEnd = false;
      while (pending.length) {
        const step = pending.pop();
        if (seen.has(step.id)) continue;
        seen.add(step.id);
        if (!step.next.length) canEnd = true;
        for (const edge of step.next) {
          const next = steps.get(edge.stepId), to = locate(next);
          if (!to || (!byStep && edge.type === 'review')) canEnd = true;
          else if (to === id) pending.push(next);
          else {
            if (!exits.has(to)) exits.set(to, []);
            exits.get(to).push(next);
          }
        }
      }
      if (canEnd || exits.size !== 1) break;
      const [to, targets] = exits.entries().next().value;
      if (included.has(to)) break;
      paths.add(pairKey(id,to));
      included.set(to, targets[0]);
      pending = targets;
    }
    const targets = new Map(), numbers = new Map();
    const source = current || steps.get(route.initialStepId);
    for (const [id, members] of groups) {
      const choices = members.filter(s=>source.next.some(n=>n.stepId === s.id));
      const target = members.includes(source) ? source :
        choices.length === 1 ? choices[0] : choices.length > 1 ? null : included.get(id) || members[0];
      targets.set(id, target?.id);
      if (target && included.has(id)) numbers.set(id, route.steps.indexOf(target) + 1);
    }
    return { groups, numbers, paths, branches, targets, current: current && locate(current) };
  }

  class AtlasMap {
    static icon(key) { return icon(key); }
    static color(key) { return accent[key] || accent.overview; }
    constructor(container, options = {}) {
      this.container = typeof container === 'string' ? document.querySelector(container) : container;
      this.options = options;
      this.data = options.data || window.ATLAS_DATA;
      this.instance = ++instanceCount;
      this.processes = new Map(this.data.processes.map(p => [p.id, p]));
      this.sections = new Map(this.data.sections.map(s => [s.id, s]));
      this.models = new Map(this.data.models.map(m => [m.id, m]));
      this.state = {};
      this.level = undefined;
      this._camera = { x: 0, y: 0, scale: 1 };
      this.cameras = new Map();
      this.viewSize = null;
      this.isFitted = false;
      this.clip = div('graph-viewport');
      this.clip.tabIndex = 0;
      this.clip.setAttribute('role', 'group');
      this.clip.setAttribute('aria-label', 'Карта процессов');
      this.scene = div('graph-scene');
      this.lane = div('graph-route-lane', 'Сквозные процессы');
      this.lane.hidden = true;
      this.edgeLayer = svg('svg', { class: 'graph-edges', 'aria-label': 'Связи на карте' });
      this.nodeLayer = div('graph-nodes');
      this.empty = div('graph-empty');
      this.empty.hidden = true;
      this.scene.append(this.lane, this.edgeLayer, this.nodeLayer, this.empty);
      this.controls = this.makeControls();
      this.clip.append(this.scene, this.controls);
      this.container.replaceChildren(this.clip);
      this.items = new Map();
      this.edges = new Map();
      this.overlay = this.makeMarkers();
      this.bindEvents();
    }

    makeControls() {
      const tools = div('graph-tools');
      tools.setAttribute('role', 'group');
      tools.setAttribute('aria-label', 'Управление масштабом и положением карты');
      this.zoomLabel = make('output', 'graph-zoom-value');
      this.zoomLabel.setAttribute('aria-label', 'Масштаб карты');
      const control = (label, glyph, action, cls = '') => {
        const button = make('button', 'graph-control ' + cls, glyph);
        button.type = 'button';
        button.title = label;
        button.setAttribute('aria-label', label);
        button.dataset.mapInteractive = 'true';
        button.addEventListener('click', action);
        return button;
      };
      this.outButton = control('Уменьшить карту', '−', () => this.zoomBy(1 / 1.24));
      this.inButton = control('Увеличить карту', '+', () => this.zoomBy(1.24));
      const fit = control('Показать всё', 'Показать всё', () => this.fit(true), 'graph-fit');
      const zoom = div('graph-tool-group');
      zoom.append(this.outButton, this.zoomLabel, this.inButton, fit);
      const pan = div('graph-tool-group graph-pan-tools');
      pan.append(
        control('Сдвинуть карту влево', '←', () => this.panBy(-58, 0)),
        control('Сдвинуть карту вверх', '↑', () => this.panBy(0, -58)),
        control('Сдвинуть карту вниз', '↓', () => this.panBy(0, 58)),
        control('Сдвинуть карту вправо', '→', () => this.panBy(58, 0))
      );
      tools.append(zoom, pan);
      return tools;
    }

    makeMarkers() {
      const defs = svg('defs');
      for (const name of ['edge', 'active']) {
        const marker = svg('marker', {
          id: 'atlas-' + this.instance + '-' + name,
          viewBox: '0 0 14 14', refX: 13, refY: 7,
          markerUnits: 'userSpaceOnUse', markerWidth: 15, markerHeight: 15, orient: 'auto'
        });
        marker.append(svg('path', { d: 'M 1 1 L 13 7 L 1 13 Z', class: 'graph-arrowhead ' + name }));
        defs.append(marker);
      }
      this.edgeLayer.append(defs);
      return svg('g', { class: 'graph-scenario-lines', 'aria-hidden': 'true' });
    }

    bindEvents() {
      this.clip.addEventListener('keydown', event => {
        if (event.target !== this.clip) return;
        const keys = {
          ArrowLeft: () => this.panBy(58, 0), ArrowRight: () => this.panBy(-58, 0),
          ArrowUp: () => this.panBy(0, 58), ArrowDown: () => this.panBy(0, -58),
          '+': () => this.zoomBy(1.24), '=': () => this.zoomBy(1.24), '-': () => this.zoomBy(1 / 1.24),
          Home: () => this.fit(true)
        };
        if (keys[event.key]) { event.preventDefault(); keys[event.key](); }
      });
      this.clip.addEventListener('wheel', event => {
        if (event.target.closest('.graph-tools')) return;
        if (!event.ctrlKey && !event.metaKey && !this.clip.closest('.is-expanded') &&
          document.documentElement.scrollHeight > innerHeight + 3) return;
        event.preventDefault();
        const rect = this.clip.getBoundingClientRect();
        const delta = event.deltaY * (event.deltaMode === 1 ? 14 : 1);
        this.zoomBy(Math.exp(clamp(-delta * .002, -.36, .36)), event.clientX - rect.left, event.clientY - rect.top);
      }, { passive: false });
      const points = new Map();
      const gesture = () => {
        const [a,b=a] = points.values();
        const box = this.clip.getBoundingClientRect();
        return { x:(a.x+b.x)/2-box.left, y:(a.y+b.y)/2-box.top,
          distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)), camera:this.camera };
      };
      let suppress = false;
      this.clip.addEventListener('click', event => {
        if (suppress && event.detail) { event.preventDefault(); event.stopPropagation(); }
        suppress = false;
      },true);
      this.clip.addEventListener('pointerdown', event => {
        if (!points.size) suppress = false;
        if (event.button !== 0 || event.target.closest('.graph-tools') || points.size >= 2) return;
        points.set(event.pointerId, {x:event.clientX,y:event.clientY});
        const target = event.target.closest('[data-map-interactive]');
        this.drag = {...gesture(), interactive:!!target, moved:points.size > 1};
        if (this.drag.moved) suppress = true;
        (target || this.clip).setPointerCapture(event.pointerId);
      });
      this.clip.addEventListener('pointermove', event => {
        if (!points.has(event.pointerId)) return;
        points.set(event.pointerId,{x:event.clientX,y:event.clientY});
        const now = gesture();
        if (!this.drag.moved && Math.abs(now.x-this.drag.x) + Math.abs(now.y-this.drag.y) < 6) return;
        suppress = true;
        this.drag.moved = true;
        this.clip.classList.add('is-moving');
        const base = this.drag.camera;
        const scale = clamp(base.scale * now.distance / this.drag.distance,.16,2.2);
        this.setCamera({x:now.x-(this.drag.x-base.x)*scale/base.scale,y:now.y-(this.drag.y-base.y)*scale/base.scale,scale});
      });
      const endDrag = event => {
        if (!points.delete(event.pointerId)) return;
        if (points.size) { this.drag={...gesture(),moved:true}; return; }
        const background = !this.drag.moved && !this.drag.interactive;
        this.drag = null;
        this.clip.classList.remove('is-moving');
        if (background && event.type === 'pointerup') this.options.onBackground?.();
      };
      this.clip.addEventListener('pointerup', endDrag);
      this.clip.addEventListener('pointercancel', endDrag);
      this.clip.addEventListener('lostpointercapture', endDrag);
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(this.clip);
    }

    resize() {
      if (this.level === undefined || !this.clip.clientWidth || !this.clip.clientHeight) return;
      const size = { width: this.clip.clientWidth, height: this.clip.clientHeight };
      const previous = this.viewSize;
      this.viewSize = size;
      if (this.layout !== this.layoutMode() || this.narrow !== this.narrowRoot()) {
        this.buildLevel();
        this.decorate();
        this.fit();
        return;
      }
      if (this.isFitted || !previous || this.needsFit) {
        this.fit();
      } else if (previous.width && previous.height) {
        const { x, y, scale } = this.camera;
        this.setCamera({ x: x + (size.width - previous.width) / 2, y: y + (size.height - previous.height) / 2, scale });
      }
    }

    get camera() { return { ...this._camera }; }

    restoreCamera(camera) {
      // The snapshot already uses the destination viewport. Do not shift it
      // again when the side panel closes or the map becomes visible.
      this.needsFit = false;
      this.viewSize = { width:this.clip.clientWidth, height:this.clip.clientHeight };
      this.setCamera(camera);
    }

    setCamera(camera, fitted = false) {
      if (![camera.x, camera.y, camera.scale].every(Number.isFinite) || camera.scale <= 0) return;
      this._camera = { ...camera };
      this.isFitted = fitted;
      this.scene.style.transform = 'translate(' + camera.x + 'px, ' + camera.y + 'px) scale(' + camera.scale + ')';
      const detail = camera.scale < (this.layout ? .72 : .8) ? 'overview' : camera.scale > 1.14 ? 'detail' : 'normal';
      if (this.clip.dataset.detail !== detail) this.clip.dataset.detail = detail;
      this.zoomLabel.value = Math.round(camera.scale * 100) + '%';
      this.outButton.disabled = camera.scale <= .16;
      this.inButton.disabled = camera.scale >= 2.2;
      // The scenario overview occupies a different canvas than the free map.
      if (this.level !== undefined && !this.layout) this.cameras.set(this.level, this.camera);
      this.options.onCamera?.(this.camera);
    }

    fit(showAll = false) {
      const width = this.clip.clientWidth, height = this.clip.clientHeight;
      if (!width || !height) { this.needsFit = true; return; }
      this.needsFit = false;
      this.viewSize = { width, height };
      const scale = clamp(Math.min((width - 12) / this.worldWidth, (height - 58) / this.worldHeight), .16, 1.25);
      if (!showAll && !this.layout && !this.narrow && width < 720 && scale < .8 && this.items.size) {
        const node = [...this.items.values()].find(entry=>entry.element.classList.contains('is-current')) || this.items.values().next().value;
        const r = node.rect;
        const k = Math.min(1,(width-32)/r.w);
        const x = this.state.scenarioActive ? (width-r.w*k)/2 : Math.min(50,(width-r.w*k)/2);
        this.setCamera({ x:x-r.x*k, y:Math.min(55,(height-60-r.h*k)/2)-r.y*k, scale:k });
        return;
      }
      this.setCamera({ x: (width - this.worldWidth * scale) / 2, y: Math.max(0, (height - 49 - this.worldHeight * scale) / 2), scale }, true);
    }

    zoomBy(factor, x = this.clip.clientWidth / 2, y = this.clip.clientHeight / 2) {
      const old = this.camera, scale = clamp(old.scale * factor, .16, 2.2);
      this.setCamera({ x: x - (x - old.x) * scale / old.scale, y: y - (y - old.y) * scale / old.scale, scale });
    }

    panBy(x, y) {
      const now = this.camera;
      this.setCamera({ x: now.x + x, y: now.y + y, scale: now.scale });
    }

    focus(type, id) {
      if (id === undefined) { id = type; type = this.levelType; }
      const node = this.findItem(type, id);
      if (!node) return false;
      const { x, y, w, h } = node.rect;
      // Selecting a stage should not zoom its neighbours out of view.
      if (this.layout) {
        const c = this.camera;
        if (x*c.scale+c.x >= 0 && (x+w)*c.scale+c.x <= this.clip.clientWidth &&
          y*c.scale+c.y >= 0 && (y+h)*c.scale+c.y <= this.clip.clientHeight - 49) return true;
      }
      const scale = Math.max(this.camera.scale, Math.min(1, (this.clip.clientWidth - 40) / w));
      this.setCamera({
        x: this.clip.clientWidth / 2 - (x + w / 2) * scale,
        y: (this.clip.clientHeight - 49) / 2 - (y + h / 2) * scale,
        scale
      });
      return true;
    }

    focusNode(type, id) {
      const node = this.findItem(type, id);
      node?.element.focus({ preventScroll: true });
      return Boolean(node);
    }

    findItem(type, id) {
      if (type === 'process' && this.levelType === 'section') id = this.processes.get(id)?.sectionId;
      return this.items.get(id);
    }

    render(state = {}) {
      const oldRoute = this.state.route?.id;
      this.state = state;
      const process = this.processes.get(state.processId);
      const section = this.sections.get(process?.sectionId || state.sectionId);
      const hasModels = Boolean(process || section && !section.processIds.length);
      const next = process ? 'models:' + process.id : section?.id || null;
      const changed = next !== this.level;
      this.levelType = hasModels ? 'model' : section ? 'process' : 'section';
      this.route = state.route ? projectRoute(state.route, state, step => {
        if (this.levelType === 'model') return step.modelId;
        if (this.levelType === 'process') return step.processId;
        return this.processes.get(step.processId)?.sectionId || this.models.get(step.modelId)?.sectionId;
      }) : null;
      // A route that stays in one section has no inter-section map. Show
      // its actual steps instead. Review edges are reading order only here.
      this.stepSection = !next && this.route?.groups.size === 1 && state.route.steps.length > 1
        ? this.route.groups.keys().next().value : null;
      if (this.stepSection) this.route = projectRoute(state.route, state, step => step.id, true);
      const routeChanged = !next && oldRoute !== state.route?.id;
      if (changed || routeChanged || this.layout !== this.layoutMode() || this.narrow !== this.narrowRoot()) {
        this.level = next;
        this.levelItems = this.levelType === 'model' ? (process || section).modelIds.map(id => this.models.get(id)).filter(Boolean)
          : section ? this.data.processes.filter(item => item.sectionId === section.id)
            : [...this.data.sections].sort((a, b) => sectionOrder.indexOf(a.id) - sectionOrder.indexOf(b.id));
        const order = mapRows[section?.id];
        if (order && this.levelType === 'process') {
          const positions = new Map(order.map((id,i)=>[id,i]));
          this.levelItems.sort((a,b)=>(positions.get(a.id) ?? order.length) - (positions.get(b.id) ?? order.length));
        }
        this.buildLevel();
        if (this.layout) this.fit();
        else if (state.camera) this.restoreCamera(state.camera);
        else if (this.cameras.has(next)) this.restoreCamera(this.cameras.get(next));
        else this.fit();
      } else if (state.camera) {
        const camera = this.camera;
        if (['x', 'y', 'scale'].some(key => camera[key] !== state.camera[key])) this.restoreCamera(state.camera);
      }
      this.decorate();
      return this;
    }

    layoutMode() {
      if (!this.route || this.levelType !== 'section') return '';
      const width = this.clip.clientWidth || innerWidth;
      return width < 560 ? 'stack' : width < 880 ? 'compact' : 'wide';
    }

    narrowRoot() {
      return !this.route && this.levelType === 'section' && (this.clip.clientWidth || innerWidth) < 720;
    }

    freeSections() {
      const w = 126, h = 88, gap = 48;
      const rows = Math.ceil(this.levelItems.length/2);
      this.worldWidth = 2*w + gap + 36;
      this.worldHeight = rows*h + (rows-1)*gap + 38;
      for (const [i,item] of this.levelItems.entries()) {
        this.addItem(item,{x:18+Math.floor(i/rows)*(w+gap), y:19+(i%rows)*(h+gap), w, h});
      }
    }

    routeSteps() {
      const steps = this.state.route.steps;
      const stack = this.layout === 'stack', tight = this.layout === 'compact';
      const cols = stack ? 1 : 3, rows = Math.ceil(steps.length / cols);
      const w = stack ? 252 : tight ? 186 : 238, h = stack ? 64 : 126;
      const dx = tight ? 38 : 60, dy = stack ? 26 : 84;
      const inset = stack ? 25 : 20;
      this.worldWidth = cols*w + (cols-1)*dx + 2*inset;
      this.worldHeight = rows*h + (rows-1)*dy + 28;
      for (const [i, step] of steps.entries()) {
        const row = Math.floor(i / cols), col = row%2 ? cols - 1 - i%cols : i%cols;
        this.addItem({...step,sectionId:this.stepSection,number:i+1},
          { x:inset + col*(w+dx), y:14 + row*(h+dy), w, h }, 'step');
      }
    }

    routeSections() {
      const stack = this.layout === 'stack', tight = this.layout === 'compact';
      const w = stack ? 254 : tight ? 192 : 248;
      const h = stack ? 80 : tight ? 132 : 148;
      const gap = stack ? 32 : tight ? 40 : 72;
      const inset = stack ? 24 : tight ? 16 : 32;
      const items = stack ? Array.from(this.route.groups.keys(), id => this.sections.get(id)) : this.levelItems;
      const top = stack ? 14 : tight ? 24 : 32;
      const rows = stack ? items.length : 2;
      const cols = stack ? 1 : 3;
      const rowGap = stack ? gap : tight ? 60 : 72;
      const rowHeights = Array.from({length:rows}, (_, i) =>
        items.slice(i*cols, (i+1)*cols).some(s => this.route.groups.has(s.id)) ? h : 76);
      this.worldWidth = cols*w + (cols-1)*gap + inset*2;
      this.worldHeight = top*2 + rowHeights.reduce((a,b)=>a+b) + (rows-1)*rowGap;
      let y = top;
      for (const [i, item] of items.entries()) {
        const row = Math.floor(i / cols);
        const height = this.route.groups.has(item.id) ? h : 76;
        this.addItem(item, { x:inset + (i%cols)*(w+gap), y:y + (rowHeights[row]-height)/2, w, h:height });
        if ((i+1)%cols === 0) y += rowHeights[row]+rowGap;
      }
    }

    buildLevel() {
      this.items.clear();
      this.edges.clear();
      this.nodeLayer.replaceChildren();
      this.overlay.replaceChildren();
      for (const group of this.edgeLayer.querySelectorAll('g')) group.remove();
      const items = this.levelItems;
      this.layout = this.layoutMode();
      this.narrow = this.narrowRoot();
      this.clip.classList.toggle('is-narrow-root',this.narrow);
      this.clip.dataset.layout = this.layout;
      const localRoutes = this.levelType === 'process' ? this.state.sectionRoutes || [] : [];
      const { columns } = world;
      const overview = this.levelType === 'section';
      const w = overview ? 248 : card.width, h = overview ? 146 : card.height;
      this.clip.dataset.level = this.levelType;
      const modelLevel = this.levelType === 'model';
      const columnGap = modelLevel ? 42 : card.columnGap;
      const nodeWidth = modelLevel ? Math.min(items.length, columns) * (w + columnGap) - columnGap + 70 :
        overview ? 3*w + 2*columnGap + 74 : world.width;
      const laneWidth = localRoutes.length ? w + lane.separation : 0;
      const laneHeight = lane.heading + localRoutes.length * (lane.cardHeight + lane.gap);
      const rows = Math.max(1, Math.ceil(items.length / columns));
      const compact = rows > 2;
      const top = compact || overview ? 36 : world.top;
      const bottom = compact || overview ? 40 : world.bottom;
      const rowHeight = h + (compact ? 62 : card.rowGap);
      const contentHeight = top + (rows - 1) * rowHeight + h + bottom;
      this.worldHeight = Math.max(world.minHeight, contentHeight, laneHeight + lane.inset * 2);
      this.worldWidth = nodeWidth + laneWidth;
      const firstRow = top + (this.worldHeight - contentHeight) / 2;
      this.laneHeading = null;
      this.clip.classList.toggle('has-steps',!!this.stepSection);
      if (this.narrow) this.freeSections();
      else if (this.stepSection) this.routeSteps();
      else if (this.layout) this.routeSections();
      this.scene.style.width = this.worldWidth + 'px';
      this.scene.style.height = this.worldHeight + 'px';
      this.edgeLayer.setAttribute('viewBox', '0 0 ' + this.worldWidth + ' ' + this.worldHeight);
      this.lane.hidden = !laneWidth;
      this.clip.classList.toggle('has-route-lane', Boolean(laneWidth));
      this.empty.hidden = Boolean(items.length);
      this.empty.replaceChildren();
      if (!items.length) {
        this.empty.append(make('strong', '', 'Связанных блоков пока нет'));
      }
      if (!this.layout && !this.narrow) items.forEach((item, index) => {
        const row = Math.floor(index / columns), column = index % columns;
        const inRow = Math.min(columns, items.length - row * columns);
        const groupWidth = inRow * w + (inRow - 1) * columnGap;
        const x = laneWidth + (nodeWidth - groupWidth) / 2 + column * (w + columnGap);
        const y = firstRow + row * rowHeight;
        this.addItem(item, { x, y, w, h });
      });
      if (laneWidth) {
        const center = (this.worldHeight - laneHeight) / 2;
        this.laneHeading = {x:lane.inset/2, y:center, w:w+lane.inset, h:lane.heading-18};
        Object.assign(this.lane.style, {
          left: (lane.inset / 2) + 'px', top: center + 'px',
          width: (w + lane.inset) + 'px', height: laneHeight + 'px'
        });
        localRoutes.forEach((route, i) => this.addItem(route, {
          x: lane.inset, y: center + lane.heading - 10 + i * (lane.cardHeight + lane.gap),
          w, h: lane.cardHeight
        }, 'scenario'));
      }
      if (!modelLevel) this.makeConnections(localRoutes);
      this.edgeLayer.append(this.overlay);
    }

    addItem(item, rect, type = this.levelType) {
      const key = type === 'scenario' ? type : item.sectionId || item.id;
      const colors = accent[key] || accent.overview;
      const node = make('button', 'graph-node graph-' + type);
      node.type = 'button';
      node.dataset.mapInteractive = 'true';
      node.dataset.id = item.id;
      const { x, y, w, h } = rect;
      Object.assign(node.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      for (const [i, name] of ['--node-bg', '--node-ink', '--node-border'].entries()) node.style.setProperty(name, colors[i]);
      const title = make('span', 'graph-node-title');
      const name = make('strong', '', item.title);
      if (type === 'section') {
        name.replaceChildren(make('span','graph-full-title',item.title),
          make('span','graph-short-title',shortTitles[item.id] || item.title));
      }
      title.append(icon(key), name);
      const description = make('span', 'graph-node-desc', item.summary || item.goal || item.trigger || item.description);
      description.title = item.description || description.textContent;
      let label;
      if (type === 'step') label = 'BPMN ' + item.modelId;
      else if (type === 'scenario') {
        const members = new Set((item.related || []).map(relation => relation.to));
        label = processCount(members.size) + ' в разделе';
      } else if (type === 'model') {
        label = item.id + ' · ' + (item.kind === 'state' ? 'Жизненный цикл' : 'Процесс');
      } else {
        const models = modelCount(item.modelIds.length);
        label = type === 'process' ? models : item.processIds.length
          ? processCount(item.processIds.length) + ' · ' + models
          : overviewCount(item.modelIds.length);
      }
      const meta = make('span', 'graph-node-meta', label);
      const badge = make('span', 'graph-node-badge');
      badge.hidden = true;
      node.append(title, description);
      const caption = this.layout && routeLabels[this.state.route.id]?.[item.id];
      if (caption) node.append(make('span','graph-route-caption',caption));
      node.append(meta, badge);
      node.title = [item.title, description.textContent].filter(Boolean).join('\n');
      const highlight = () => this.trace(item.id);
      node.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') highlight(); });
      node.addEventListener('pointerleave', () => this.trace());
      node.addEventListener('blur', () => this.trace());
      const accessibleName = [item.title, caption, label].filter(Boolean).join('. ');
      node.setAttribute('aria-label', accessibleName);
      node.addEventListener('click', () => {
        if (type === 'step') this.options.onRouteSection(item.sectionId,item.id);
        else if (type === 'section' && this.route?.targets.has(item.id) && this.options.onRouteSection) {
          this.options.onRouteSection(item.id, this.route.targets.get(item.id));
        } else this.options.onSelect?.(type, item.id);
      });
      node.addEventListener('focus', () => {
        if (!node.matches(':focus-visible')) return;
        highlight();
        const box = node.getBoundingClientRect(), clip = this.clip.getBoundingClientRect();
        if (box.left < clip.left || box.right > clip.right || box.top < clip.top || box.bottom > clip.bottom - 49) this.focus(type, item.id);
      });
      this.nodeLayer.append(node);
      this.items.set(item.id, { item, type, element: node, badge, rect, accessibleName });
    }

    trace(id, connection) {
      const neighbours = new Set();
      const active = Boolean(id || connection) && this.edges.size > 0;
      for (const [key, edge] of this.edges) {
        const match = active && (connection ? key === connection : id === edge.from || id === edge.to);
        if (match) { neighbours.add(edge.from); neighbours.add(edge.to); }
        for (const el of [edge.path, edge.badge, edge.halo]) {
          el.classList.toggle('on-path', match);
          el.classList.toggle('off-path', active && !match);
        }
        if (!edge.membership) {
          const color = match || edge.path.classList.contains('is-active') ? 'active' : 'edge';
          edge.path.setAttribute('marker-end', 'url(#atlas-' + this.instance + '-' + color + ')');
        }
      }
      for (const [key, entry] of this.items) {
        entry.element.classList.toggle('on-path', neighbours.has(key));
      }
      const edge = this.edges.get(connection);
      const item = this.items.get(id)?.item;
      this.options.onTrace?.(edge ? [edge.from, edge.to].map(k => this.items.get(k).item.title).join(edge.membership ? ' · ' : ' → ') :
        item ? item.title + (item.summary ? ' · ' + item.summary : '') : '');
    }

    makeConnections(localRoutes) {
      const loc = p => this.level ? p : this.processes.get(p)?.sectionId;
      const grouped = new Map();
      const add = (from, to, relation) => {
        if (!from || !to || from === to || !this.items.has(from) || !this.items.has(to)) return;
        const key = pairKey(from, to);
        // On the scenario overview a reverse dependency between sections
        // would look like a return step, especially on the narrow map.
        if (this.layout && !this.route.branches.has(key)) return;
        if (!grouped.has(key)) grouped.set(key, { from, to, relations: [] });
        grouped.get(key).relations.push(relation);
      };
      if (this.stepSection) {
        for (const step of this.state.route.steps) {
          for (const edge of step.next) add(step.id,edge.stepId,{type:'scenario',transition:edge.type,label:edge.label || 'Далее'});
        }
      }
      for (const relation of this.data.relations) add(loc(relation.from), loc(relation.to), relation);
      if (!this.level) for (const relation of this.data.sectionRelations || []) add(relation.from, relation.to, relation);
      if (this.layout) {
        for (const relation of this.data.routeTransitions || []) {
          if (relation.routeId === this.state.route.id) add(relation.fromSection, relation.toSection, relation);
        }
      }
      if (this.levelType === 'process') {
        for (const relation of this.state.sectionScenarioConnections || []) add(relation.from, relation.to, relation);
        for (const route of localRoutes) {
          for (const relation of route.related || []) add(route.id, relation.to, relation);
        }
      }
      const rects = [...this.items.values()].map(item => item.rect);
      if (this.laneHeading) rects.push(this.laneHeading);
      const isMembership = group => group.relations[0].type === 'membership';
      const distance = ({ from, to }) => pathLength(this.items.get(from).rect, this.items.get(to).rect);
      const order = [...grouped].sort(([keyA, a], [keyB, b]) =>
        isMembership(a) - isMembership(b) || distance(a) - distance(b) || keyA.localeCompare(keyB));
      const anchors = [];
      const reserved = [];
      const membershipLayer = svg('g');
      const layer = svg('g');
      const labels = svg('g');
      order.forEach(([key, group], i) => {
        const a = this.items.get(group.from), b = this.items.get(group.to);
        const membership = isMembership(group);
        const reciprocal = grouped.has(pairKey(group.to, group.from));
        const fan = membership && localRoutes.length === 1 && a.item.related.length > 3;
        const column = this.levelItems.indexOf(b.item) % world.columns;
        const offset = fan ? Math.sign(b.rect.y-a.rect.y)*[15,18,40][column] :
          reciprocal ? (group.from < group.to ? -18 : 18) :
          this.narrow && group.from === 'simulation' ? -9 : this.levelType === 'section' ? 0 : (i % 5 - 2) * 10;
        const points = routeLine(a.rect, b.rect, rects, offset, reserved);
        if (!points) return;
        reserved.push(...segmentsOf(points));
        const types = [...new Set(group.relations.map(r => r.type))];
        const primaryTypes = types.filter(type => type !== 'scenario');
        const kind = types.length === 1 ? types[0] : primaryTypes.length === 1 ? primaryTypes[0] : 'mixed';
        const d = membership ? pathSvg(points) : connectionPath(points);
        const path = svg('path', { d, class: 'graph-edge edge-' + kind });
        if (!membership) path.setAttribute('marker-end', 'url(#atlas-' + this.instance + '-edge)');
        const halo = svg('path', { d, class: 'graph-edge-halo' });
        const hit = svg('path', { d, class: 'graph-edge-hit', 'data-map-interactive': 'true' });
        const count = group.relations.length;
        const anchor = lineLabel(points, anchors, rects, count > 1);
        anchors.push(anchor);
        const badge = svg('g', { class: 'graph-edge-badge' + (membership ? ' is-membership' : ''), tabindex: '0', role: 'button', 'data-map-interactive': 'true', transform: 'translate(' + anchor.x + ' ' + anchor.y + ')' });
        const name = count === 1 ? typeNames[kind] || 'Связь' : connectionCount(count);
        const endpoints = a.item.title + (membership ? ' · ' : ' → ') + b.item.title;
        badge.setAttribute('aria-label', endpoints + '. ' + name);
        const title = svg('title');
        title.textContent = endpoints + '. ' + group.relations.map(r => r.label || typeNames[r.type] || 'Связь').join(' · ');
        badge.append(title);
        if (count > 1) {
          badge.append(svg('rect', { x: -12, y: -10, width: 24, height: 20, rx: 7 }), svg('text', { y: 4.5, 'text-anchor': 'middle' }));
          badge.lastChild.textContent = count;
        } else {
          badge.append(svg('circle', { r: 4.5 }));
        }
        const show = () => this.stepSection ? this.options.onRouteSection(this.stepSection,group.to) :
          this.options.onRelations?.(group.relations, {
          from: group.from, to: group.to, fromType: a.type, toType: b.type
        });
        badge.addEventListener('click', show);
        badge.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(); }
        });
        hit.addEventListener('click', show);
        for (const el of [badge, hit]) {
          el.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') this.trace(null, key); });
          el.addEventListener('pointerleave', () => this.trace());
        }
        badge.addEventListener('focus', () => this.trace(null, key));
        badge.addEventListener('blur', () => this.trace());
        if (membership) membershipLayer.append(hit, path);
        else layer.append(halo, hit, path);
        labels.append(badge);
        this.edges.set(key, { ...group, membership, path, hit, badge, halo, points });
      });
      this.edgeLayer.append(membershipLayer, layer, labels);
    }

    decorate() {
      this.trace();
      const state = this.state;
      const modelLevel = this.levelType === 'model';
      const locate = id => this.level ? id : this.processes.get(id)?.sectionId;
      const participating = this.route?.groups || new Set(modelLevel ? state.scenarioModelIds : (state.scenarioProcessIds || []).map(locate));
      const visited = this.stepSection ? new Set(state.routeTrail) : new Set(modelLevel ? state.visitedModelIds : (state.visitedProcessIds || []).map(locate));
      const current = this.route?.current || (modelLevel ? state.currentModelId : locate(state.currentProcessId));
      const matches = modelLevel ? (state.modelMatches && new Set(state.modelMatches))
        : state.matches == null ? null : new Set([...state.matches].map(locate));
      const scenarioActive = state.scenarioActive ?? Boolean(participating.size);
      this.clip.classList.toggle('has-scenario', scenarioActive);
      const selected = this.findItem(state.selected?.type, state.selected?.id)?.item.id;
      for (const [id, node] of this.items) {
        const element = node.element;
        const route = node.type === 'scenario';
        const activeRoute = route && id === state.activeRouteId;
        const inScenario = activeRoute || participating.has(id);
        element.classList.toggle('is-selected', id === selected);
        element.classList.toggle('is-scenario', inScenario);
        element.classList.toggle('is-current', id === current);
        element.classList.toggle('is-visited', visited.has(id) && id !== current);
        element.classList.toggle('is-filtered', Boolean(!route && matches && !scenarioActive && !matches.has(id)));
        element.classList.toggle('is-muted', scenarioActive && !inScenario && id !== selected);
        element.setAttribute('aria-pressed', String(id === selected || activeRoute));
        if (id === current) element.setAttribute('aria-current', 'step');
        else element.removeAttribute('aria-current');
        const order = this.stepSection ? node.item.number : this.layout && this.route.numbers.get(id);
        const possible = this.layout && inScenario && !order;
        element.classList.toggle('is-branch', Boolean(possible));
        node.badge.hidden = this.layout ? !inScenario : id !== current && !(this.level && visited.has(id));
        node.badge.textContent = this.layout ? order || 'Вариант' :
          id === current ? 'Текущий шаг' : 'Просмотрено';
        const status = possible ? 'Возможная ветвь' : order ? 'Шаг ' + order : node.badge.textContent;
        element.setAttribute('aria-label', (node.badge.hidden ? '' : status + '. ') + node.accessibleName);
      }

      if (modelLevel) return;
      const pairs = new Map((state.scenarioPairs || []).map(([from, to]) => [pairKey(locate(from), locate(to)), [locate(from), locate(to)]]));
      this.overlay.replaceChildren();
      for (const [key, edge] of this.edges) {
        const related = state.showRelations && selected && (edge.from === selected || edge.to === selected);
        const within = edge.membership ? edge.from === state.activeRouteId :
          this.route ? this.route.branches.has(key) : pairs.has(key);
        const alternate = within && this.route && !edge.membership && !this.route.paths.has(key) &&
          (!this.stepSection || edge.relations.some(relation=>relation.transition === 'alternative'));
        for (const element of [edge.path, edge.badge, edge.halo]) {
          element.classList.toggle('is-active', within || Boolean(related));
          element.classList.toggle('is-branch', Boolean(alternate));
          element.classList.toggle('is-muted', scenarioActive && !within && !related);
        }
        if (!edge.membership) edge.path.setAttribute('marker-end', 'url(#atlas-' + this.instance + '-' + (within || related ? 'active' : 'edge') + ')');
      }
      const rects = [...this.items.values()].map(item => item.rect);
      const reserved = [...this.edges.values()].flatMap(edge => segmentsOf(edge.points));
      for (const [key, [a, b]] of pairs) {
        if (a === b || this.edges.has(key) || !this.items.has(a) || !this.items.has(b)) continue;
        const points = routeLine(this.items.get(a).rect, this.items.get(b).rect, rects, 15, reserved);
        if (!points) continue;
        const d = connectionPath(points);
        reserved.push(...segmentsOf(points));
        this.overlay.append(svg('path', { d, class: 'graph-edge-halo' }),
          svg('path', { d, class: 'graph-edge edge-scenario is-active', 'marker-end': 'url(#atlas-' + this.instance + '-active)' }));
      }
    }

    destroy() {
      this.observer.disconnect();
      this.container.replaceChildren();
    }
  }

  window.AtlasMap = AtlasMap;
}());

