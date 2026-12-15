'use strict';
const portal = (() => {
  const paths = {
    menu:'M3 6h18M3 12h18M3 18h18',
    panel:'M4 3.5h16a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1ZM9 4v16',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 0 1 6 0c0 2.5-3 2-3 5M12 17v.1',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
    route:'M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM21 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM8 5h9a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h9',
    map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16',
    layers:'M2 7l10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
    diagram:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
    cards:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    filter:'M3 7h5m5 0h8M3 17h10m5 0h3M8 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Zm5 10a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Z',
    legend:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.4',
    left:'M20 12H4m7-7-7 7 7 7', right:'M4 12h16m-7-7 7 7-7 7',
    next:'M9 6l6 6-6 6', close:'M6 6l12 12M18 6 6 18',
    expand:'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
    shrink:'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5',
    fit:'M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5M8 8h8v8H8z'
  };
  function icon(key) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('class','ui-icon');
    svg.setAttribute('aria-hidden','true');
    const p = document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d',paths[key]);
    svg.append(p);
    return svg;
  }
  const compact = matchMedia('(max-width: 860px)');
  const narrowMenu = matchMedia('(max-width: 1279px)');
  const mem = {
    get(k) { try { return sessionStorage.getItem('atlas-'+k); } catch { return null; } },
    put(k,v) { try { sessionStorage.setItem('atlas-'+k,v); } catch { /* Private mode. */ } }
  };
  let mode = '';
  let selected = -1;
  let previousFocus;
  const labels = {section:'Раздел',scenario:'Сценарий',model:'UML',process:'Процесс'};
  function clearSuggestions() {
    selected = -1;
    $('top-query').removeAttribute('aria-activedescendant');
    $('top-query').setAttribute('aria-expanded','false');
    $('suggestions').hidden = true;
  }
  function hideSearch() {
    clearSuggestions();
    document.body.classList.remove('phone-search-open');
    $('phone-search').setAttribute('aria-expanded','false');
  }
  function focusSearch() {
    closeMenu();
    if (matchMedia('(max-width:767px)').matches) {
      document.body.classList.add('phone-search-open');
      $('phone-search').setAttribute('aria-expanded','true');
    }
    $('top-query').focus();
    $('top-query').select();
  }
  function suggestions() {
    clearSuggestions();
    const q = $('top-query').value.trim(), box = $('suggestions');
    if (!q) return;
    box.replaceChildren();
    const matches = window.AtlasPages.search(q);
    const add = link => {
      link.setAttribute('role','option');
      link.tabIndex = -1;
      link.id = 'suggest-'+box.childElementCount;
      link.addEventListener('click',hideSearch);
      box.append(link);
    };
    for (const {view,item} of matches.slice(0,6)) {
      const row = view === 'section' ? anchor('atlas',null,'',{section:item.id}) : anchor(view,item.id,'');
      row.append(element('span','result-type',view === 'model' ? 'UML '+item.id : labels[view]),element('span','',item.title));
      add(row);
    }
    add(anchor('search',null,matches.length ? 'Все результаты ('+matches.length+')' : 'Совпадений нет. Перейти к поиску', {query:q,className:'all-results'}));
    $('top-query').setAttribute('aria-expanded','true');
    box.hidden = false;
  }
  function searchKeys(event) {
    if (event.isComposing || $('suggestions').hidden) return;
    const items = $('suggestions').children;
    if (event.key === 'Enter' && selected >= 0) {
      event.preventDefault();
      items[selected].click();
      return;
    }
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    selected = selected < 0 ? (event.key === 'ArrowDown' ? 0 : items.length-1)
      : (selected + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    Array.from(items).forEach((el,i) => el.setAttribute('aria-selected', String(i===selected)));
    $('top-query').setAttribute('aria-activedescendant',items[selected].id);
    items[selected].scrollIntoView({block:'nearest'});
  }
  function home() {
    if (state.scenario || state.view !== 'atlas' || state.map.sectionId || activeMatches() || state.map.selected) {
      persist();
      previousViews++;
      state = base();
      relationPick = null;
      $('top-query').value = '';
      render(true);
      persist('pushState');
    }
    closeMenu();
    if (relationPick) closeInspector(false);
    map?.fit();
    window.scrollTo(0,0);
  }
  function recentModels() {
    let ids = (mem.get('recent') || '').split(',').filter(id => index.model.has(id));
    if (state.view === 'model') {
      ids = [state.id,...ids.filter(id => id !== state.id)].slice(0,3);
      mem.put('recent',ids.join(','));
    }
    const box = $('recent');
    box.hidden = !ids.length;
    box.replaceChildren(element('div','side-label','Недавние схемы'));
    for (const id of ids) {
      const link = anchor('model',id,'');
      const name = index.model.get(id).title;
      link.title = name;
      link.append(element('b','',id),element('span','',name));
      box.append(link);
    }
  }
  function navigation(path) {
    const item = index[state.view]?.get(state.id);
    const onMap = state.view === 'atlas', model = state.view === 'model' && item;
    let process = state.view === 'process' ? item : onMap ? index.process.get(state.map.processId) : null;
    if (model) process = index.process.get(model.processIds.includes(state.map.processId) ? state.map.processId : model.processIds[0]);
    const section = index.section.get(onMap ? state.map.sectionId : state.view === 'section' ? state.id : process?.sectionId || item?.sectionId);
    const nav = $('breadcrumb');
    nav.replaceChildren();
    const crumbs = [];
    const root = element('a','','Карта');
    root.href = './';
    root.addEventListener('click',e => {if (!(e.metaKey || e.ctrlKey || e.shiftKey)) {e.preventDefault();home();}});
    if (section) {
      crumbs.push(root);
      if (process || model || state.view === 'section') crumbs.push(anchor('atlas',null,section.title,{section:section.id}));
    }
    if (model && process?.modelIds.length > 1) crumbs.push(anchor('atlas',null,process.title,{section:process.sectionId,process:process.id}));
    const title = onMap ? process?.title || section?.title || (state.scenario ? currentRoute()?.title : 'Общая карта') : path;
    for (const c of crumbs) { c.title = c.textContent; nav.append(c,icon('next')); }
    nav.append(element('span','',model ? 'UML '+model.id : title));
    document.title = title+' · Атлас процессов';
    recentModels();
    return section?.id;
  }
  function card(type,item) {
    const node = control('',()=>openAtlasNode(type,item.id),'atlas-tile');
    node.dataset.id = item.id;
    const key = type === 'scenario' ? type : item.sectionId || item.id;
    const [bg,ink] = AtlasMap.color(key);
    node.style.setProperty('--swatch',bg);
    node.style.setProperty('--ink',ink);
    let meta = '';
    if (type === 'model') meta = item.id + ' · ' + modelKind(item);
    else if (type === 'scenario') meta = 'Сквозной сценарий';
    else meta = (item.processIds?.length ? numberLabel(item.processIds.length,'процесс','процесса','процессов') + ' · ' : '') + schemeCount(item.modelIds.length);
    const copy = element('span','tile-body');
    copy.append(element('strong','',item.title),element('span','tile-desc',item.summary || item.goal || item.trigger || item.description),element('span','tile-meta',meta));
    node.append(AtlasMap.icon(key),copy,icon('next'));
    return node;
  }
  const isList = () => mode ? mode === 'list' : compact.matches;
  function switchView(choice) {
    mode = choice;
    if (!map) return;
    refreshMap();
    if (!isList()) map.fit();
  }
  function expand() {
    const wrap = document.querySelector('.map-workspace');
    if (!wrap || wrap.classList.contains('is-expanded')) return exitExpanded();
    previousFocus = document.activeElement;
    wrap.classList.add('is-expanded');
    document.body.classList.add('map-expanded');
    for (const el of document.querySelectorAll('.topbar,.sidebar,#screen > :not(.atlas-layout),.skip-link')) el.inert = true;
    const b = $('map-expand');
    b.replaceChildren(icon('shrink'));
    b.title = 'Свернуть карту';
    b.setAttribute('aria-label',b.title);
    map.fit();
    b.focus({preventScroll:true});
  }
  function exitExpanded() {
    const wrap = document.querySelector('.is-expanded.map-workspace');
    if (!wrap) return;
    wrap.classList.remove('is-expanded');
    document.body.classList.remove('map-expanded');
    for (const el of document.querySelectorAll('.topbar,.sidebar,#screen > :not(.atlas-layout),.skip-link')) el.inert = false;
    const b = $('map-expand');
    b.replaceChildren(icon('expand'));
    b.title = 'Развернуть карту';
    b.setAttribute('aria-label',b.title);
    map?.fit();
    previousFocus?.focus({preventScroll:true});
  }
  function setupMap() {
    const bar = document.querySelector('.atlas-toolbar');
    const views = element('div','views');
    views.setAttribute('role','group');
    views.setAttribute('aria-label','Вид раздела');
    for (const [k,name,key] of [['map','Карта','map'],['list','Карточки','cards']]) {
      const b = control(name,()=>switchView(k),'view-switch');
      b.id = 'switch-'+k;
      b.prepend(icon(key));
      views.append(b);
    }
    bar.prepend(views);
    const label = $('map-filters').firstElementChild;
    label.prepend(icon('route'));
    label.querySelector('span').className = 'sr-only';
    const legend = bar.querySelector('.legend');
    legend.querySelector('summary').replaceChildren(icon('legend'),element('span','','Обозначения'));
    legend.querySelector('.legend-body').replaceChildren(...[
      'Стрелка показывает направление связи. Нажмите на линию или число, чтобы изучить переходы.',
      'Число на линии показывает, сколько связей соединяет блоки. Кружок обозначает одну связь.',
      'Фиолетовый пунктир связывает сценарий с его процессами. Зелёным выделен выбранный маршрут.'
    ].map(t=>element('p','',t)));
    const region = $('accessible-map-list');
    const cards = element('div','card-view');
    cards.id = region.id;
    cards.setAttribute('aria-label','Карточки раздела');
    cards.append($('map-object-list'));
    region.replaceWith(cards);
    const fit = document.querySelector('.graph-fit');
    fit.prepend(icon('fit'));
    const enlarge = control('',expand,'graph-control');
    enlarge.id = 'map-expand';
    enlarge.title = 'Развернуть карту';
    enlarge.setAttribute('aria-label',enlarge.title);
    enlarge.append(icon('expand'));
    fit.after(enlarge);
    const note = element('div','map-help');
    note.id = 'map-hint';
    $('map-host').after(note);
  }
  function trace(text) {
    const note = $('map-hint');
    if (note) note.textContent = text || note.dataset.hint || '';
  }
  function refreshMap() {
    if (!map) return;
    const cards = isList();
    $('map-host').hidden = cards;
    $('accessible-map-list').hidden = !cards;
    $('switch-map').setAttribute('aria-pressed',String(!cards));
    $('switch-list').setAttribute('aria-pressed',String(cards));
    const note = $('map-hint');
    note.hidden = cards || !map.edges.size;
    note.dataset.hint = compact.matches
      ? 'Перетаскивайте карту пальцем. Для обзора нажмите «Показать всё».'
      : 'Нажмите на блок, чтобы открыть его. Нажмите на стрелку, чтобы увидеть связи.';
    trace();
    const summary = $('filter-popover').querySelector('summary');
    if (!summary.querySelector('svg')) summary.prepend(icon('filter'));
    $('filter-popover').hidden = !!state.scenario;
    if (state.scenario) $('filter-status').textContent = '';
    const back = $('atlas-level');
    if (!back.querySelector('svg')) back.prepend(icon('left'));
    const lead = $('atlas-description');
    if (!lead.querySelector('svg')) lead.prepend(icon('legend'));
    const legend = document.querySelector('.legend');
    legend.hidden = cards || !map.edges.size;
    if (legend.hidden) legend.open = false;
    const current = currentStep();
    for (const tile of $('map-object-list').querySelectorAll('button')) {
      const item = map.items.get(tile.dataset.id);
      if (!item) continue;
      const active = item.element.classList.contains('is-current');
      tile.classList.toggle('is-scenario',item.element.classList.contains('is-scenario'));
      tile.classList.toggle('is-current',active);
      if (active && current) tile.setAttribute('aria-current','step');
      else tile.removeAttribute('aria-current');
      const tag = tile.querySelector('.tile-step');
      if (active && !tag) tile.querySelector('.tile-body').prepend(element('span','tile-step','Текущий шаг'));
      if (!active && tag) tag.remove();
    }
  }
  function revealScenario() {
    const panel = $('scenario-panel');
    if (!panel || panel.hidden) return;
    panel.scrollIntoView({block:'start'});
    panel.querySelector('[data-scenario-control="route-title"]')?.focus({preventScroll:true});
  }
  function styleRecords() {
    for (const record of screen.querySelectorAll('.atlas-record:not([data-ui])')) {
      record.dataset.ui='true';
      const link = record.querySelector('h2 a');
      if (!link) continue;
      const group = record.querySelector('.meta');
      const unique = new Set();
      for (const tag of group.querySelectorAll('.tag')) {
        const name = tag.textContent;
        if (name === 'Текущая система') tag.classList.add('is-current');
        if (unique.has(name)) tag.remove();
        else unique.add(name);
      }
      const actions = record.querySelector('.actions');
      if (actions && !record.classList.contains('record-scenario')) {
        const shortcut = control(record.classList.contains('record-model')?'Открыть UML':'Открыть',()=>link.click(),'open-record');
        shortcut.append(icon('right'));
        actions.prepend(shortcut);
      }
    }
  }
  function init() {
    document.querySelectorAll('[data-icon]').forEach(n => n.prepend(icon(n.dataset.icon)));
    for (const [key,count] of [['models',models.length],['processes',processes.length],['scenarios',routes.length]]) {
      document.querySelector('.nav-link[data-view="'+key+'"]').append(element('span','nav-total',count));
    }
    for (const a of document.querySelectorAll('.section-link')) {
      const [bg,ink] = AtlasMap.color(a.dataset.section);
      a.textContent = a.textContent.replace('TO-BE','TO‑BE');
      a.style.setProperty('--swatch',bg);
      a.style.setProperty('--ink',ink);
      a.prepend(AtlasMap.icon(a.dataset.section));
    }
    $('build-info').append(element('span','','Версия '+version.id),element('span','',version.date?.split('-').reverse().join('.')));
    const collapse = folded => {
      document.body.classList.toggle('folded',folded);
      const b=$('collapse');
      b.title=folded?'Показать меню':'Свернуть меню';
      b.setAttribute('aria-label',b.title);
      b.setAttribute('aria-expanded',String(!folded));
      mem.put('fold',folded?'1':'0');
    };
    collapse(mem.get('fold')==='1');
    $('collapse').addEventListener('click',()=>collapse(!document.body.classList.contains('folded')));
    compact.addEventListener('change',()=>switchView(''));
    narrowMenu.addEventListener('change',closeMenu);
    $('menu-shade').addEventListener('click',closeMenu);
    $('phone-search').addEventListener('click',()=>document.body.classList.contains('phone-search-open')?hideSearch():focusSearch());
    $('top-query').addEventListener('input',suggestions);
    $('top-query').addEventListener('focus',suggestions);
    $('top-query').addEventListener('keydown',searchKeys);
    $('top-search').addEventListener('focusout',e=>{ if (!$('top-search').contains(e.relatedTarget)) clearSuggestions(); });
    $('suggestions').addEventListener('mousedown',e=>e.preventDefault());
    document.addEventListener('pointerdown', e => {
      if (!e.target.closest('#top-search,#phone-search')) hideSearch();
      document.querySelectorAll('.user-menu[open],.filter-popover[open],.legend[open]').forEach(n=>{if(!n.contains(e.target)) n.open=false;});
    });
    document.addEventListener('keydown',e=>{
      if (e.key!=='Escape' || document.querySelector('dialog[open]')) return;
      const disclosure = document.querySelector('.user-menu[open],.filter-popover[open],.legend[open]');
      if (disclosure) { disclosure.open=false; disclosure.querySelector('summary').focus(); }
      else if (!$('suggestions').hidden || document.body.classList.contains('phone-search-open')) hideSearch();
      else if (document.body.classList.contains('map-expanded') && $('inspector')?.hidden) exitExpanded();
      else return;
      e.preventDefault();
    },true);
  }
  return {init,hideSearch,focusSearch,home,navigation,card,setupMap,refreshMap,trace,exitExpanded,revealScenario,styleRecords,
    showGraph() { if (isList()) switchView('map'); }};
})();
