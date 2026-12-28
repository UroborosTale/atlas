'use strict';

const $ = id => document.getElementById(id);
const screen = $('screen');
const registry = window.ATLAS_DATA;
if (!registry || !window.AtlasMap || !window.AtlasPages || !window.AtlasScenario) {
  $('boot-state').textContent = 'Не удалось загрузить атлас. Обновите страницу, чтобы повторить.';
  throw new Error('Atlas assets unavailable');
}

const { sections, models, processes, routes, relations, sectionRoutes, routeTransitions, version } = registry;
const byId = items => new Map(items.map(item => [item.id, item]));
const index = { section: byId(sections), model: byId(models), process: byId(processes), scenario: byId(routes) };
const titles = { home: 'Обзор', atlas: 'Карта процессов', processes: 'Процессы', models: 'UML-модели', scenarios: 'Сквозные сценарии', search: 'Поиск', 'not-found': 'Страница не найдена' };
const blankFilters = () => ({ section: '', scope: '', kind: '', status: '' });
const baseMap = () => ({ sectionId: null, processId: null, camera: null, selected: null, showRelations: false, around: null });
const base = () => ({ view: 'atlas', id: null, tab: 'overview', query: '', filters: blankFilters(), map: baseMap(), free: null, scenario: null });
let state = base();
let map = null;
let inspectorTrigger = null;
let relationPick = null;
let listKey = '';
let lastViewKey = '';
let previousViews = 0;
const originalState = history.state;

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  return node;
}

function control(label, callback, className = '') {
  const button = element('button', className, label);
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}

function anchor(view, id, label, options = {}) {
  const link = element('a', options.className, label);
  link.href = url(view, id, options);
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(view, id, options);
  });
  return link;
}

const announce = message => { $('announcement').textContent = message; };
const duplicate = value => value ? structuredClone(value) : null;
const currentRoute = () => index.scenario.get(state.scenario?.routeId);
const currentStep = () => currentRoute()?.steps.find(step => step.id === state.scenario.stepId);
const readable = value => value || 'Не указано в исходных материалах';
const plurals = new Intl.PluralRules('ru');
const numberLabel = (count, one, few, many) => count + ' ' + ({ one, few, many, other: many })[plurals.select(count)];
const schemeCount = count => numberLabel(count, 'UML-модель', 'UML-модели', 'UML-моделей');

function url(view, id, options = {}) {
  const params = new URLSearchParams();
  if (view === 'scenario') {
    params.set('scenario', id);
    if (options.step) params.set('step', options.step);
    if (options.path?.length) params.set('path', options.path.join(','));
  } else {
    if (view !== 'home' && !(view === 'atlas' && (options.section || options.process))) params.set('view', view);
    if (id) params.set('id', id);
    if (view === 'process' && options.tab && options.tab !== 'overview') params.set('tab', options.tab);
    if (view === 'search' && options.query) params.set('q', options.query);
    if (view === 'model' && options.part && options.part !== 'overview') params.set('part', options.part);
    if (view === 'model' && options.node) params.set('node', options.node);
  }
  if (view === 'atlas' || view === 'scenario') {
    if (options.section) params.set('section', options.section);
    if (options.process) params.set('process', options.process);
    if (view === 'atlas' && options.around) params.set('around', options.around);
  }
  return params.size ? '?' + params : './';
}

function currentUrl() {
  const { sectionId: section, processId: process } = state.map;
  if (state.view === 'atlas' && state.scenario) {
    return url('scenario', state.scenario.routeId, { step: state.scenario.stepId, path: state.scenario.trail, section, process });
  }
  if (state.view === 'not-found') return location.pathname + location.search;
  return url(state.view, state.id, { tab: state.tab, query: state.query, section, process, around: state.map.around, node:state.entry, part:state.entryPart });
}

function trailFor(route, stepId, requested) {
  if (requested.length && requested[0] === route.initialStepId && requested.at(-1) === stepId && requested.slice(1).every((id, i) => route.steps.find(s => s.id === requested[i])?.next.some(next => next.stepId === id))) return requested;
  const todo = [[route.initialStepId]];
  const seen = new Set();
  for (const trail of todo) {
    const id = trail.at(-1);
    if (id === stepId) return trail;
    if (seen.has(id)) continue;
    seen.add(id);
    const step = route.steps.find(item => item.id === id);
    for (const edge of step?.next || []) todo.push([...trail, edge.stepId]);
  }
  return null;
}

function fromUrl() {
  const next = base();
  const params = new URLSearchParams(location.search);
  const legacyModel = params.get('model');
  const mapLink = ['section', 'process', 'scenario', 'route', 'around'].some(key => params.has(key));
  const view = params.get('view') || (legacyModel ? 'model' : mapLink ? 'atlas' : 'home');
  const id = params.get('id') || legacyModel;
  const routeId = params.get('scenario') || (!legacyModel && params.get('route'));
  if (view === 'atlas') {
    const sectionId = params.get('section');
    const processId = params.get('process');
    const process = index.process.get(processId);
    if (sectionId && !index.section.has(sectionId)) return { ...next, view: 'not-found', id: sectionId };
    if (processId && !process) return { ...next, view: 'not-found', id: processId };
    next.map.sectionId = process?.sectionId || sectionId;
    next.map.processId = process?.id || null;
    const around = params.get('around');
    if (around && !routeId) {
      if (!index.process.has(around)) return { ...next, view:'not-found', id:around };
      next.map.around = around;
    }
  }
  if (routeId && view === 'atlas') {
    const route = index.scenario.get(routeId);
    if (!route) return { ...next, view: 'not-found', id: routeId };
    const requestedStep = params.get('step');
    const stepId = routeId === 'data' && ['data-launch', 'data-track'].includes(requestedStep) ?
      route.initialStepId : requestedStep;
    const trail = stepId ? trailFor(route, stepId, (params.get('path') || '').split(',').filter(Boolean)) : [];
    if (!trail) return { ...next, view: 'not-found', id: stepId };
    next.scenario = { routeId, stepId, trail, follow: true, complete: false };
    return next;
  }
  next.view = Object.hasOwn(titles, view) || Object.hasOwn(index, view) ? view : 'not-found';
  next.id = id;
  const entry = params.get('node');
  if (view === 'model' && index.model.get(id)?.nodes.some(([node])=>node===entry)) next.entry = entry;
  if (view === 'model' && Object.hasOwn(AtlasParts.byModel,id)) {
    const requested = params.get('part');
    const part = AtlasParts.byModel[id].parts.find(p=>p.key === requested);
    if (part && !part.visible.includes(next.entry)) next.entry = part.entry;
    next.entryPart = requested === 'full' ? 'full' : part?.key;
  }
  next.tab = ['overview', 'diagrams', 'io', 'relations'].includes(params.get('tab')) ? params.get('tab') : 'overview';
  next.query = params.get('q') || '';
  if (Object.hasOwn(index, view) && !index[view].has(id)) next.view = 'not-found';
  return next;
}

function persist(method = 'replaceState') {
  const snapshot = { atlasState: duplicate(state), previousViews, layoutVersion: version.id };
  history[method](snapshot, '', currentUrl());
}

function closeMenu() {
  document.body.classList.remove('menu-open');
  document.querySelector('.workspace').inert = false;
  portal.hideSearch();
  $('menu-toggle').setAttribute('aria-expanded', 'false');
}

function go(view, id = null, options = {}) {
  if (view === 'scenario') return startScenario(id);
  if (view === 'atlas' && options.section) return setLevel(options.section, options.process || null);
  if (view === 'home' || view === 'atlas') return portal.openRoot(view);
  const same = state.view === view && state.id === id;
  persist();
  state.fromRoute = view === 'model' && state.view === 'atlas' ? currentRoute()?.id : null;
  if (!same) {
    state.reader = null;
    state.entryPart = null;
    state.entry = view === 'model' ? options.node || currentStep()?.diagramNodes?.[id] || null : null;
  }
  // The previous history entry keeps the scenario and its branch for Back.
  state.scenario = null;
  state.free = null;
  if (state.view !== view && ['processes', 'models'].includes(view)) state.filters = blankFilters();
  state.view = index[view] && !index[view].has(id) ? 'not-found' : view;
  state.id = id;
  state.query = options.query ?? (view === 'search' ? state.query : '');
  state.tab = options.tab || 'overview';
  $('top-query').value = state.query;
  if (!same) previousViews += 1;
  closeMenu();
  render(!same);
  persist(same ? 'replaceState' : 'pushState');
}

function back() {
  if (previousViews > 0) history.back();
  else {
    const model = state.view === 'model' && index.model.get(state.id);
    const parent = model && index.process.get(model.processIds[0]);
    setLevel(model?.sectionId || index.process.get(state.id)?.sectionId || null,
      parent?.modelIds.length > 1 ? parent.id : null);
  }
}

let copyTimer;
function copy(view, id, options = {}) {
  if (view === 'model' && state.view === 'model' && state.id === id) {
    const guided = !!AtlasParts.byModel[id];
    options = { ...options, part:state.entryPart, node:guided ? state.entry : state.reader?.active || state.entry };
  }
  const href = new URL(url(view, id, options), location.href).href;
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(href).then(() => {
    const message = $('copy-notice');
    message.hidden = false;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { message.hidden = true; }, 2200);
    announce('Ссылка скопирована');
  }).catch(() => window.prompt('Скопируйте ссылку', href));
  else window.prompt('Скопируйте ссылку', href);
}

function activeMatches() {
  if (state.scenario) return null;
  const { section, kind, scope, status } = state.filters;
  if (!section && !kind && !scope && !status) return null;
  return processes.filter(p => (!section || section === p.sectionId) && (!scope || scope === p.scope) &&
    (!kind || p.modelIds.some(id => index.model.get(id)?.kind === kind)) &&
    (!status || p.documentationStatus === status || p.modelIds.some(id => index.model.get(id)?.documentationStatus === status))).map(p => p.id);
}

function updateChrome() {
  const path = index[state.view]?.get(state.id)?.title || titles[state.view];
  const sectionId = portal.navigation(path);
  document.querySelectorAll('.nav-link,.top-nav a').forEach(node => {
    const active = (node.dataset.view === 'atlas' ? state.view === 'atlas' && !state.scenario : node.dataset.view === state.view) ||
      (node.dataset.view === 'home' && state.view === 'section') ||
      (node.dataset.view === 'scenarios' && state.view === 'atlas' && state.scenario) ||
      (node.dataset.view === 'processes' && state.view === 'process') || (node.dataset.view === 'models' && state.view === 'model');
    if (active) node.setAttribute('aria-current', 'page');
    else node.removeAttribute('aria-current');
  });
  document.querySelectorAll('.section-link').forEach(node => {
    if (node.dataset.section === sectionId) node.setAttribute('aria-current', 'page');
    else node.removeAttribute('aria-current');
  });
}

function buildMapPage() {
  screen.innerHTML = '<div class="screen-header"><div><button type="button" id="atlas-level" class="button secondary atlas-back" hidden></button><h1 id="atlas-heading">Карта атласа</h1><p class="lead" id="map-summary"></p></div><div class="actions"><a id="atlas-description" class="button secondary" hidden></a></div></div>' +
    '<div class="atlas-toolbar" aria-label="Управление картой"><div class="filter-row" id="map-filters"></div><details class="legend"><summary>Легенда</summary><div class="legend-body"></div></details></div>' +
    '<div class="atlas-layout"><section class="map-workspace" aria-label="Область карты"><div id="map-host"></div><details id="accessible-map-list"><summary>Список объектов карты</summary><div id="map-object-list"></div></details></section><aside class="inspector" id="inspector" aria-label="Сведения об объекте" hidden></aside></div>' +
    '<section id="section-handoffs" class="section-handoffs" aria-label="Переходы сценария между разделами" hidden></section>' +
    '<section class="scenario-panel" id="scenario-panel" aria-label="Сквозной сценарий" hidden></section>';
  $('atlas-level').addEventListener('click', () => {
    setLevel(state.map.processId ? state.map.sectionId : null, null, { fit: false });
  });
  screen.prepend($('scenario-panel'));
  const connections = element('section','connections');
  connections.id = 'connections';
  connections.hidden = true;
  connections.setAttribute('aria-label','Связи выбранного процесса');
  $('map-host').after(connections);
  $('atlas-description').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const { processId, sectionId } = state.map;
    go(processId ? 'process' : 'section', processId || sectionId);
  });
  map = new window.AtlasMap($('map-host'), {
    onSelect: openAtlasNode,
    onRouteSection: selectRouteSection,
    onTrace: portal.trace,
    onBackground() { closeInspector(false); },
    onRelations(items, connection) {
      relationPick = { items, connection };
      inspectorTrigger = document.activeElement;
      renderInspector(true);
    },
    onCamera(camera) { state.map.camera = camera; }
  });
  listKey = '';
  buildFilters();
  portal.setupMap();
}

function buildSelect(label, choices, value, callback) {
  const box = element('label');
  box.append(element('span', '', label));
  const select = element('select');
  for (const [id, text] of choices) {
    select.append(new Option(text, id));
  }
  select.value = value || '';
  select.addEventListener('change', () => callback(select.value));
  box.append(select);
  return box;
}

function buildFilters() {
  const panel = $('map-filters');
  panel.append(buildSelect('Сценарий', [['', 'Выбрать сценарий'], ...routes.map(route => [route.id, route.title])], state.scenario?.routeId, id => id ? startScenario(id) : closeScenario()));
  const disclosure = element('details', 'filter-popover');
  disclosure.id = 'filter-popover';
  disclosure.append(element('summary', '', 'Фильтры'));
  const fieldset = element('fieldset', 'map-filter-fields');
  fieldset.id = 'map-filter-fields';
  fieldset.setAttribute('aria-label', 'Фильтры свободной карты');
  fieldset.append(
    buildSelect('Раздел', [['', 'Все разделы'], ...sections.map(section => [section.id, section.title])], state.filters.section, value => filter('section', value)),
    buildSelect('Происхождение', [['', 'Все материалы'], ['current', 'Текущая система'], ['poly', 'Интеграция Poly']], state.filters.scope, value => filter('scope', value)),
    buildSelect('Тип UML', [['', 'Все типы'], ['activity', 'Диаграмма деятельности'], ['state', 'Диаграмма состояний']], state.filters.kind, value => filter('kind', value))
  );
  if (processes.some(p => p.documentationStatus) || models.some(m => m.documentationStatus)) {
    fieldset.append(buildSelect('Документация', [['', 'Любое состояние'], ['needs-clarification', 'Требует уточнения']], state.filters.status, value => filter('status', value)));
  }
  fieldset.append(control('Сбросить', () => {
      state.filters = blankFilters();
      renderMapPage();
      persist();
    })
  );
  disclosure.append(fieldset);
  panel.append(disclosure);
  const status = element('span', 'meta');
  status.id = 'filter-status';
  status.setAttribute('aria-live', 'polite');
  panel.append(status);
  const steps = control('К шагам', () => {
    const target = $('scenario-panel').querySelector('.scenario-sheet');
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  });
  steps.id = 'scenario-steps-jump';
  steps.hidden = true;
  panel.append(steps);
}

function filter(name, value) {
  if (Object.hasOwn(state.filters, name)) state.filters[name] = value;
  render();
  persist();
}

function renderMapPage() {
  if (!map) buildMapPage();
  const route = currentRoute(), step = currentStep(), matches = activeMatches();
  screen.classList.toggle('route-active', !!route);
  screen.classList.toggle('route-nested', !!route && !!state.map.sectionId);
  // Its visibility also changes the map height. Set it before restoring the camera.
  $('scenario-panel').hidden = !route;
  const section = index.section.get(state.map.sectionId);
  const process = index.process.get(state.map.processId);
  const modelIds = process?.modelIds || (section && !section.processIds.length ? section.modelIds : null);
  const modelMatches = modelIds && matches && modelIds.filter(id => {
    const model = index.model.get(id);
    const { section, kind, scope, status } = state.filters;
    return (!section || model.sectionId === section || process?.sectionId === section) &&
      (!kind || model.kind === kind) && (!scope || model.scope === scope) &&
      (!status || model.documentationStatus === status);
  });
  const level = route ? 'h2' : 'h1';
  if ($('atlas-heading').localName !== level) {
    const heading = element(level);
    heading.id = 'atlas-heading';
    $('atlas-heading').replaceWith(heading);
  }
  const around = index.process.get(state.map.around);
  $('atlas-heading').textContent = around ? 'Связи процессов' : process?.title || section?.title || titles.atlas;
  $('atlas-level').hidden = !section || !!around;
  $('atlas-level').textContent = process ? 'К разделу' : 'К общей карте';
  const description = $('atlas-description');
  description.hidden = !section || !!around;
  if (section) {
    description.textContent = process ? 'О процессе' : 'О разделе';
    description.href = url(process ? 'process' : 'section', process?.id || section.id);
  }
  $('map-summary').textContent = process ? schemeCount(modelIds.length) + ' · Выберите схему, чтобы открыть её' :
    section ? (section.processIds.length ? numberLabel(section.processIds.length, 'процесс', 'процесса', 'процессов') + ' · ' : '') + schemeCount(section.modelIds.length)
    : numberLabel(sections.length, 'раздел', 'раздела', 'разделов') + ' · ' + numberLabel(processes.length, 'процесс', 'процесса', 'процессов') + ' · ' + schemeCount(models.length);
  $('map-filters').querySelector('select').value = route?.id || '';
  if (around) $('map-summary').textContent = 'Выберите соседний процесс, чтобы проследить передачу данных и вызовы.';
  $('scenario-steps-jump').hidden = !route;
  const filters = $('map-filter-fields');
  filters.disabled = Boolean(route);
  [...filters.querySelectorAll('select')].forEach((select, i) => { select.value = state.filters[['section', 'scope', 'kind', 'status'][i]] || ''; });
  const choices = [...filters.querySelectorAll('select')].filter(select => select.value).map(select => select.selectedOptions[0].textContent);
  $('filter-popover').querySelector('summary').textContent = 'Фильтры' + (choices.length ? ' · ' + choices.length : '');
  $('filter-status').textContent = route ? 'Фильтры приостановлены' : matches ? choices.join(' · ') + ' · ' +
    (modelMatches ? schemeCount(modelMatches.length) : numberLabel(matches.length, 'процесс', 'процесса', 'процессов')) : '';
  const processIds = route ? [...new Set(route.steps.map(s => s.processId).filter(Boolean))] : [];
  const confirmed = route ? routeTransitions.filter(edge => edge.routeId === route.id) : [];
  const scenarioPairs = confirmed.map(edge => [edge.from, edge.to]);
  const localRoutes = section && !modelIds ? sectionRoutes[section.id] : [];
  const localTransitions = localRoutes.length ? routeTransitions.filter(edge =>
    edge.fromSection === section.id && edge.toSection === section.id) : [];
  const visitedSteps = state.scenario?.trail.map(id => route.steps.find(s => s.id === id)).filter(Boolean) || [];
  const mapState = { sectionId: section?.id || null, processId: process?.id || null, selected: state.map.selected, scenarioProcessIds: processIds,
    route, currentStepId: step?.id, routeTrail: state.scenario?.trail || [],
    scenarioPairs, scenarioActive: Boolean(route), currentProcessId: step?.processId || null, activeRouteId: route?.id,
    sectionRoutes: localRoutes, sectionScenarioConnections: localTransitions,
    scenarioModelIds: route?.steps.map(s => s.modelId).filter(Boolean) || [], currentModelId: step?.modelId || null,
    visitedProcessIds: visitedSteps.map(s => s.processId).filter(Boolean),
    visitedModelIds: visitedSteps.map(s => s.modelId).filter(Boolean), modelMatches,
    stepNumber: step ? route.steps.indexOf(step) + 1 : null, matches, showRelations: state.map.showRelations,
    camera: state.map.camera };
  map.render(mapState);
  $('connections').hidden = !around;
  if (around) AtlasConnections.render($('connections'), around, {explore: exploreConnections});
  renderObjectList(section, process, modelIds, modelMatches, matches, localRoutes);
  renderInspector();
  renderSectionHandoffs(section, modelIds ? [] : confirmed);
  window.AtlasScenario.render($('scenario-panel'), state.scenario || {}, scenarioApi);
  portal.refreshMap();
}

function renderObjectList(section, process, modelIds, modelMatches, matches, localRoutes) {
  const key = [state.scenario?.routeId,section?.id, process?.id, modelMatches?.join(',') ?? '*', matches?.join(',') ?? '*'].join('|');
  if (key === listKey) return;
  listKey = key;
  const target = $('map-object-list');
  target.replaceChildren();
  const type = modelIds ? 'model' : section ? 'process' : 'section';
  const items = type === 'model' ? modelIds.filter(id => !modelMatches || modelMatches.includes(id)).map(id => index.model.get(id)) :
    type === 'process' ? section.processIds.filter(id => !matches || matches.includes(id)).map(id => index.process.get(id)) :
      sections.filter(s => !matches || s.processIds.some(id => matches.includes(id)) || (state.filters.section === s.id && !s.processIds.length));
  if (!items.length && !localRoutes.length) target.append(element('p', 'empty', 'По выбранным условиям объектов нет.'));
  for (const item of items) target.append(portal.card(type, item));
  if (localRoutes.length) {
    target.append(element('h2', '', 'Сквозные сценарии раздела'));
    for (const route of localRoutes) target.append(portal.card('scenario', route));
  }
}

function renderSectionHandoffs(section, transitions) {
  const root = $('section-handoffs');
  const handoffs = section ? transitions.filter(edge =>
    edge.fromSection !== edge.toSection && (edge.fromSection === section.id || edge.toSection === section.id)) : [];
  root.hidden = !handoffs.length;
  root.replaceChildren();
  if (!handoffs.length) return;

  const grid = element('div', 'atlas-child-grid');
  for (const edge of handoffs) {
    const outgoing = edge.fromSection === section.id;
    const remoteSection = index.section.get(outgoing ? edge.toSection : edge.fromSection);
    const from = index.process.get(edge.from);
    const to = index.process.get(edge.to);
    const card = control('', () => {
      setStep(outgoing ? edge.toStep : edge.fromStep);
      if (!state.scenario.follow) focusStep();
      $('atlas-heading').tabIndex = -1;
      $('atlas-heading').focus({ preventScroll: true });
    }, 'atlas-child-card');
    const direction = outgoing ? 'Переход в раздел «' : 'Переход из раздела «';
    card.append(element('span', 'atlas-card-meta', direction + remoteSection.title + '»'),
      element('strong', '', from.title + ' → ' + to.title), element('span', 'atlas-card-meta', edge.label));
    grid.append(card);
  }
  root.append(element('h2', '', 'Переходы сценария между разделами'), grid);
}

function exploreConnections(id) {
  const owner = index.model.get(state.map.selected?.id)?.processIds[0];
  const seed = id || state.map.around || state.map.processId || (state.map.selected?.type === 'process' && state.map.selected.id)
    || owner || currentStep()?.processId || index.section.get(state.map.sectionId || state.filters.section)?.processIds[0]
    || 'live-markets';
  if (!index.process.has(seed) || (state.view === 'atlas' && seed === state.map.around)) return;
  persist();
  if (state.view !== 'atlas') state.map = baseMap();
  state.view = 'atlas';
  state.id = null;
  state.scenario = null;
  state.free = null;
  state.map.around = seed;
  state.map.selected = null;
  relationPick = null;
  previousViews++;
  render();
  persist('pushState');
  $('connections').querySelector('h2')?.focus({preventScroll:true});
  window.scrollTo(0,0);
}

function stepsInSection(sectionId) {
  return currentRoute()?.steps.filter(step => (index.process.get(step.processId)?.sectionId ||
    index.model.get(step.modelId)?.sectionId) === sectionId) || [];
}

function selectRouteSection(id, stepId) {
  const members = stepsInSection(id);
  if (!members.length) return setLevel(id);
  const step = currentStep();
  const outgoing = step?.next.filter(edge => members.some(s=>s.id===edge.stepId)) || [];
  const target = members.find(s=>s.id===stepId) || members.find(s=>s.id===step?.id) ||
    (outgoing.length===1 ? members.find(s=>s.id===outgoing[0].stepId) : members[0]);
  // Picking a section should never decide between two parallel outcomes.
  const candidates = outgoing.length > 1 || (members.length > 1 && currentRoute().id === 'data');
  if (candidates && !members.includes(step)) {
    state.scenario.pickSection = id;
    renderMapPage();
  } else if (target !== step) {
    const visited = state.scenario.trail.lastIndexOf(target.id);
    if (visited >= 0 && !outgoing.some(e=>e.stepId===target.id)) scenarioApi.rewind(visited);
    else setStep(target.id);
  } else if (state.scenario.pickSection) {
    state.scenario.pickSection = null;
    renderMapPage();
  }
  portal.exitExpanded();
  const panel = $('scenario-panel').querySelector('.scenario-sheet');
  if (matchMedia('(max-width: 979px)').matches) panel.scrollIntoView({block:'start'});
  panel.querySelector('h2,button')?.focus({preventScroll:true});
}

function openAtlasNode(type, id) {
  const item = index[type]?.get(id);
  if (!item) return;
  if (type === 'section' && state.scenario && stepsInSection(id).length) return selectRouteSection(id);
  if (type === 'section') return setLevel(id);
  if (type === 'model') return go('model', id);
  if (type === 'scenario') return startScenario(id);
  const modelIds = item.modelIds;
  if (modelIds.length === 1) return go('model', modelIds[0]);
  if (modelIds.length === 0) return go('process', id);
  return setLevel(item.sectionId, id);
}

function setLevel(sectionId, processId = null, { fit = true } = {}) {
  if (state.view === 'atlas' && !state.map.around && state.map.sectionId === sectionId && state.map.processId === processId) {
    closeMenu();
    closeInspector(false);
    return;
  }
  persist();
  state.view = 'atlas';
  state.id = null;
  state.map = { ...baseMap(), sectionId, processId };
  relationPick = null;
  previousViews += 1;
  closeMenu();
  render();
  if (fit) map.fit();
  persist('pushState');
  window.scrollTo(0, 0);
  $('atlas-heading').tabIndex = -1;
  $('atlas-heading').focus({ preventScroll: true });
}

function closeInspector(focus = true) {
  if (!state.map.selected && !relationPick) return;
  const previous = state.map.selected;
  state.map.selected = null;
  state.map.showRelations = false;
  relationPick = null;
  renderMapPage();
  persist();
  if (focus) {
    if (inspectorTrigger?.isConnected && !inspectorTrigger.closest('#inspector')) inspectorTrigger.focus();
    else if (previous) map.focusNode?.(previous.type, previous.id);
  }
  inspectorTrigger = null;
}

function fact(parent, label, value) {
  const group = element('div');
  group.append(element('dt', '', label), element('dd', '', readable(value)));
  parent.append(group);
}

function childCard(type, item, detail) {
  const card = control('', () => openAtlasNode(type, item.id), 'atlas-child-card');
  if (type === 'model') card.append(element('span', 'atlas-card-meta', item.id));
  card.append(element('strong', '', item.title), element('span', 'atlas-card-meta', detail));
  return card;
}

const modelKind = model => model.kind === 'state' ? 'Диаграмма состояний' : 'Диаграмма деятельности';

function renderInspector(focus = false) {
  const root = $('inspector');
  if (state.map.around) { root.hidden = true; root.replaceChildren(); return; }
  const selected = state.map.selected;
  const item = index[selected?.type]?.get(selected?.id);
  if (!item && !relationPick) { root.hidden = true; root.replaceChildren(); return; }
  const key = relationPick ? 'relation:' + relationPick.items?.map(r => r.id).join(',') : selected.type + ':' + selected.id + ':' + state.map.showRelations;
  if (!root.hidden && root.dataset.key === key) return;
  root.dataset.key = key;
  root.hidden = false;
  root.replaceChildren();
  const head = element('div', 'page-heading');
  const heading = element('h2', '', relationPick ? 'Связи на карте' : item.title);
  heading.tabIndex = -1;
  head.append(heading, control('Закрыть', () => closeInspector(), 'secondary'));
  root.append(head);
  if (relationPick) {
    appendRelations(root, relationPick.items);
  } else if (selected.type === 'section') {
    const count = item.processIds.length;
    root.append(element('p', 'lead', item.description), element('p', 'meta', (count ? numberLabel(count, 'процесс', 'процесса', 'процессов') + ' · ' : '') + schemeCount(item.modelIds.length)));
    const actions = element('div', 'actions');
    actions.append(control('Открыть раздел', () => setLevel(item.id), 'primary'), anchor('section', item.id, 'О разделе', { className: 'button secondary' }));
    root.append(actions);
    const list = element('div', 'atlas-child-grid');
    for (const id of item.processIds) {
      const process = index.process.get(id);
      list.append(childCard('process', process, schemeCount(process.modelIds.length)));
    }
    if (!count) {
      for (const id of item.modelIds) {
        const model = index.model.get(id);
        list.append(childCard('model', model, modelKind(model)));
      }
    }
    root.append(list);
  } else if (selected.type === 'model') {
    root.append(element('p', 'meta', item.id + ' · ' + modelKind(item)));
    const actions = element('div', 'actions');
    actions.append(anchor('model', item.id, 'Открыть UML-схему', { className: 'button primary' }), control('Копировать ссылку', () => copy('model', item.id), 'secondary'));
    root.append(actions);
    const facts = element('dl', 'facts');
    fact(facts, 'Запуск', item.trigger);
    fact(facts, 'Входы', item.inputs);
    fact(facts, 'Результат', item.outputs);
    root.append(facts);
    if (item.processIds.length) {
      const list = element('div', 'atlas-child-grid');
      list.append(...item.processIds.map(id => childCard('process', index.process.get(id), 'Связанный процесс')));
      root.append(element('h3', '', 'Процессы'), list);
    }
  } else {
    const section = index.section.get(item.sectionId);
    root.append(element('p', 'meta', item.id + ' · ' + section.title), element('p', 'lead', item.goal));
    if (item.documentationStatus === 'needs-clarification') root.append(element('p', 'status', 'Требует уточнения'));
    const actions = element('div', 'actions');
    actions.append(control(item.modelIds.length === 1 ? 'Открыть UML-схему' : 'Модели на карте', () => openAtlasNode('process', item.id), 'primary'),
      anchor('process', item.id, 'Открыть процесс', { className: 'button secondary' }),
      control('Копировать ссылку', () => copy('process', item.id), 'secondary'));
    const related = control(state.map.showRelations ? 'Скрыть связи' : 'Показать связи', () => {
      state.map.showRelations = !state.map.showRelations;
      renderMapPage();
      if (state.map.showRelations) $('inspector').querySelector('.relation-list')?.focus({ preventScroll: true });
    }, 'secondary');
    actions.append(related, control('Входящие и исходящие', () => exploreConnections(item.id), 'secondary'));
    root.append(actions);
    if (state.map.showRelations) appendRelations(root, relations.filter(r => r.from === item.id || r.to === item.id));
    const facts = element('dl', 'facts');
    fact(facts, 'Запуск', item.trigger);
    fact(facts, 'Входы', item.inputs);
    fact(facts, 'Выходы', item.outputs);
    fact(facts, 'Участники', item.participants?.join(', '));
    root.append(facts);
    const modelCards = item.modelIds.map(id => {
      const model = index.model.get(id);
      return childCard('model', model, modelKind(model));
    });
    const routeCards = routes.filter(r => r.steps.some(s => s.processId === item.id)).map(r => anchor('scenario', r.id, r.title, { className: 'atlas-child-card' }));
    for (const [label, cards] of [['UML-модели', modelCards], ['Сквозные сценарии', routeCards]]) {
      if (!cards.length) continue;
      const grid = element('div', 'atlas-child-grid');
      grid.append(...cards);
      root.append(element('h3', '', label), grid);
    }
  }
  if (focus) heading.focus({ preventScroll: true });
}

function appendRelations(root, items = []) {
  const list = element('div', 'relation-list');
  list.tabIndex = -1;
  if (!items.length) list.append(element('p', 'empty', 'Для этого объекта нет подтверждённых непосредственных связей.'));
  for (const item of items) {
    const row = element('section', 'record');
    const members = element('div', 'actions');
    const types = item.type === 'membership' ? ['scenario', 'process'] :
      item.from in sectionRoutes ? ['section', 'section'] : ['process', 'process'];
    const from = index[types[0]].get(item.from);
    const to = index[types[1]].get(item.to);
    if (from && to) {
      members.append(anchor(types[0], from.id, from.title), element('span', 'meta', item.type === 'membership' ? '· включает ·' : '→'),
        anchor(types[1], to.id, to.title));
    }
    row.append(element('strong', '', item.label), members);
    if (item.routeId && item.type !== 'membership') {
      row.append(anchor('scenario', item.routeId, 'Сценарий · ' + index.scenario.get(item.routeId).title));
    }
    if (item.type === 'membership') {
      const stepIds = new Set(item.stepIds);
      const route = index.scenario.get(item.routeId);
      const steps = route.steps.filter(step => stepIds.has(step.id)).map(step => step.title);
      if (steps.length) row.append(element('p', 'meta', steps.join(' · ')));
    }
    if (index.model.has(item.modelId)) row.append(anchor('model', item.modelId, 'UML-модель ' + item.modelId));
    else if (item.source) row.append(element('p', 'meta', item.source));
    list.append(row);
  }
  root.append(list);
}

function showOnMap(type, id) {
  if (type === 'scenario') return startScenario(id);
  const item = index[type]?.get(id);
  if (!item) return;
  persist();
  if (state.view !== 'atlas') previousViews += 1;
  state.view = 'atlas';
  state.id = null;
  const owner = type === 'model' ? index.process.get(item.processIds[0]) : null;
  state.map = { ...baseMap(),
    sectionId: owner?.sectionId || item.sectionId || null,
    processId: owner?.id || null, selected: { type, id } };
  relationPick = null;
  closeMenu();
  render();
  portal.showGraph();
  map.fit();
  map.focus(type, id);
  window.scrollTo(0, 0);
  renderInspector(true);
  $('inspector').querySelector('h2')?.focus({ preventScroll: true });
  persist('pushState');
}

function startScenario(id, sectionId) {
  const route = index.scenario.get(id);
  if (!route) return;
  closeMenu();
  if (!sectionId && (state.view !== 'atlas' || state.map.processId || !(sectionRoutes[state.map.sectionId] || []).some(r => r.id === id))) {
    sectionId = null;
  } else if (!sectionId) sectionId = state.map.sectionId;
  const changeSection = state.map.sectionId !== sectionId || state.map.processId;
  if (state.view === 'atlas' && state.scenario?.routeId === id && !changeSection) return;
  persist();
  const returnTo = state.view === 'atlas' ? state.scenario?.returnTo : {view: state.view, id: state.id, tab: state.tab};
  if (!state.scenario) state.free = duplicate(state.map);
  if (changeSection || state.map.around || state.map.selected) state.map = { ...baseMap(), sectionId };
  state.view = 'atlas';
  state.id = null;
  state.scenario = { routeId: id, stepId: null, trail: [], follow: state.scenario?.follow ?? true, complete: false, returnTo, freeMode:state.scenario ? state.scenario.freeMode : state.mapMode };
  state.mapMode = 'map';
  relationPick = null;
  previousViews += 1;
  render();
  persist('pushState');
  announce('Выбран сценарий ' + route.title);
  portal.revealScenario();
}

function closeScenario() {
  if (!state.scenario) return;
  persist();
  const returnTo = state.scenario.returnTo;
  state.mapMode = state.scenario.freeMode;
  state.scenario = null;
  state.map = duplicate(state.free) || baseMap();
  state.free = null;
  if (returnTo) Object.assign(state, returnTo);
  relationPick = null;
  previousViews += 1;
  render(true);
  persist('pushState');
  $('map-filters')?.querySelector('select')?.focus({ preventScroll: true });
  window.scrollTo(0,0);
}

function focusStep() {
  const step = currentStep();
  if (!step || !map) return;
  const process = index.process.get(step.processId);
  const sectionId = process?.sectionId || index.model.get(step.modelId)?.sectionId;
  if (state.map.processId && step.modelId && index.process.get(state.map.processId).modelIds.includes(step.modelId)) {
    map.focus('model', step.modelId);
    persist();
    return;
  }
  if (state.map.processId) {
    state.map.processId = null;
    state.map.camera = null;
    renderMapPage();
    updateChrome();
  }
  if (state.map.sectionId && state.map.sectionId !== sectionId) {
    state.map.sectionId = sectionId;
    state.map.camera = null;
    renderMapPage();
    updateChrome();
  }
  if (state.map.sectionId) {
    if (process) map.focus('process', step.processId);
    else map.focus('model', step.modelId);
  } else map.fit();
  persist();
}

function setStep(stepId, backwards = false) {
  const route = currentRoute(), scenario = state.scenario;
  if (!route || (route.mode && ['overview', 'survey'].includes(route.mode))) return;
  scenario.pickSection = null;
  if (backwards) {
    if (scenario.complete) scenario.complete = false;
    else if (scenario.trail.length < 2) return;
    else scenario.trail.pop();
  } else {
    const outgoing = currentStep()?.next || [];
    if (outgoing.some(edge => edge.stepId === stepId)) {
      scenario.trail = [...scenario.trail, stepId];
    } else {
      const path = trailFor(route, stepId, []);
      if (!path) return;
      scenario.trail = path;
    }
    scenario.complete = false;
  }
  scenario.stepId = scenario.trail.at(-1);
  renderMapPage();
  if (scenario.follow) focusStep();
  announce('Текущий шаг. ' + (currentStep()?.title || ''));
  persist();
}

const scenarioApi = {
  step: setStep, previous: () => setStep(null, true), closeScenario, startScenario,
  openProcess: id => go('process', id),
  openModel(id) {
    go('model', id);
  },
  openSection: id => setLevel(id),
  overview: () => setLevel(null),
  section: () => state.map.sectionId,
  stepsInSection,
  dismissPick() { state.scenario.pickSection = null; renderMapPage(); persist(); },
  rewind(at) {
    const scenario = state.scenario;
    if (!scenario?.trail[at]) return;
    scenario.trail = scenario.trail.slice(0,at+1);
    scenario.stepId = scenario.trail[at];
    scenario.complete = false;
    scenario.pickSection = null;
    renderMapPage();
    if (scenario.follow) focusStep();
    persist();
  },
  follow(value) { state.scenario.follow = value; renderMapPage(); if (value) focusStep(); persist(); },
  focusStep() {
    portal.showGraph();
    focusStep();
    const graph = $('map-host');
    graph.scrollIntoView({ block: 'center' });
    graph.querySelector('.graph-viewport')?.focus({ preventScroll: true });
  },
  finish() { state.scenario.complete = true; renderMapPage(); persist(); },
  copyStep() { const s = state.scenario; copy('scenario', s.routeId, { step: s.stepId, path: s.trail }); }
};

const pageApi = {
  icon: portal.icon,
  getReader() { return state.reader?.modelId === state.id ? state.reader : null; },
  saveReader(snapshot) {
    if (state.view !== 'model' || state.id !== snapshot.modelId) return;
    state.reader = snapshot;
    if (snapshot.part) {
      state.entryPart = snapshot.part;
      state.entry = snapshot.part === 'overview' ? null : snapshot.active;
    }
    persist();
  },
  entryPart() { return state.entryPart; },
  entryNode(modelId) { return state.id === modelId ? state.entry : null; },
  exploreConnections,
  go, back, showOnMap, copy, url, startScenario, filter,
  query(value) {
    state.query = value;
    $('top-query').value = value;
    render();
    persist();
  }
};

function render(focus = false) {
  portal.exitExpanded();
  document.body.dataset.view = state.view;
  if (state.view !== 'atlas') screen.classList.remove('route-active','route-nested');
  updateChrome();
  const key = state.view + ':' + (state.id || '');
  if (state.view === 'atlas') renderMapPage();
  else {
    if (map) { map.destroy(); map = null; }
    if (state.view === 'home') renderOverview();
    else {
      window.AtlasPages.render(screen, state, pageApi);
      if (state.view === 'model' && state.fromRoute) {
        const back = screen.querySelector('.reader-back');
        if (back) {
          back.title = 'К сценарию «' + index.scenario.get(state.fromRoute).title + '»';
          back.setAttribute('aria-label',back.title);
          back.querySelector('span').textContent = 'К сценарию';
        }
      }
      portal.styleRecords();
    }
  }
  if (focus && key !== lastViewKey) {
    window.scrollTo(0, 0);
    const heading = screen.querySelector('h1') || screen;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  lastViewKey = key;
}

for (const section of sections) {
  const item = anchor('section', section.id, section.title, { className: 'section-link' });
  item.dataset.section = section.id;
  $('section-nav').append(item);
}

for (const item of [...document.querySelectorAll('.top-nav a')].reverse()) {
  const link = item.cloneNode(true);
  link.className = 'nav-link';
  document.querySelector('.main-nav').prepend(link);
}
document.querySelectorAll('a[data-view]').forEach(node => node.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  go(node.dataset.view);
}));
$('menu-toggle').addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  document.querySelector('.workspace').inert = open;
  $('menu-toggle').setAttribute('aria-expanded', String(open));
});
document.addEventListener('keydown', event => {
  if (event.defaultPrevented) return;
  if (event.key === 'Escape' && document.body.classList.contains('menu-open')) { closeMenu(); $('menu-toggle').focus(); }
  else if (event.key === 'Escape' && state.view === 'atlas' && !document.querySelector('dialog[open]')) closeInspector();
  else if ((event.ctrlKey || event.metaKey) && event.code === 'KeyK') { event.preventDefault(); portal.focusSearch(); }
});
$('top-search').addEventListener('submit', event => { event.preventDefault(); go('search', null, { query: $('top-query').value.trim() }); });
$('publication').textContent = 'Материалы · ' + (version.id || version);
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
$('refresh-site').addEventListener('click', () => { persist(); location.reload(); });
async function checkVersion() {
  try {
    const response = await fetch('version.json', { cache: 'no-store' });
    if (!response.ok) return;
    const latest = await response.json();
    $('update-notice').hidden = latest.id === version.id;
  } catch { /* An offline atlas can still display its current version. */ }
}
window.addEventListener('focus', checkVersion);
window.setInterval(checkVersion, 120000);

function restore(saved) {
  closeMenu();
  state = saved?.atlasState || fromUrl();
  state.filters = { ...blankFilters(), ...state.filters };
  state.map = { ...baseMap(), ...state.map };
  if (state.free) state.free = { ...baseMap(), ...state.free };
  if (saved?.atlasState && saved.layoutVersion !== version.id) {
    state.map.camera = null;
    if (state.free) state.free.camera = null;
  }
  previousViews = saved?.previousViews || 0;
  relationPick = null;
  $('top-query').value = state.query;
  render(true);
}

window.addEventListener('popstate', event => restore(event.state));
portal.init();
restore(originalState);
if (state.scenario?.stepId && !originalState?.atlasState) focusStep();
persist();
