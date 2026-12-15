(() => {
  'use strict';

  const unrecorded = 'Не указано в исходных материалах';
  const labels = {
    section: 'Раздел', process: 'Процесс', model: 'UML-модель', scenario: 'Сценарий',
    activity: 'Диаграмма деятельности', state: 'Диаграмма состояний',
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
      ['section', 'Раздел', [...data().sections].map(([id, value]) => [id, value.title])],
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
      meta: [item.id, sectionName(item.sectionId), modelsCount(item.modelIds.length)],
      actions: [action('Показать на карте', () => api.showOnMap('process', item.id))]
    });
  }

  function modelRecord(item, api, showMap = false) {
    return record(api, {
      view: 'model', id: item.id, title: item.title, summary: item.trigger,
      meta: [item.id, labels[item.kind], sectionName(item.sectionId), labels[item.scope]],
      actions: showMap ? [action('Показать на карте', () => api.showOnMap('model', item.id))] : []
    });
  }

  function catalog(root, state, api) {
    const isModels = state.view === 'models';
    const filters = state.filters || {};
    const entries = [...(isModels ? data().models : data().processes).values()].filter(item =>
      (!filters.section || item.sectionId === filters.section) &&
      (!filters.scope || item.scope === filters.scope) &&
      (!isModels || !filters.kind || item.kind === filters.kind));
    root.append(heading(isModels ? 'Модели' : 'Процессы'), catalogHeader(state.view, state, api),
      el('p', 'status', isModels ? modelsCount(entries.length) : processesCount(entries.length)));
    const build = isModels ? item => modelRecord(item, api, true) : item => processRecord(item, api);
    if (entries.length) root.append(group('cards', ...entries.map(build)));
    else root.append(empty('Нет совпадений', 'Измените раздел, контур или тип модели.'));
  }

  function sectionPage(root, item, api) {
    root.append(heading(item.title, item.description,
      action('Показать на карте', () => api.showOnMap('section', item.id)),
      action('Копировать ссылку', () => api.copy('section', item.id))));
    root.append(facts([['Контур', labels[item.scope]], ['Процессы', String(item.processIds.length)], ['UML-модели', String(item.modelIds.length)]]));
    if (item.processIds.length) {
      root.append(blockGroup('Процессы раздела',
        group('cards', ...item.processIds.map(id => processRecord(data().processes.get(id), api)))));
    }
    const localRoutes = data().source.sectionRoutes[item.id];
    if (localRoutes.length) {
      const cards = localRoutes.map(route => {
        const info = el('article', 'record');
        const localProcesses = [...new Set(route.steps.map(step => step.processId))];
        info.append(el('h3', '', route.title), list(route.summary),
          el('p', 'meta', localProcesses.map(id => data().processes.get(id).title).join(' · ')),
          group('actions', action('Открыть на карте раздела', () => api.startScenario(route.id, item.id), 'primary')));
        return info;
      });
      root.append(blockGroup('Сквозные сценарии раздела', group('cards', ...cards)));
    }
    root.append(blockGroup('UML-модели раздела',
      group('cards', ...item.modelIds.map(id => modelRecord(data().models.get(id), api)))));
  }

  function scenariosPage(root, api) {
    root.append(heading('Сквозные сценарии'));
    const cards = el('div', 'cards');
    for (const route of data().scenarios.values()) {
      const info = el('article', 'record');
      info.append(group('meta', tag(labels[route.scope]), tag(route.mode === 'overview' ? 'Требует уточнения' : '')),
        el('h2', '', route.title), list(route.goal), facts([['Начало', route.start], ['Результат', route.outcome]]),
        group('actions',
          action(route.mode === 'overview' ? 'Открыть обзор' : 'Пройти по шагам', () => api.startScenario(route.id), 'primary')));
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
      [item.trigger, item.inputs, item.outputs, item.notes, item.nodes?.map(node => node[2]), item.edges?.map(edge => edge[2])]);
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

  function renderSearchResults(root, state, api) {
    root.replaceChildren();
    const query = normalize(state.query);
    const terms = query.split(/\s+/).filter(Boolean);
    if (!terms.length) {
      root.append(empty('Найдите материал', 'Введите название, номер или слово из описания.'));
      return;
    }
    const cachedData = data();
    cachedData.search ??= buildSearchIndex();
    const ranked = cachedData.search.filter(entry => terms.every(term => entry.corpus.includes(term))).map(entry => {
      const title = normalize(entry.item.title);
      const id = normalize(entry.item.id);
      const rank = Number(id === query) * 1000 + Number(title === query) * 900 +
        Number(id.startsWith(query)) * 100 + Number(title.includes(query)) * 60 +
        terms.filter(term => title.includes(term)).length * 10;
      return {...entry, rank};
    }).sort((a, b) => b.rank - a.rank || a.item.title.localeCompare(b.item.title, 'ru'));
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
        view, id: item.id, title: item.title, meta: [labels[view], item.id, context],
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
    root.append(group('actions page-return', action('Вернуться', () => api.back())),
      heading(item.title, textValue(item.goal)[0],
        action('Показать на карте', () => api.showOnMap('process', item.id)),
        action('Копировать ссылку', () => api.copy('process', item.id))),
      group('meta', tag(item.id), tag(sectionName(item.sectionId)), tag(labels[item.scope])));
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
      panel.append(
        blockGroup('Паспорт процесса', facts([['Назначение', item.goal], ['Область применения', sectionName(item.sectionId)],
          ['Запускающее событие', item.trigger], ['Участники', item.participants]])),
        blockGroup('Действия процесса', processBlocks(item, api)),
        blockGroup('Конечные состояния', textBlocks(item.outcomes, 'Исход', 'outcome')));
    } else if (active === 'diagrams') {
      panel.append(blockGroup('UML-модели', group('cards', ...item.modelIds.map(id => modelRecord(data().models.get(id), api)))));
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
    stop:'Завершение', action:'Действие', call:'Подпроцесс', decision:'Развилка', state:'Состояние'};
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
    for (const [index, title] of actions.entries()) {
      const matches = modelsWithNodes.flatMap(({ model, nodes }) =>
        model.nodes.filter(node => nodeLabel(node) === title).map(node => ({ model, node, nodes })));
      const card = el('li', 'record atlas-text-block');
      const type = matches[0]?.node[1] || 'action';
      card.dataset.kind = type;
      card.append(el('small', 'atlas-node-kicker', String(index + 1).padStart(2, '0') + ' · ' + (nodeKinds[type] || 'Элемент')),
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
          detail.append(link(api, 'Открыть UML ' + model.id, 'model', model.id));
          card.append(detail);
        }
      }
      grid.append(card);
    }
    return grid;
  }

  function transitionBlocks(model) {
    const items = model.nodes;
    if (!items.length) return el('p', 'status', unrecorded);
    const nodes = new Map(items.map(node => [node[0], node]));
    const board = el('div', 'atlas-transition-board');
    const flow = el('div', 'atlas-transition-flow');
    flow.setAttribute('aria-label', 'Связи выбранного блока');
    const navigation = el('nav', 'atlas-node-navigation');
    navigation.setAttribute('aria-label', 'Блоки UML-модели');
    const menu = new Map();
    const scrollKey = 'atlas-focus-' + model.id;
    let active = items.find(node => node[1] === 'start')?.[0] || items[0][0];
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
      middle.append(el('small', 'atlas-node-kicker', nodeKinds[node[1]] || 'Блок'), activeTitle);
      if (node[3]) middle.append(el('p', 'atlas-node-role', node[3]));
      const countLabel = count(outgoing.length, {one:'переход', few:'перехода', many:'переходов', other:'переходов'});
      if (outgoing.length) middle.append(tag(countLabel));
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
    const caption = el('caption', '', 'Переходы UML-модели');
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

  function viewer(model, fullscreen = false) {
    const frame = el('section', 'panel uml-panel uml-direct-viewer');
    frame.setAttribute('aria-label', 'Просмотр UML-модели');
    const viewport = el('div', 'uml-viewport');
    viewport.tabIndex = 0;
    viewport.setAttribute('aria-label', 'UML-схема. Для прокрутки используйте клавиши со стрелками.');
    const picture = el('img');
    picture.alt = 'UML-схема «' + model.title + '»';
    picture.decoding = 'async';
    const sheet = el('div', 'uml-sheet');
    const laneHeader = el('div', 'uml-lane-header');
    laneHeader.setAttribute('aria-hidden', 'true');
    laneHeader.hidden = true;
    sheet.append(picture, laneHeader);
    const status = el('p', 'status', 'Загружается схема…');
    status.setAttribute('role', 'status');
    let zoom = 'readable';
    let readableZoom = 1;
    let fittedZoom = 1;
    let loaded = false;
    const value = el('output', 'uml-scale', '—');
    value.setAttribute('aria-live', 'polite');
    const scale = () => zoom === 'readable' ? readableZoom : zoom === 'fit' ? fittedZoom : zoom;
    function size() {
      if (!loaded || !viewport.clientWidth || !viewport.clientHeight) return;
      const availableWidth = Math.max(viewport.clientWidth - 20, 1);
      const availableHeight = Math.max(viewport.clientHeight - 20, 1);
      const width = picture.naturalWidth || availableWidth;
      const height = picture.naturalHeight || availableHeight;
      const widthZoom = Math.min(1, availableWidth / width);
      fittedZoom = Math.min(widthZoom, availableHeight / height);
      const minimum = availableWidth < 600 ? .6 : .78;
      readableZoom = model.kind === 'state' ? Math.min(widthZoom, Math.max(fittedZoom, .75)) :
        Math.max(fittedZoom, minimum);
      sheet.style.width = width * scale() + 'px';
      // Mirror the SVG header at its original scale, including horizontal scrolling.
      if (model.kind === 'activity') {
        const top = 72 * scale();
        const rowHeight = 64 * scale();
        laneHeader.hidden = height * scale() <= availableHeight || rowHeight > availableHeight / 3;
        laneHeader.style.marginTop = top + 'px';
        laneHeader.style.height = rowHeight + 'px';
        laneHeader.style.backgroundPositionY = -top + 'px';
      }
      value.textContent = Math.round(scale() * 100) + '%';
    }
    function setZoom(next) {
      zoom = Math.min(Math.max(next, Math.min(.1, fittedZoom)), 5);
      size();
    }
    function load(retry = false) {
      loaded = false;
      picture.hidden = true;
      laneHeader.hidden = true;
      status.hidden = false;
      status.textContent = 'Загружается схема…';
      const url = new URL(model.diagram, document.baseURI);
      if (retry) url.searchParams.set('retry', String(Date.now()));
      picture.src = url.href;
    }
    picture.addEventListener('load', () => {
      loaded = true;
      picture.hidden = false;
      if (model.kind === 'activity') laneHeader.style.backgroundImage = 'url("' + picture.src + '")';
      status.hidden = true;
      size();
    });
    picture.addEventListener('error', () => {
      loaded = false;
      picture.hidden = true;
      status.hidden = false;
      status.replaceChildren(document.createTextNode('Не удалось загрузить схему. '),
        action('Попробовать ещё раз', () => load(true)));
    });
    const plus = action('+', () => setZoom(scale() * 1.25), 'uml-zoom-button');
    const minus = action('−', () => setZoom(scale() / 1.25), 'uml-zoom-button');
    for (const [button, label] of [[plus, 'Увеличить'], [minus, 'Уменьшить']]) {
      button.setAttribute('aria-label', label);
      button.title = label;
    }
    const fit = action('Вписать', () => { zoom = 'fit'; size(); viewport.scrollTo(0, 0); });
    const toolbar = group('uml-toolbar actions', minus, value, plus, fit);
    if (!fullscreen) {
      toolbar.append(action('На весь экран', event => {
        const opener = event.currentTarget;
        const dialog = el('dialog', 'uml-dialog');
        dialog.setAttribute('aria-label', model.title);
        const inside = viewer(model, true);
        inside.toolbar.append(action('Закрыть', () => dialog.close()));
        dialog.append(group('uml-dialog-content', el('h2', '', model.title), inside.frame));
        document.body.append(dialog);
        dialog.addEventListener('close', () => { dialog.remove(); opener.focus(); }, {once:true});
        dialog.showModal();
        inside.resize();
      }));
    }
    viewport.append(status, sheet);
    frame.append(toolbar, viewport);
    const observer = new ResizeObserver(() => {
      if (!frame.isConnected) { observer.disconnect(); return; }
      size();
    });
    observer.observe(viewport);
    load();
    return {frame, toolbar, resize:size};
  }

  function modelPage(root, item, api) {
    root.classList.add('uml-page');
    root.append(group('uml-page-header',
      heading(item.title, '', action('Вернуться', () => api.back()),
        action('Показать на карте', () => api.showOnMap('model', item.id)),
        action('Копировать ссылку', () => api.copy('model', item.id))),
      group('meta', tag(item.id), tag(labels[item.kind]), tag(sectionName(item.sectionId)), tag(labels[item.scope]),
        item.kind !== 'state' ? tag('Дорожки ответственности') : null)),
      viewer(item).frame);
    const raw = el('details', 'atlas-raw-transitions');
    raw.append(el('summary', '', 'Таблица переходов'), transitions(item));
    root.append(blockGroup('Описание модели',
      facts([['Запуск', item.trigger], ['Входные данные', item.inputs], ['Результат', item.outputs]])),
      blockGroup('Блоки и переходы', transitionBlocks(item), raw));
    if (item.notes?.length) root.append(blockGroup('Пояснения', textBlocks(item.notes, 'Примечание', 'note')));
    if (item.processIds.length) {
      root.append(blockGroup('Связанные процессы',
        group('cards', ...item.processIds.map(id => processRecord(data().processes.get(id), api)))));
    }
    if (known(item.source)) root.append(el('p', 'meta', item.source));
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
  window.AtlasPages = { render };
})();
