(() => {
  'use strict';

  const unrecorded = 'Не указано в исходных материалах';
  const labels = {
    section: 'Раздел', process: 'Процесс', model: 'BPMN-модель', scenario: 'Сценарий',
    activity: 'Процесс BPMN', state: 'Жизненный цикл',
    current: 'Текущая система', poly: 'Целевой контур Poly',
    call: 'Вызов', data: 'Передача данных', sequence: 'Последовательность', dependency: 'Зависимость'
  };
  const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
  const values = value => Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
  const textValue = value => values(value).map(item => typeof item === 'object'
    ? [item.title || item.name || item.label || item.description, item.source || item.recipient].filter(x => typeof x === 'string').join(' · ')
    : String(item)).filter(Boolean);
  const known = value => textValue(value).length > 0;
  const isHttp = value => typeof value === 'string' && /^https?:\/\//i.test(value);
  let index;

  function data() {
    const source = window.ATLAS_DATA;
    if (index?.source === source) return index;
    index = {
      source,
      sections: new Map(source.sections.map(item => [item.id, item])),
      processes: new Map(source.processes.map(item => [item.id, item])),
      models: new Map(source.models.map(item => [item.id, item])),
      scenarios: new Map(source.routes.map(item => [item.id, item]))
    };
    return index;
  }

  function el(tag, className = '', content = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== '') element.textContent = content;
    return element;
  }

  function action(text, handler, className = '') {
    const button = el('button', className, text);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
  }

  function link(api, label, view, id, extra) {
    const anchor = el('a', 'text-link', label);
    anchor.href = api.url?.(view, id, extra) ??
      '?' + new URLSearchParams(Object.fromEntries(Object.entries({ view, id, ...extra }).filter(([, value]) => value)));
    anchor.addEventListener('click', event => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      api.go(view, id, extra);
    });
    return anchor;
  }

  function external(label, url) {
    const anchor = el('a', 'text-link', label);
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }

  function group(className, ...children) {
    const box = el('div', className);
    box.append(...children.filter(Boolean));
    return box;
  }

  function blockGroup(title, ...children) {
    const section = el('section', 'page-block-group');
    section.append(el('h2', '', title), ...children.filter(Boolean));
    return section;
  }

  function heading(title, lead = '', ...actions) {
    const titleBlock = group('', el('h1', '', title));
    if (lead) titleBlock.append(el('p', 'lead', lead));
    return group('page-heading', titleBlock, actions.length ? group('actions', ...actions) : null);
  }

  function tag(label) {
    return label ? el('span', 'tag', label) : null;
  }

  function list(value) {
    const items = textValue(value);
    if (!items.length) return el('p', 'status', unrecorded);
    if (items.length === 1) return el('p', '', items[0]);
    const ul = el('ul');
    ul.append(...items.map(item => el('li', '', item)));
    return ul;
  }

  function facts(pairs) {
    const container = el('dl', 'facts');
    for (const [label, value] of pairs) {
      const dt = el('dt', '', label);
      const dd = el('dd');
      const texts = textValue(value);
      if (texts.length === 1) dd.textContent = texts[0];
      else if (texts.length) dd.append(list(value));
      else dd.append(el('span', 'status', unrecorded));
      container.append(group('fact', dt, dd));
    }
    return container;
  }

  function empty(title, detail, button) {
    return group('empty', el('h2', '', title), el('p', '', detail), button);
  }

  function catalogHeader(view, state, api) {
    const box = el('div', 'filter-row');
    const filters = state.filters || {};
    const choices = [
      ['section', 'Раздел', [...data().sections].filter(([, value]) => view === 'models' || value.processIds.length)
        .map(([id, value]) => [id, value.title])],
      ['scope', 'Контур', [['current', labels.current], ['poly', labels.poly]]]
    ];
    if (view === 'models') choices.push(['kind', 'Тип модели', [['activity', labels.activity], ['state', labels.state]]]);
    for (const [key, caption, opts] of choices) {
      const select = el('select', 'filter-select');
      const label = el('label', 'filter-field', caption);
      const entries = [['', 'Все'], ...opts];
      for (const [value, name] of entries) {
        const option = el('option', '', name);
        option.value = value;
        select.append(option);
      }
      select.value = filters[key] || '';
      select.name = key;
      select.addEventListener('change', () => api.filter(key, select.value));
      label.append(select);
      box.append(label);
    }
    if (choices.some(([key]) => filters[key])) {
      box.append(action('Сбросить', () => api.resetFilters
        ? api.resetFilters()
        : choices.filter(([key]) => filters[key]).forEach(([key]) => api.filter(key, ''))));
    }
    return box;
  }

  function record(api, config) {
    const article = el('article', 'record atlas-record record-' + config.view);
    const label = el('h2');
    label.append(link(api, config.title, config.view, config.id));
    article.append(group('meta', tag(labels[config.view]), ...values(config.meta).map(tag)), label);
    if (config.summary) article.append(el('p', '', config.summary));
    const actions = group('actions', ...(config.actions || []));
    if (actions.children.length) article.append(actions);
    return article;
  }

  const sectionName = id => data().sections.get(id)?.title || '';
  const count = (n, labels) => n + ' ' + labels[new Intl.PluralRules('ru').select(n)] ;
  const modelsCount = n => count(n, {one:'модель', few:'модели', many:'моделей', other:'модели'});
  const processesCount = n => count(n, {one:'процесс', few:'процесса', many:'процессов', other:'процесса'});

  function processRecord(item, api) {
    return record(api, {
      view: 'process', id: item.id, title: item.title, summary: textValue(item.goal)[0],
      meta: [sectionName(item.sectionId), modelsCount(item.modelIds.length)],
      actions: [action('Показать на карте', () => api.showOnMap('process', item.id))]
    });
  }

  function directory(entries, isModels, api) {
    const list = el('div', 'directory');
    const view = isModels ? 'model' : 'process';
    for (const item of entries) {
      const row = el('div', 'entry');
      const read = link(api, '', view, item.id);
      const copy = el('span', 'entry-copy');
      copy.append(el('strong', '', item.title), el('span', '', isModels ? item.trigger : textValue(item.goal)[0]));
      if (isModels) read.append(el('span', 'entry-code', item.id));
      const parts = isModels && window.AtlasParts.byModel[item.id]?.parts;
      const meta = parts ? count(parts.length, {one:'подпроцесс',few:'подпроцесса',many:'подпроцессов'}) :
        isModels ? labels[item.kind] : modelsCount(item.modelIds.length);
      read.append(copy, el('span', 'entry-meta', meta));
      const locate = action('', () => api.showOnMap(view, item.id), 'entry-locate');
      locate.title = 'Показать на карте';
      locate.setAttribute('aria-label', 'Показать на карте — ' + item.title);
      locate.append(api.icon('map'));
      read.append(api.icon('next'));
      row.append(read, locate);
      list.append(row);
    }
    return list;
  }

  function catalog(root, state, api) {
    const isModels = state.view === 'models';
    const filters = state.filters || {};
    const entries = [...(isModels ? data().models : data().processes).values()].filter(item =>
      (!filters.section || item.sectionId === filters.section) &&
      (!filters.scope || item.scope === filters.scope) &&
      (!isModels || !filters.kind || item.kind === filters.kind));
    root.append(heading(isModels ? 'BPMN-модели' : 'Процессы', isModels
      ? 'Выберите схему, чтобы изучить действия участников и переходы между ними.'
      : 'Кто участвует в процессе, с чего он начинается и чем заканчивается.'), catalogHeader(state.view, state, api),
      el('p', 'status', isModels ? modelsCount(entries.length) : processesCount(entries.length)));
    if (!entries.length) root.append(empty('Нет совпадений', 'Измените раздел, контур или тип модели.'));
    for (const section of data().sections.values()) {
      const members = entries.filter(entry => entry.sectionId === section.id);
      if (!members.length) continue;
      const group = blockGroup(section.title, directory(members, isModels, api));
      const icon = window.AtlasMap.icon(section.id);
      icon.style.color = window.AtlasMap.color(section.id)[1];
      group.querySelector('h2').prepend(icon);
      root.append(group);
    }
  }

  function sectionPage(root, item, api) {
    root.append(heading(item.title, item.description,
      action('Показать на карте', () => api.showOnMap('section', item.id)),
      action('Копировать ссылку', () => api.copy('section', item.id))));
    const stats = [labels[item.scope], modelsCount(item.modelIds.length)];
    if (item.processIds.length) stats.splice(1, 0, processesCount(item.processIds.length));
    root.append(el('p', 'meta section-summary', stats.join('  ·  ')));
    if (item.processIds.length) {
      root.append(blockGroup('Процессы раздела',
        directory(item.processIds.map(id => data().processes.get(id)), false, api)));
    }
    const localRoutes = data().source.sectionRoutes[item.id];
    if (localRoutes.length) {
      const cards = localRoutes.map(route => {
        const info = el('article', 'record');
        const localProcesses = [...new Set(route.steps.map(step => step.processId))];
        info.append(el('h3', '', route.title), list(route.summary),
          el('p', 'meta', localProcesses.map(id => data().processes.get(id).title).join(' · ')),
          group('actions', action('Открыть сценарий', () => api.startScenario(route.id, item.id), 'secondary')));
        return info;
      });
      root.append(blockGroup('Сквозные сценарии раздела', group('cards', ...cards)));
    }
    root.append(blockGroup('BPMN-модели раздела',
      directory(item.modelIds.map(id => data().models.get(id)), true, api)));
  }

  function scenariosPage(root, api) {
    root.append(heading('Сквозные сценарии', 'Пройдите путь от первого события до результата и посмотрите, как связаны процессы разных разделов.'));
    const cards = el('div', 'cards route-catalog');
    for (const route of data().scenarios.values()) {
      const info = el('article', 'record');
      const more = el('details');
      more.append(el('summary', '', 'Начало и результат'), facts([['Начало', route.start], ['Результат', route.outcome]]));
      info.append(group('meta', api.icon('route'), tag(labels[route.scope]), route.mode === 'overview' ? tag('Требует уточнения') : null),
        el('h2', '', route.title), list(route.goal), more,
        group('actions',
          link(api, 'Открыть сценарий', 'scenario', route.id)));
      cards.append(info);
    }
    root.append(cards);
  }

  function buildSearchIndex() {
    const { sections, processes, models, scenarios } = data();
    const results = [];
    function add(view, item, context, parts) {
      const fields = parts.flatMap(textValue);
      results.push({ view, item, context, fields, corpus: normalize([item.id, item.title, context, ...fields].join('\n')) });
    }
    for (const item of sections.values()) add('section', item, labels[item.scope], [item.description]);
    for (const item of processes.values()) add('process', item, sectionName(item.sectionId),
      [item.goal, item.trigger, item.inputs, item.outputs, item.participants, item.actions, item.outcomes]);
    for (const item of models.values()) add('model', item, [sectionName(item.sectionId), labels[item.kind]].filter(Boolean).join(' · '),
      [item.trigger, item.inputs, item.outputs, item.notes, window.AtlasParts.byModel[item.id]?.parts.map(p=>p.title),
        item.nodes?.map(node => node[2]), item.edges?.map(edge => edge[2]),
        [...new Set(item.nodes?.map(node => node[3]).filter(Boolean))]]);
    for (const item of scenarios.values()) add('scenario', item, labels[item.scope],
      [item.goal, item.start, item.outcome, item.steps?.flatMap(step => [step.title, step.description, step.condition, step.result])]);
    return results;
  }

  function searchPage(root, state, api) {
    const headingNode = heading('Поиск', 'По всем материалам');
    const form = el('form', 'search-form');
    form.setAttribute('role', 'search');
    const input = el('input');
    input.type = 'search';
    input.id = 'atlas-search-input';
    input.value = state.query || '';
    input.placeholder = 'Название, идентификатор или описание';
    input.setAttribute('aria-label', 'Поиск по всем материалам');
    input.addEventListener('input', () => api.query(input.value));
    form.addEventListener('submit', event => { event.preventDefault(); api.query(input.value); });
    form.append(input);
    const results = el('div', 'search-results-region');
    root.append(headingNode, form, results);
    renderSearchResults(results, state, api);
  }

  function search(value) {
    const query = normalize(value);
    const terms = query.split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const cachedData = data();
    cachedData.search ??= buildSearchIndex();
    return cachedData.search.filter(entry => terms.every(term => entry.corpus.includes(term))).map(entry => {
      const title = normalize(entry.item.title);
      const id = normalize(entry.item.id);
      const rank = Number(id === query) * 1000 + Number(title === query) * 900 +
        Number(id.startsWith(query)) * 100 + Number(title.includes(query)) * 60 +
        terms.filter(term => title.includes(term)).length * 10;
      return {...entry, rank};
    }).sort((a, b) => b.rank - a.rank || a.item.title.localeCompare(b.item.title, 'ru'));
  }

  function renderSearchResults(root, state, api) {
    root.replaceChildren();
    const query = normalize(state.query);
    const terms = query.split(/\s+/).filter(Boolean);
    if (!terms.length) {
      root.append(empty('Найдите материал', 'Введите название, номер схемы, роль или слово из описания.'));
      return;
    }
    const ranked = search(query);
    root.append(el('p', 'status', 'Найдено: ' + ranked.length));
    if (!ranked.length) {
      root.append(empty('Ничего не найдено', 'Измените запрос или вернитесь к общей карте.',
        action('К карте', () => api.go('atlas'))));
      return;
    }
    const cards = el('div', 'cards search-results');
    for (const { view, item, context, fields } of ranked) {
      const snippetField = fields.find(text => terms.some(term => normalize(text).includes(term))) || fields[0] || '';
      const normalized = normalize(snippetField);
      const position = terms.map(term => normalized.indexOf(term)).filter(pos => pos >= 0);
      const offset = Math.max(0, (position.length ? Math.min(...position) : 0) - 42);
      const snippet = (offset > 0 ? '…' : '') + snippetField.slice(offset, offset + 210) +
        (snippetField.length > offset + 210 ? '…' : '');
      const open = view === 'scenario'
        ? action('Открыть сценарий', () => api.startScenario(item.id))
        : action('Показать на карте', () => api.showOnMap(view, item.id));
      const card = record(api, {
        view, id: item.id, title: item.title, meta: view === 'model' ? [item.id, context] : [context],
        summary: snippet, actions: [open]
      });
      if (view === 'scenario') {
        const anchor = card.querySelector('a');
        anchor.addEventListener('click', event => {
          if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.stopImmediatePropagation();
          event.preventDefault();
          api.startScenario(item.id);
        }, {capture: true});
      }
      cards.append(card);
    }
    root.append(cards);
  }

  function processPage(root, item, state, api) {
    const tabs = [['overview', 'Обзор'], ['diagrams', 'Схемы'], ['io', 'Входы и выходы'], ['relations', 'Сценарии и связи']];
    const active = tabs.some(([id]) => id === state.tab) ? state.tab : 'overview';
    root.append(heading(item.title, textValue(item.goal)[0],
        action('Показать на карте', () => api.showOnMap('process', item.id)),
        action('Копировать ссылку', () => api.copy('process', item.id))),
      group('meta', tag(labels[item.scope])));
    const nav = el('nav', 'tabs');
    nav.setAttribute('aria-label', 'Разделы страницы процесса');
    for (const [id, label] of tabs) {
      const tab = link(api, label, 'process', item.id, {tab:id});
      tab.id = 'process-tab-' + id;
      if (active === id) tab.setAttribute('aria-current', 'page');
      nav.append(tab);
    }
    root.append(nav);
    const panel = el('section', 'panel');
    panel.setAttribute('aria-labelledby', 'process-tab-' + active);
    root.append(panel);
    if (active === 'overview') {
      panel.classList.add('process-overview');
      const context = blockGroup('Как устроен процесс',
        facts([['Запуск', item.trigger], ['Участники', item.participants], ['Результат', item.outputs]]));
      const outcomes = el('details', 'process-outcomes');
      outcomes.append(el('summary', '', 'Конечные состояния'), list(item.outcomes));
      context.append(outcomes);
      panel.append(context, blockGroup('Действия процесса', processBlocks(item, api)));
    } else if (active === 'diagrams') {
      panel.append(blockGroup('BPMN-модели', directory(item.modelIds.map(id => data().models.get(id)), true, api)));
    } else if (active === 'io') {
      panel.append(facts([['Запускающее событие', item.trigger], ['Входные данные', item.inputs],
        ['Источники входных данных', item.inputSources], ['Выходные данные', item.outputs],
        ['Получатели результата', item.outputRecipients], ['Конечные состояния', item.outcomes]]));
    } else {
      const routes = [...data().scenarios.values()].filter(route => route.steps.some(step => step.processId === item.id));
      const relations = data().source.relations.filter(relation => relation.from === item.id || relation.to === item.id);
      const scenarioBlocks = group('cards', ...routes.map(route => record(api, {
        view: 'scenario', id: route.id, title: route.title, summary: route.goal,
        meta: [labels[route.scope]]
      })));
      panel.append(blockGroup('Сквозные сценарии', routes.length ? scenarioBlocks :
        el('p', 'status', 'Связи со сквозными сценариями в реестре отсутствуют.')));
      const relationBlocks = blockGroup('Связанные процессы');
      relationBlocks.append(action('Показать связи на карте', () => api.exploreConnections(item.id), 'secondary'));
      panel.append(relationBlocks);
      if (relations.length) {
        const grid = group('cards');
        for (const relation of relations) {
          const id = relation.from === item.id ? relation.to : relation.from;
          const linked = data().processes.get(id);
          const actions = [
            relation.modelId && data().models.has(relation.modelId) ?
              link(api, 'Модель ' + relation.modelId, 'model', relation.modelId) : null,
            isHttp(relation.source) ? external('Источник связи', relation.source) : null
          ].filter(Boolean);
          const card = record(api, {
            view: 'process', id: linked.id, title: linked.title, summary: relation.label, actions,
            meta: [labels[relation.type] || relation.type,
              relation.from === item.id ? 'Исходящая связь' : 'Входящая связь']
          });
          if (!isHttp(relation.source) && known(relation.source)) card.append(el('p', 'meta', textValue(relation.source).join(' · ')));
          grid.append(card);
        }
        relationBlocks.append(grid);
      } else relationBlocks.append(el('p', 'status', 'Непосредственные связи в реестре отсутствуют.'));
    }
  }

  const nodeNames = {start:'Начало', end:'Завершение', merge:'Слияние', fork:'Разделение', join:'Синхронизация', stop:'Завершение'};
  const nodeKinds = {start:'Начало', end:'Завершение', merge:'Слияние', fork:'Разделение', join:'Синхронизация',
    stop:'Завершение', action:'Задача', call:'Вызов процесса', decision:'Исключающий шлюз', state:'Состояние'};
  const nodeLabel = node => node[2] || nodeNames[node[1]] || node[0];

  function textBlocks(value, caption, variant) {
    const items = textValue(value);
    if (!items.length) return el('p', 'status', unrecorded);
    const grid = el('ul', 'atlas-text-blocks');
    for (const text of items) {
      const card = el('li', 'record atlas-text-block atlas-text-' + variant);
      card.append(el('small', 'atlas-node-kicker', caption), el('p', '', text));
      grid.append(card);
    }
    return grid;
  }

  function processBlocks(process, api) {
    const actions = textValue(process.actions);
    if (!actions.length) return el('p', 'status', unrecorded);
    const primary = process.primaryModelIds.map(id => data().models.get(id)).filter(Boolean);
    const models = (primary.length ? primary : process.modelIds.map(id => data().models.get(id))).filter(Boolean);
    const modelsWithNodes = models.map(model => ({
      model,
      nodes: new Map(model.nodes.map(node => [node[0], node]))
    }));
    const grid = el('ol', 'atlas-text-blocks');
    for (const title of actions) {
      const matches = modelsWithNodes.flatMap(({ model, nodes }) =>
        model.nodes.filter(node => nodeLabel(node) === title).map(node => ({ model, node, nodes })));
      const card = el('li', 'record atlas-text-block');
      const type = matches[0]?.node[1] || 'action';
      card.dataset.kind = type;
      card.append(el('small', 'atlas-node-kicker', nodeKinds[type] || 'Элемент'),
        el('h3', '', title));
      for (const { model, node, nodes } of matches) {
        const next = model.edges.filter(([from]) => from === node[0]);
        if (next.length) {
          const detail = el('details', 'atlas-stage-detail');
          const links = el('ul');
          const label = next.length === 1 ? 'Переход' : 'Варианты перехода';
          detail.append(el('summary', '', matches.length > 1 ? label + ' · ' + model.id : label), links);
          for (const [, target, condition] of next) {
            links.append(el('li', '', [condition, nodeLabel(nodes.get(target) || [target])].filter(Boolean).join(' → ')));
          }
          detail.append(link(api, 'Открыть BPMN ' + model.id, 'model', model.id));
          card.append(detail);
        }
      }
      grid.append(card);
    }
    return grid;
  }

  function transitionBlocks(model, display) {
    const items = model.nodes;
    if (!items.length) return el('p', 'status', unrecorded);
    const nodes = new Map(items.map(node => [node[0], node]));
    const board = el('div', 'atlas-transition-board');
    const flow = el('div', 'atlas-transition-flow');
    flow.setAttribute('aria-label', 'Связи выбранного блока');
    const navigation = el('nav', 'atlas-node-navigation');
    navigation.setAttribute('aria-label', 'Блоки BPMN-модели');
    const menu = new Map();
    const scrollKey = 'atlas-focus-' + model.id;
    let active = display.first;
    display.frame.addEventListener('reader-select', event => select(event.detail));
    let activeTitle;

    function select(id, move = false) {
      if (!nodes.has(id)) return;
      active = id;
      draw();
      if (move) activeTitle.focus();
    }

    function connector(edge, incoming) {
      const [from, to, condition] = edge;
      const id = incoming ? from : to;
      const node = nodes.get(id) || [id];
      const card = action('', () => select(id, true), 'atlas-edge-button');
      card.dataset.nodeId = id;
      const repeat = to === from ? 'Повтор текущего блока' : '';
      card.append(el('small', 'atlas-node-kicker', condition || repeat || nodeKinds[node[1]] || 'Переход'),
        el('strong', '', nodeLabel(node)));
      if (node[3]) card.append(el('small', 'atlas-node-role', node[3]));
      return card;
    }

    function draw() {
      const node = nodes.get(active);
      const incoming = model.edges.filter(([, to]) => to === active);
      const outgoing = model.edges.filter(([from]) => from === active);
      const middle = el('div', 'atlas-active-node');
      middle.dataset.kind = node[1];
      middle.dataset.nodeId = active;
      activeTitle = el('h3', '', nodeLabel(node));
      activeTitle.id = scrollKey;
      activeTitle.tabIndex = -1;
      if (node[2]) middle.append(el('small', 'atlas-node-kicker', nodeKinds[node[1]] || 'Блок'));
      middle.append(activeTitle);
      if (node[3]) middle.append(el('p', 'atlas-node-role', node[3]));
      const countLabel = count(outgoing.length, {one:'переход', few:'перехода', many:'переходов', other:'переходов'});
      if (outgoing.length) middle.append(tag(countLabel));
      middle.append(readerButton('target','Показать на схеме',() => display.locate(active)));
      function side(caption, edges, incoming) {
        const stack = el('section', 'atlas-edge-column');
        stack.dataset.direction = incoming ? 'incoming' : 'outgoing';
        stack.append(el('h3', '', caption));
        if (edges.length) stack.append(...edges.map(edge => connector(edge, incoming)));
        else stack.append(el('p', 'atlas-edge-empty', incoming ? 'Нет входящих переходов' : 'Нет исходящих переходов'));
        return stack;
      }
      flow.replaceChildren(side('Предыдущие блоки', incoming, true), middle, side('Следующие блоки', outgoing, false));
      for (const [id, button] of menu) button.setAttribute('aria-pressed', String(id === active));
    }

    const grid = el('div', 'atlas-node-picker');
    for (const node of items) {
      const [id, type] = node;
      const button = action('', () => select(id, true), 'atlas-node-button');
      button.dataset.kind = type;
      button.dataset.nodeId = id;
      button.append(el('small', 'atlas-node-kicker', nodeKinds[type] || 'Блок'), el('strong', '', nodeLabel(node)));
      menu.set(id, button);
      grid.append(button);
    }
    const directory = el('details', 'atlas-node-directory');
    directory.append(el('summary', '', 'Все блоки модели · ' + items.length), grid);
    navigation.append(directory);
    board.append(flow, navigation);
    draw();
    return board;
  }

  function transitions(model) {
    const table = el('table');
    const caption = el('caption', '', 'Переходы BPMN-модели');
    const head = el('thead');
    const header = el('tr');
    for (const title of ['Откуда', 'Условие', 'Куда']) {
      const th = el('th', '', title);
      th.scope = 'col';
      header.append(th);
    }
    head.append(header);
    const body = el('tbody');
    const nodes = new Map(model.nodes.map(node => [node[0], node]));
    function label(id) {
      const node = nodes.get(id);
      return node ? [nodeLabel(node), node[3]].filter(Boolean).join(' · ') : id;
    }
    for (const [from, to, condition] of model.edges) {
      const row = el('tr');
      row.append(el('td', '', label(from)), el('td', '', condition || '—'), el('td', '', label(to)));
      body.append(row);
    }
    table.append(caption, head, body);
    return group('table-scroll', table);
  }

  const symbols = {
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    lanes: 'M3 4h18v16H3z M9 4v16 M15 4v16 M3 9h18',
    flow: 'M6 3h12v5H6z M2 16h8v5H2z M14 16h8v5h-8z M12 8v4 M6 16v-4h12v4',
    back: 'M20 12H4m7-7-7 7 7 7',
    next: 'M4 12h16m-7-7 7 7-7 7',
    map: 'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17 M15 5v17',
    link: 'M10 14l4-4M7 11l-2 2a4.2 4.2 0 0 0 6 6l2-2M11 7l2-2a4.2 4.2 0 0 1 6 6l-2 2',
    minus: 'M5 12h14', plus: 'M5 12h14M12 5v14',
    fit: 'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M7 8h10v8H7z',
    focus: 'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    history: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
    full: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
    close: 'M5 5l14 14M19 5 5 19',
    steps: 'M4 4h5v5H4zM15 15h5v5h-5zM9 6.5h8.5V12M15 10l2.5 2.5L20 10M4 17h7',
    owner: 'M8.5 7a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M5 20v-1a7 5 0 0 1 14 0v1z',
    reset: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
    target: 'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M2 12h5m10 0h5M12 2v5m0 10v5',
    drag: 'M2 12h20m-3-3 3 3-3 3M5 9l-3 3 3 3M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3',
    select: 'M4 3l16 8-7 2-2 7zM14 14l6 6',
    branch: 'M12 2l10 10-10 10L2 12z'
  };
  function readerIcon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const line = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'reader-icon');
    svg.setAttribute('aria-hidden', 'true');
    line.setAttribute('d', symbols[name]);
    svg.append(line);
    return svg;
  }
  function readerButton(symbol, title, handle, css = '') {
    const button = action('', handle, 'reader-btn ' + css);
    button.title = title;
    button.setAttribute('aria-label', title);
    button.append(readerIcon(symbol), el('span', '', title));
    return button;
  }

  // Read only geometric data. The original, unmodified SVG stays visible as an image.
  // Never inject fetched markup or styles into the document.
  function nodeLayer(xml, nodes, choose, follow, highlight, forward) {
    const root = new DOMParser().parseFromString(xml, 'image/svg+xml').documentElement;
    const ns = 'http://www.w3.org/2000/svg';
    const layer = document.createElementNS(ns, 'svg');
    layer.setAttribute('viewBox', root.getAttribute('viewBox'));
    layer.setAttribute('class', 'reader-overlay');
    layer.setAttribute('aria-hidden', 'true');
    const add = (parent, tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      parent.append(el);
      return el;
    };
    const defs = add(layer, 'defs', {});
    const marker = add(defs, 'marker', {id:'trace-arrow', markerWidth:12, markerHeight:12,
      refX:11, refY:6, orient:'auto', markerUnits:'userSpaceOnUse'});
    add(marker, 'path', {d:'M0 0L11 6 0 12 2.5 6Z',fill:'var(--accent)'});
    // Hide the coloured line under the existing condition, even on a bend.
    const mask = add(defs, 'mask', {id:'trace-labels',maskUnits:'userSpaceOnUse',
      x:0,y:0,width:'100%',height:'100%'});
    add(mask, 'rect', {width:'100%',height:'100%',fill:'white'});
    // Reveal the original drawing through cut-outs, leaving the rest visible
    // for orientation. The marks above this veil remain clickable everywhere.
    const neighborhood = add(defs, 'mask', {id:'reader-neighborhood',maskUnits:'userSpaceOnUse',
      x:0,y:0,width:'100%',height:'100%'});
    add(neighborhood,'rect',{width:'100%',height:'100%',fill:'white'});
    const veil = add(layer,'rect',{class:'reader-veil',width:'100%',height:'100%',mask:'url(#reader-neighborhood)'});
    function cutout(shape, line = false) {
      const copy = shape.cloneNode(false);
      copy.removeAttribute('class');
      copy.setAttribute('fill',line ? 'none' : 'black');
      copy.setAttribute('stroke','black');
      copy.setAttribute('stroke-width',line ? 12 : 5);
      neighborhood.append(copy);
      return copy;
    }
    const routes = add(layer, 'g', {class:'reader-lines',mask:'url(#trace-labels)'});
    // Keep the hit targets below labels and nodes. The visible path stays
    // thin and the minimap still sees only one stroke per transition.
    const hits = add(layer,'g',{class:'reader-hits'});
    const guards = new Map();
    for (const rect of root.querySelectorAll('g[data-guard] > rect')) {
      const attrs = {};
      for (const key of ['x','y','width','height','rx','ry']) {
        if (rect.hasAttribute(key)) attrs[key] = Number(rect.getAttribute(key));
      }
      add(mask,'rect',{...attrs,fill:'black'});
      guards.set(rect.parentNode.dataset.guard, add(layer,'rect',{...attrs,class:'reader-condition'}));
    }
    const links = Array.from(root.querySelectorAll('path[data-edge]'), path => ({
      index: Number(path.dataset.edge),
      from: path.dataset.from, to: path.dataset.to, guard: guards.get(path.dataset.edge),
      label: path.querySelector('title')?.textContent,
      line: add(routes,'path',{d:path.getAttribute('d'),class:path.classList.contains('back') ? 'return' : 'forward'})
    }));
    let hover;
    for (const link of links) {
      if (!nodes.has(link.from) || !nodes.has(link.to)) continue;
      const hit = add(hits,'path',{d:link.line.getAttribute('d'),'data-edge':link.index});
      const source = nodeLabel(nodes.get(link.from));
      const target = nodeLabel(nodes.get(forward(link.to)));
      const caption = [source,link.guard && link.label,target].filter(Boolean).join(' → ');
      for (const part of [hit,link.guard].filter(Boolean)) {
        add(part,'title',{}).textContent = caption;
        // A stationary pointer can land on a new edge when a step centres.
        // Preview only after real mouse movement, never during a drag.
        part.addEventListener('pointermove',event => {
          if (event.pointerType !== 'mouse' || event.buttons || hover === part) return;
          hover = part;
          highlight(link.index);
        });
        part.addEventListener('pointerleave',() => {
          if (hover !== part) return;
          hover = null;
          highlight();
        });
      }
      if (link.guard) {
        link.guard.dataset.from = link.from;
        link.guard.addEventListener('click', () => follow(link.index));
      }
      // Tiny overview strokes are useful for tracing only. Touch scrolling
      // and the narrow gaps between blocks must not start a new step.
      let press;
      hit.addEventListener('pointerdown',event => {
        press = event.pointerType === 'mouse' && event.button === 0 ? {x:event.clientX,y:event.clientY} : null;
      });
      hit.addEventListener('click',event => {
        const start = press;
        press = null;
        if (!start || event.detail !== 1 || layer.closest('.reader-dense') ||
            Math.hypot(event.clientX - start.x,event.clientY - start.y) >= 4) return;
        follow(link.index);
      });
    }
    const marks = new Map();
    for (const source of root.querySelectorAll('g[data-node]')) {
      const id = source.dataset.node;
      if (!nodes.has(id)) continue;
      const shape = source.querySelector('rect,circle,ellipse,polygon,path');
      if (!shape) continue;
      const mark = document.createElementNS(ns, shape.localName);
      for (const key of ['x','y','width','height','rx','ry','r','cx','cy','points','d']) {
        if (shape.hasAttribute(key)) mark.setAttribute(key,shape.getAttribute(key));
      }
      const transforms = [];
      for (let group = source; group && group !== root; group = group.parentElement) {
        if (group.hasAttribute('transform')) transforms.unshift(group.getAttribute('transform'));
      }
      if (transforms.length) mark.setAttribute('transform',transforms.join(' '));
      const title = document.createElementNS(ns, 'title');
      const portal = source.dataset.portal;
      if (portal) mark.dataset.portal = portal;
      title.textContent = portal ? source.querySelector('title').textContent :
        nodeLabel(nodes.get(id)) + ' · Открыть шаг';
      mark.append(title);
      mark.dataset.id = id;
      mark.classList.add('reader-mark');
      mark.addEventListener('click', () => choose(portal ? forward(id) : id));
      marks.set(id,mark);
      layer.append(mark);
    }
    const holes = new Map(Array.from(marks, ([id, mark]) => [id, cutout(mark)]));
    for (const link of links) {
      link.cutout = cutout(link.line,true);
      if (link.guard) link.labelCutout = cutout(link.guard);
    }
    // An unlabelled merge may sit between an action and its real neighbours.
    // Walk through joins only, in the same direction, and stop at actions.
    function adjacent(id, reverse, option) {
      const targets = new Set();
      const queue = [id], visited = new Set();
      const edges = new Set();
      while (queue.length) {
        const from = queue.pop();
        if (visited.has(from)) continue;
        visited.add(from);
        for (const link of links) {
          if ((reverse ? link.to : link.from) !== from) continue;
          if (from === id && option != null && link.index !== option) continue;
          edges.add(link);
          const next = reverse ? link.from : link.to;
          targets.add(next);
          if (nodes.get(next)?.[1] === 'merge') queue.push(next);
        }
      }
      return {edges,targets};
    }
    function trace(id, option, focused) {
      const source = option == null ? id : links.find(link=>link.index === option)?.from ?? id;
      const outgoing = adjacent(source,false,option);
      const incoming = focused ? adjacent(id,true) : null;
      veil.classList.toggle('is-on',focused);
      for (const link of links) {
        const lit = outgoing.edges.has(link);
        link.line.classList.toggle('is-lit',lit);
        link.guard?.classList.toggle('is-lit',lit);
        if (focused) {
          const visible = lit || incoming.edges.has(link);
          link.cutout.style.display = visible ? '' : 'none';
          if (link.labelCutout) link.labelCutout.style.display = visible ? '' : 'none';
        }
      }
      for (const [key, mark] of marks) {
        const near = focused && (key === id || key === source || outgoing.targets.has(key) || incoming.targets.has(key));
        mark.classList.toggle('is-source',option != null && key === source);
        mark.classList.toggle('is-next',option != null && outgoing.targets.has(key));
        mark.classList.toggle('is-near',near);
        if (focused) holes.get(key).style.display = near ? '' : 'none';
      }
    }
    return {layer,marks,trace};
  }

  function viewer(model, api) {
    const frame = el('section', 'panel uml-panel uml-direct-viewer');
    const roleBar = group('bpmn-roles');
    roleBar.setAttribute('aria-label','Перейти к задаче по роли');
    roleBar.append(group('bpmn-roles-title',readerIcon('owner'),el('span','','Роли')));
    const roleMenus = new Map();
    for (const [id,type,label,role] of model.nodes) {
      if (!role || !['action','decision','call'].includes(type)) continue;
      if (!roleMenus.has(role)) {
        const control=el('label','bpmn-role');
        const menu=el('select','');
        menu.setAttribute('aria-label',role+' · перейти к шагу');
        menu.append(new Option(role,''));
        menu.options[0].disabled=true;
        menu.addEventListener('change',()=>{
          const id=menu.value;
          menu.value='';
          if (id) select(id);
        });
        control.append(el('span','',role),readerIcon('next'),menu);
        roleMenus.set(role,{control,menu});
        roleBar.append(control);
      }
      roleMenus.get(role).menu.append(new Option(label,id));
    }
    roleBar.hidden=!roleMenus.size;
    frame.setAttribute('aria-label', 'Просмотр BPMN-модели');
    const viewport = el('div', 'uml-viewport');
    viewport.tabIndex = 0;
    viewport.setAttribute('aria-label', 'BPMN-схема. Перемещайтесь стрелками или мышью. В режиме «По шагам» можно выбрать любой блок.');
    const picture = el('img');
    picture.alt = 'BPMN-схема «' + model.title + '»';
    picture.decoding = 'async';
    const laneHeader = el('div', 'uml-lane-header');
    laneHeader.setAttribute('aria-hidden', 'true');
    laneHeader.hidden = true;
    const sheet = group('uml-sheet', picture, laneHeader);
    const status = el('p', 'status', 'Загружается схема…');
    status.setAttribute('role', 'status');
    const nodes = new Map(model.nodes.map(node => [node[0],node]));
    const out = id => model.edges.filter(edge => edge[0] === id);
    // A diamond with one exit and no condition joins paths. Keep it on the diagram
    // and in the full transition table, skip it when reading a sequence of actions.
    function forward(id, stop) {
      const seen = new Set();
      while (id !== stop && nodes.get(id)?.[1] === 'merge' && !seen.has(id)) {
        seen.add(id);
        const edges = out(id);
        if (edges.length !== 1 || edges[0][2]) break;
        id = edges[0][1];
      }
      return id;
    }
    const start = model.nodes.find(node => node[1] === 'start')?.[0] || model.nodes[0][0];
    const first = out(start).length === 1 && !out(start)[0][2] ? forward(out(start)[0][1]) : start;
    const outline = window.AtlasParts.byModel[model.id];
    const byBlock = new Map(outline?.parts.flatMap(part=>part.ids.map(id=>[id,part])));
    const saved = api.getReader?.();
    const restored = saved?.modelId === model.id && nodes.has(saved.active);
    const entry = api.entryNode?.(model.id);
    let active = restored ? saved.active : nodes.has(entry) ? entry : first;
    const initialPart = restored ? saved.part : api.entryPart?.();
    const partFor = (id,preferred) => outline.parts.find(p=>p.key===preferred && p.visible.includes(id)) || byBlock.get(id);
    let mode = !outline ? null : initialPart === 'full' ? 'full' :
      initialPart === 'overview' || (!restored && !entry) ? 'overview' : partFor(active,initialPart).key;
    let lastPart = restored ? saved.lastPart : mode;
    let navigation;
    const currentPart = () => outline?.parts.find(part=>part.key === mode);
    let lanes = !restored || saved.lanes !== false;
    let focused = Boolean(restored && saved.focus);
    let mini;
    let trace = null;
    let marks = new Map();
    let loaded = false;
    let zoom = 'readable', readableZoom = 1, fittedZoom = 1;
    // Each visit has its own position, even when a loop reaches a node again.
    // Store the actual edge index: several choices can have the same target.
    const trail = restored && Array.isArray(saved.trail) && saved.trail.every(visit=>nodes.has(visit?.id))
      ? saved.trail.slice() : [];
    const panel = el('section', 'reader-panel');
    panel.id = 'reader-steps';
    panel.setAttribute('aria-label', 'Пошаговое чтение схемы');
    const compact = window.matchMedia('(max-width: 820px)');
    panel.hidden = restored ? !saved.stepsOpen : compact.matches && !nodes.has(entry) && out(active).length < 2;
    function save() {
      api.saveReader?.({modelId:model.id,active,part:mode,lastPart,lanes,focus:focused,stepsOpen:!panel.hidden,trail:trail.slice()});
    }
    // If the hovered segment leaves a merge, include the incoming branch
    // from the active step only when that identifies a single real choice.
    function branch(index) {
      const from = model.edges[index]?.[0];
      if (from === active || nodes.get(from)?.[1] !== 'merge') return index;
      const choices = out(active).filter(([,to])=>forward(to,from) === from);
      return choices.length === 1 ? model.edges.indexOf(choices[0]) : index;
    }
    function highlight(index) {
      const option = index == null ? null : branch(index);
      trace?.(active,option,focused);
      for (const button of panel.querySelectorAll('.reader-option')) {
        button.classList.toggle('is-preview',Number(button.dataset.edge) === option);
      }
    }
    const stage = group('reader-stage',viewport,panel);
    const value = el('output', 'uml-scale', '—');
    value.setAttribute('aria-live', 'polite');
    const scale = () => zoom === 'readable' ? readableZoom : zoom === 'fit' ? fittedZoom : zoom;
    function readingBounds() {
      const box = marks.get(active)?.getBBox();
      if (!box || lanes || !compact.matches || nodes.get(active)?.[1] !== 'decision') return box;
      // Include nearby branch labels when a small shift or zoom is enough.
      // A distant return path must never shrink the whole diagram.
      let left = box.x, right = box.x + box.width;
      for (const label of sheet.querySelectorAll('.reader-condition')) {
        if (label.dataset.from !== active) continue;
        const bounds = label.getBBox();
        if (Math.abs(bounds.y - box.y) > 280) continue;
        left = Math.min(left,bounds.x);
        right = Math.max(right,bounds.x + bounds.width);
      }
      if ((right-left)*.78 > viewport.clientWidth-18) return box;
      return {x:left,width:right-left,height:box.height};
    }
    function size() {
      if (!loaded || !viewport.clientWidth || !viewport.clientHeight) return;
      const width = picture.naturalWidth;
      const height = picture.naturalHeight;
      const availableWidth = Math.max(viewport.clientWidth - 4, 1);
      const availableHeight = Math.max(viewport.clientHeight - 4, 1);
      fittedZoom = Math.min(1, availableWidth / width, availableHeight / height);
      const box = readingBounds();
      const safeRatio = box ? Math.min((availableWidth - 14) / box.width, (availableHeight - 14) / box.height) : 1.25;
      const readingScale = lanes ? 1 : Math.max(compact.matches ? .97 : .85, Math.min(1.05, availableWidth / width));
      readableZoom = Math.max(.35, Math.min(readingScale, availableWidth / 265, safeRatio));
      const ratio = scale();
      sheet.classList.toggle('reader-dense',ratio < .5);
      sheet.style.width = width * ratio + 'px';
      if (lanes) {
        const top = 16 * ratio;
        const rowHeight = 64 * ratio;
        laneHeader.hidden = height * ratio <= availableHeight || rowHeight > availableHeight / 3 ||
          rowHeight + (box?.height || 0) * ratio + 14 > availableHeight;
        laneHeader.style.marginTop = top + 'px';
        laneHeader.style.height = rowHeight + 'px';
        laneHeader.style.backgroundPositionY = -top + 'px';
      }
      value.textContent = Math.round(ratio * 100) + '%';
      minus.disabled = ratio <= Math.min(.1,fittedZoom);
      plus.disabled = ratio >= 4;
      fit.setAttribute('aria-pressed',String(zoom === 'fit'));
      mini?.update();
    }
    let anchor;
    function center() {
      const mark = marks.get(active);
      if (!loaded || !mark || zoom === 'fit') return;
      const box = mark.getBoundingClientRect();
      const bounds = viewport.getBoundingClientRect();
      const header = laneHeader.offsetHeight;
      const group = zoom === 'readable' && readingBounds();
      const shift = group ? (group.x + group.width/2 - mark.getBBox().x) * scale() : box.width/2;
      viewport.scrollLeft += box.left + shift - bounds.left - viewport.clientWidth/2;
      const available = viewport.clientHeight - header;
      const offset = Math.min(available / 2,Math.max(available * .34,box.height / 2 + 14));
      viewport.scrollTop += box.top + box.height/2 - bounds.top - header - offset;
      if (active === first && viewport.scrollTop < 80 * scale()) viewport.scrollTop = 0;
      anchor = {left:viewport.scrollLeft,top:viewport.scrollTop,width:viewport.clientWidth,height:viewport.clientHeight};
    }
    // Keep an automatically located block in view across breakpoints.
    // Scrolling by hand or via the minimap releases that anchor. A resize
    // may itself clamp scrollLeft/Top, so compare only at the same size.
    viewport.addEventListener('scroll',() => {
      if (anchor && anchor.width === viewport.clientWidth && anchor.height === viewport.clientHeight &&
          (anchor.left !== viewport.scrollLeft || anchor.top !== viewport.scrollTop)) anchor = null;
    },{passive:true});
    function focusBlock() {
      const block = marks.get(active)?.getBBox();
      if (zoom === 'fit' || scale() < .9 || scale() > 1.5 ||
          (block && (block.width * scale() > viewport.clientWidth - 18 || block.height * scale() > viewport.clientHeight - 18))) zoom = 'readable';
      size();
      center();
    }
    function setZoom(next) {
      anchor = null;
      const base = viewport.getBoundingClientRect();
      const image = picture.getBoundingClientRect();
      const x = image.width <= viewport.clientWidth ? .5 : (base.left + viewport.clientWidth/2 - image.left) / image.width;
      const y = image.height <= viewport.clientHeight ? .5 : (base.top + viewport.clientHeight/2 - image.top) / image.height;
      zoom = Math.min(Math.max(next, Math.min(.1, fittedZoom)), 4);
      size();
      const after = picture.getBoundingClientRect();
      viewport.scrollLeft += x * after.width + after.left - base.left - viewport.clientWidth/2;
      viewport.scrollTop += y * after.height + after.top - base.top - viewport.clientHeight/2;
    }
    function rewind(position) {
      if (!trail[position]) return;
      const {id,part} = trail[position];
      trail.length = position;
      select(id,false,mode==='full' ? undefined : part);
    }
    const back = readerButton('back', 'Назад', () => rewind(trail.length-1));
    const restart = readerButton('reset', 'В начало', () => {
      trail.length = 0;
      select(first,false);
    });
    const blockPick = el('select', 'reader-picker');
    blockPick.setAttribute('aria-label', 'Перейти к блоку');
    const placeholder = el('option', '', 'Перейти к блоку…');
    placeholder.value = '';
    placeholder.disabled = true;
    blockPick.append(placeholder);
    for (const [id,type] of model.nodes) {
      if (['start','merge','end','stop'].includes(type)) continue;
      const node = nodes.get(id);
      const opt = el('option', '', [nodeLabel(node),node[3]].filter(Boolean).join(' · '));
      opt.value = id;
      blockPick.append(opt);
    }
    blockPick.value = '';
    blockPick.addEventListener('change', () => select(blockPick.value));
    const details = el('div', 'reader-details');
    const close = readerButton('close', 'Скрыть шаги', () => {
      showSteps(false);
      save();
      steps.focus({preventScroll:true});
    },'reader-square');
    const path = el('details','reader-trail');
    const summary = el('summary');
    const count = el('span','reader-count');
    const visits = el('ol','reader-visits');
    summary.append(readerIcon('history'),el('span','','История шагов'),count);
    path.append(summary,visits);
    panel.append(group('reader-history',back,restart,close),path,details,group('reader-index',blockPick));
    function guardBadge(guard) {
      const badge = el('strong','reader-guard',guard);
      if (/^(да|нет)$/i.test(guard)) badge.dataset.answer = guard.toLowerCase();
      return badge;
    }
    function drawTrail() {
      path.hidden = !trail.length;
      count.textContent = trail.length;
      visits.replaceChildren();
      if (!path.open) return;
      for (const [position, visit] of trail.entries()) {
        const node = nodes.get(visit.id);
        const edge = model.edges[visit.edge];
        const button = action('',()=>rewind(position),'reader-visit');
        button.dataset.nodeId = visit.id;
        const caption = el('span','reader-visit-label');
        caption.append(el('span','',nodeLabel(node)));
        if (edge?.[2]) caption.append(guardBadge(edge[2]));
        if (!edge) caption.append(el('small','','Переход вручную'));
        const number = el('span','reader-seq',String(position+1));
        button.append(number,caption,readerIcon('reset'));
        const item = el('li');
        item.append(button);
        visits.append(item);
      }
    }
    path.addEventListener('toggle',drawTrail);
    function paint() {
      const node = nodes.get(active);
      for (const [role,{control,menu}] of roleMenus) {
        const current = mode !== 'overview' && role === node[3];
        control.classList.toggle('is-current', current);
        if (!current) {
          menu.removeAttribute('aria-current');
          continue;
        }
        menu.setAttribute('aria-current', 'true');
        // Keep the responsible actor visible without scrolling the whole page.
        if (roleBar.scrollWidth > roleBar.clientWidth) {
          const item = control.getBoundingClientRect();
          const bar = roleBar.getBoundingClientRect();
          if (item.left < bar.left || item.right > bar.right) {
            roleBar.scrollLeft += item.left - bar.left - Math.max(10, (bar.width - item.width) / 2);
          }
        }
      }
      for (const [id,mark] of marks) mark.classList.toggle('is-chosen',id === active);
      highlight();
      mini?.update();
      drawTrail();
      const edges = out(active);
      back.disabled = !trail.length;
      restart.disabled = active === first && !trail.length;
      blockPick.value = '';
      const label = el('span','reader-kind',nodeKinds[node[1]] || 'Блок');
      if (node[1] === 'decision') label.prepend(readerIcon('branch'));
      const locate = readerButton('target','Показать на схеме',focusBlock,'reader-square');
      locate.hidden = !marks.has(active);
      const name = el('h3', '', nodeLabel(node));
      name.tabIndex = -1;
      const current = group('reader-current',group('reader-kicker',label,locate),name);
      current.dataset.nodeId = active;
      if (node[3] && node[3] !== 'Управление потоком') {
        current.append(group('reader-role', readerIcon('owner'),el('span','',node[3])));
      }
      if (node[1] === 'start' && model.trigger) current.append(el('p','',model.trigger));
      details.replaceChildren(current);
      if (!edges.length) {
        details.append(readerButton('reset','Пройти ещё раз',() => restart.click(),'reader-repeat'));
      } else {
        const options = group('reader-options');
        options.append(el('h4','',edges.length > 1 ? 'Выберите переход' : 'Следующий шаг'));
        for (const edge of edges) {
          const [,to,guard] = edge;
          const id = forward(to);
          const next = nodes.get(id);
          const index = model.edges.indexOf(edge);
          const button = action('',() => follow(index),'reader-option');
          button.dataset.nodeId = id;
          button.dataset.edge = index;
          const preview = () => highlight(index);
          button.addEventListener('pointerenter',preview);
          button.addEventListener('focus',preview);
          button.addEventListener('pointerleave',()=>highlight());
          button.addEventListener('blur',()=>highlight());
          const text = group('reader-option-label');
          if (guard) text.append(guardBadge(guard));
          if (currentPart() && !currentPart().visible.includes(id)) {
            text.append(el('small','part-destination','→ ' + byBlock.get(id).title));
          }
          text.append(el('span','',nodeLabel(next)));
          if (next[3] && next[3] !== 'Управление потоком') text.append(el('small','',next[3]));
          button.append(text,readerIcon('next'));
          options.append(button);
        }
        details.append(options);
      }
      const part = currentPart();
      if (part) {
        const entrances = new Map();
        for (const [from,to] of model.edges) {
          if (byBlock.get(from).visible.includes(to) || byBlock.get(to)!==part) continue;
          const destination = forward(to);
          if (!entrances.has(destination)) entrances.set(destination,outline.portals[to] || nodeLabel(nodes.get(destination)));
        }
        // Some parts contain independent branches, e.g. a web deletion
        // and a Telegram deletion. List the other entry points explicitly.
        if (entrances.size > 1) {
          const other = el('details','part-other');
          other.append(el('summary','','Другие входы в подпроцесс'));
          for (const [id,label] of entrances) {
            if (id === active) continue;
            const button = action(label,()=>select(id),'part-jump');
            button.dataset.nodeId = id;
            other.append(button);
          }
          details.append(other);
        }
      }
    }
    function showSteps(open) {
      panel.hidden = !open;
      steps.setAttribute('aria-expanded', String(open));
      stage.classList.toggle('is-reading',open);
      size();
    }
    function follow(segment) {
      const index = branch(segment);
      const edge = model.edges[index];
      if (!edge) return;
      const [from,to] = edge;
      // Selecting a guard elsewhere first jumps to its source. Do not invent
      // an edge from the previously selected node to that branch.
      if (from !== active) trail.push({id:active,edge:null,part:currentPart()?.key});
      trail.push({id:from,edge:index,part:currentPart()?.visible.includes(from) ? mode : undefined});
      select(forward(to),false);
    }
    function switchPart(next, restart = false) {
      if (next === mode && !restart) return;
      if (restart) {
        trail.length = 0;
        select(first,false,byBlock.get(first).key);
        return;
      }
      if (next === 'overview' || next === 'full') {
        mode = next;
        syncView();
        save();
        if (mode === 'full') {
          zoom = 'readable';
          load();
          paint();
        }
        else navigation.focus(partFor(active,lastPart));
      } else {
        const part = outline.parts.find(item=>item.key === next);
        if (!part) return;
        const remember = mode !== 'overview' || trail.length > 0;
        select(partFor(active,lastPart)===part ? active : part.entry,remember,next);
      }
    }
    function syncView() {
      if (!navigation) return;
      const overview = mode === 'overview';
      toolbar.hidden = stage.hidden = tip.hidden = overview;
      if (currentPart()) lastPart=mode;
      navigation.update(mode,partFor(active,lastPart));
      roleBar.classList.toggle('overview-roles',overview);
      legend();
      frame.dataset.part = mode;
      if (overview) {
        sheet.querySelector('.reader-overlay')?.remove();
        marks = new Map();
        trace = null;
        loaded = false;
      }
    }
    function select(id,remember = true, explicitPart) {
      if (!nodes.has(id)) return;
      if (remember && id !== active) {
        const options = out(active).filter(([,to])=>to === id || forward(to) === id);
        trail.push({id:active,edge:options.length === 1 ? model.edges.indexOf(options[0]) : null,part:currentPart()?.key});
      }
      const previousMode = mode;
      if (outline) mode = explicitPart || (mode === 'full' ? 'full' : partFor(id,mode).key);
      active = id;
      syncView();
      if (mode !== previousMode) {
        zoom = 'readable';
        load();
      }
      path.open = false;
      showSteps(true);
      paint();
      save();
      frame.dispatchEvent(new CustomEvent('reader-select',{detail:id}));
      focusBlock();
      panel.scrollTop = 0;
      details.querySelector('h3').focus({preventScroll:true});
      if (compact.matches || (previousMode==='overview' && frame.getBoundingClientRect().top < 0)) {
        frame.scrollIntoView({block:'start'});
      }
    }
    function load(retry = false) {
      loaded = false;
      marks = new Map();
      mini?.update();
      trace = null;
      focus.disabled = true;
      sheet.querySelector('.reader-overlay')?.remove();
      picture.hidden = true;
      laneHeader.hidden = true;
      status.hidden = false;
      status.textContent = 'Загружается схема…';
      const part = currentPart();
      const file = part ? 'diagrams/parts/' + model.id + '-' + part.key + (lanes ? '-lanes' : '') + '.svg' :
        lanes || !model.flowDiagram ? model.diagram : model.flowDiagram;
      picture.alt = 'BPMN-схема «' + model.title + (part ? ' · ' + part.title : '') + '»';
      const url = new URL(file, document.baseURI);
      url.searchParams.set('v', data().source.version.id);
      if (retry) url.searchParams.set('retry', String(Date.now()));
      picture.src = url.href;
      fetch(url).then(response => {
        if (!response.ok) throw Error('SVG unavailable');
        return response.text();
      }).then(xml => {
        if (mode === 'overview' || picture.src !== url.href) return;
        const overlay = nodeLayer(xml,nodes,select,follow,highlight,forward);
        marks = overlay.marks;
        trace = overlay.trace;
        focus.disabled = !marks.size;
        sheet.append(overlay.layer);
        paint();
        if (loaded) { size(); center(); }
      }).catch(() => { /* Keep the native image and text navigation available offline. */ });
    }
    picture.addEventListener('load', () => {
      if (mode === 'overview') return;
      loaded = true;
      picture.hidden = false;
      if (lanes) laneHeader.style.backgroundImage = 'url("' + picture.src + '")';
      status.hidden = true;
      size();
      center();
    });
    picture.addEventListener('error', () => {
      loaded = false;
      picture.hidden = true;
      status.hidden = false;
      status.replaceChildren(document.createTextNode('Не удалось загрузить схему. '),
        action('Попробовать ещё раз', () => load(true)));
    });
    // Touch scrolling stays native, including browser pinch zoom.
    let drag;
    viewport.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !loaded || zoom === 'fit') return;
      if (e.offsetX >= viewport.clientWidth && e.target === viewport) return;
      drag = {x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
    });
    viewport.addEventListener('pointermove', e => {
      if (!drag || !(e.buttons & 1)) return;
      const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
      if (!viewport.hasPointerCapture(e.pointerId)) {
        if (Math.hypot(dx,dy) < 4) return;
        viewport.setPointerCapture(e.pointerId);
        viewport.classList.add('reader-dragging');
      }
      viewport.scrollTo(drag.left + dx,drag.top + dy);
    });
    const release = () => {drag = null; viewport.classList.remove('reader-dragging');};
    for (const event of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(event,release);
    picture.draggable = false;
    const minus = readerButton('minus','Уменьшить',() => setZoom(scale() / 1.25),'reader-square uml-zoom-button');
    const plus = readerButton('plus','Увеличить',() => setZoom(scale() * 1.25),'reader-square uml-zoom-button');
    const fit = readerButton('fit',outline ? 'Вписать' : 'Вся схема',() => {
      if (zoom === 'fit') focusBlock();
      else {zoom = 'fit'; size(); viewport.scrollTo(0,0);}
    },'reader-fit');
    const focus = readerButton('focus','Фокус',()=>{
      focused = !focused;
      focus.setAttribute('aria-pressed',String(focused));
      highlight();
      if (focused && zoom !== 'fit') center();
      save();
    },'reader-focus');
    focus.title = 'Фокус на выбранном блоке и ближайших переходах';
    focus.setAttribute('aria-pressed',String(focused));
    const full = readerButton('full','На весь экран',() => {
      const dialog = el('dialog','uml-dialog');
      dialog.setAttribute('aria-label',model.title);
      const placeholder = document.createComment('viewer');
      frame.before(placeholder);
      const done = readerButton('close','Закрыть',() => dialog.close());
      const head = group('reader-dialog-head',el('h2','',model.title),done);
      full.hidden = true;
      dialog.append(head,frame);
      document.body.append(dialog);
      dialog.addEventListener('close',() => {
        placeholder.replaceWith(frame);
        full.hidden = false;
        dialog.remove();
        size();
        center();
        full.focus({preventScroll:true});
      },{once:true});
      dialog.showModal();
      size();
      center();
    },'reader-full');
    const steps = readerButton('steps','По шагам',() => {
      showSteps(panel.hidden);
      save();
      if (!panel.hidden) {
        focusBlock();
        if (compact.matches) frame.scrollIntoView({block:'start'});
      }
    },'reader-toggle');
    steps.setAttribute('aria-controls',panel.id);
    const toolbar = group('uml-toolbar actions',group('reader-zoom',minus,value,plus),fit,full,focus,steps);
    if (model.flowDiagram) {
      const modes = group('reader-modes');
      modes.setAttribute('role','group');
      modes.setAttribute('aria-label','Вид диаграммы');
      for (const [key,title] of [['lanes','По ролям'],['flow','Компактно']]) {
        const button = readerButton(key,title,()=>{
          const next = key === 'lanes';
          if (lanes === next) return;
          lanes = next;
          for (const item of modes.children) item.setAttribute('aria-pressed',String(item === button));
          zoom = 'readable';
          viewport.scrollTo(0,0);
          save();
          load();
        });
        button.setAttribute('aria-pressed',String(lanes === (key === 'lanes')));
        modes.append(button);
      }
      toolbar.prepend(modes);
    }
    const tip = group('reader-help');
    const keyItems = [['start','Начало'],['action','Задача'],['decision','Выбор ветви'],
      ['call','Вызов процесса'],['merge','Слияние'],['end','Завершение']];
    function legend() {
      const part = currentPart();
      const items = part ? model.nodes.filter(node=>part.visible.includes(node[0])) : model.nodes;
      tip.replaceChildren();
      for (const [key, text] of keyItems) {
        if (!items.some(([,type])=>type === key || (key === 'action' && type === 'state'))) continue;
        const entry = el('span','reader-key');
        entry.append(el('i','key-'+key),text);
        tip.append(entry);
      }
      if (part && model.edges.some(([a,b])=>byBlock.get(a)===part && !part.visible.includes(b))) {
        const jump = el('span','reader-key');
        jump.append(el('i','key-portal'),'Другой подпроцесс');
        tip.append(jump);
      }
      const hint = el('span','reader-key hint');
      hint.append(readerIcon('select'),'Выберите блок, стрелку или условие');
      tip.append(hint);
    }
    if (!outline) legend();
    viewport.append(status,sheet);
    if (outline) {
      navigation = window.AtlasBreakdown.create(model,outline,switchPart,index=>{
        if (!trail.length) active = model.edges[index][0];
        follow(index);
      });
      frame.classList.add('part-viewer');
      frame.append(navigation.bar,roleBar,navigation.overview);
      syncView();
    }
    if (!outline) frame.append(roleBar);
    frame.append(toolbar,stage,tip);
    mini = window.AtlasMiniMap.create({viewport,stage,sheet,toolbar,frame,picture,getActive:()=>active,getMarks:()=>marks});
    showSteps(!panel.hidden);
    paint();
    const observer = new ResizeObserver(() => {
      if (!frame.isConnected) { observer.disconnect(); return; }
      size();
      if (anchor && !panel.hidden && !drag && zoom !== 'fit') center();
    });
    observer.observe(viewport);
    if (mode !== 'overview') load();
    return {frame, first: active, locate(id) {
      select(id,id !== active);
      frame.scrollIntoView({block:'start'});
    }};
  }

  function modelPage(root, item, api) {
    root.classList.add('uml-page');
    // The catalogue is immutable. Use the same resolved roles as the renderer
    // for the reading panel and the accessible transition table.
    item = {...item,nodes:item.nodes.map(([id,type,label])=>{
      const role = item.roles.get(id);
      return [id,type,label,['start','end','merge'].includes(type) || role==='Управление потоком' ? '' : role];
    })};
    const display = viewer(item,api);
    const back = readerButton('back','Назад',() => api.back(),'reader-back');
    const onMap = readerButton('map','На карте',() => api.showOnMap('model',item.id));
    const copy = readerButton('link','Копировать ссылку',() => api.copy('model',item.id),'reader-copy');
    const download = el('a','reader-btn reader-download');
    download.href = item.bpmn+'?v='+data().source.version.id;
    download.download = 'Atlas-'+item.id+'.bpmn';
    download.title = 'Скачать полную модель BPMN 2.0 с ролями';
    download.setAttribute('aria-label',download.title);
    download.append(readerIcon('download'),el('span','','Скачать BPMN'));
    const info = group('reader-info',el('span','reader-code',item.id),el('span','',labels[item.kind]),
      el('span','reader-section',sectionName(item.sectionId)),el('span','reader-scope',labels[item.scope]));
    root.append(group('uml-page-header',group('reader-nav',back,info,onMap,download,copy),
      item.scope === 'poly' ? el('span','reader-proposal','Целевой контур Poly') : null,el('h1','',item.title)),display.frame);
    const raw = el('details', 'atlas-raw-transitions');
    raw.append(el('summary', '', 'Таблица переходов'), transitions(item));
    root.append(blockGroup('Описание модели',
      facts([['Запуск', item.trigger], ['Входные данные', item.inputs], ['Результат', item.outputs]])),
      blockGroup('Блоки и переходы', transitionBlocks(item,display), raw));
    if (item.kind==='state') {
      const legacy = el('a','reader-btn reader-source','Открыть исходную диаграмму состояний');
      legacy.href = item.sourceDiagram;
      legacy.target = '_blank';
      legacy.rel = 'noopener';
      root.append(blockGroup('Состояния и события',
        item.lifecycleNote ? el('p','',item.lifecycleNote) : el('p','','Для сверки статусов и переходов доступна исходная модель.'),
        legacy));
    }
    if (item.notes?.length) root.append(blockGroup('Пояснения', textBlocks(item.notes, 'Примечание', 'note')));
    if (item.processIds.length) {
      root.append(blockGroup('Связанные процессы',
        group('cards', ...item.processIds.map(id => processRecord(data().processes.get(id), api)))));
    }
    if (known(item.source)) root.append(el('p', 'meta', 'Источник · '+item.source));
  }

  function notFound(root, api) {
    root.append(heading('Материал не найден'),
      empty('Ссылка недействительна', 'Проверьте адрес или найдите доступный материал в атласе.',
        action('Открыть карту', () => api.go('atlas'), 'primary')));
  }

  function render(root, state, api) {
    const searchInput = state.view === 'search' && root.querySelector('#atlas-search-input');
    if (searchInput) {
      if (searchInput.value !== (state.query || '')) searchInput.value = state.query || '';
      renderSearchResults(root.querySelector('.search-results-region'), state, api);
      return;
    }
    const panel = el('article', 'page-view');
    switch (state.view) {
      case 'processes':
      case 'models': catalog(panel, state, api); break;
      case 'scenarios': scenariosPage(panel, api); break;
      case 'search': searchPage(panel, state, api); break;
      case 'section': {
        const item = data().sections.get(state.id);
        item ? sectionPage(panel, item, api) : notFound(panel, api);
        break;
      }
      case 'process': {
        const item = data().processes.get(state.id);
        item ? processPage(panel, item, state, api) : notFound(panel, api);
        break;
      }
      case 'model': {
        const item = data().models.get(state.id);
        item ? modelPage(panel, item, api) : notFound(panel, api);
        break;
      }
      default: notFound(panel, api);
    }
    root.replaceChildren(panel);
  }
  window.AtlasPages = { render, search };
})();
