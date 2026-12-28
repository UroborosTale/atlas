(() => {
  'use strict';

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value) node.textContent = value;
    return node;
  }

  function button(key, label, action, { primary = false } = {}) {
    const node = element('button', primary ? 'primary' : 'secondary', label);
    node.type = 'button';
    node.dataset.scenarioControl = key;
    node.addEventListener('click', action);
    return node;
  }

  function stepButton(key, label, action, options) {
    return button(key, label, event => {
      // Changing a step redraws the panel, including the button that received the click.
      const panel = event.currentTarget.closest('.scenario-panel');
      action();
      if (matchMedia('(max-width: 979px)').matches) {
        panel.querySelector('.scenario-sheet').scrollIntoView({ block: 'start' });
      } else window.scrollTo(0,0);
      panel.querySelector('[data-scenario-control="current-title"]')?.focus({ preventScroll: true });
    }, options);
  }

  function symbol(value) {
    const node = element('span', 'scenario-symbol', value);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function textField(list, title, value) {
    const card = element('div', 'scenario-fact-card');
    card.append(element('dt', '', title), element('dd', '', value || 'Не указано в исходных материалах'));
    list.append(card);
  }

  function modelReferences(route, models, api) {
    const ids = route.referenceModelIds || [];
    if (!ids.length) return null;
    const nav = element('div', 'actions scenario-references');
    nav.append(element('strong', '', 'Справочные модели'));
    for (const id of ids) {
      const model = models.get(id);
      if (model) nav.append(button('reference-' + id, model.id + ' · ' + model.title, () => api.openModel(id)));
    }
    return nav;
  }

  function orderedSteps(route) {
    return new Map(route.steps.map((item, index) => [item.id, { item, number: index + 1 }]));
  }

  function isReturn(source, target, steps) {
    const pending = [target.id];
    const visited = new Set();
    for (const id of pending) {
      if (id === source.id) return true;
      if (visited.has(id)) continue;
      visited.add(id);
      for (const edge of steps.get(id)?.item.next || []) pending.push(edge.stepId);
    }
    return false;
  }

  function edgeList(item, stepIndex) {
    const outgoing = (item.next || []).filter(edge => stepIndex.has(edge.stepId));
    if (!outgoing.length) {
      return item.isFinal ? element('p', 'scenario-terminal', 'Конец ветви') : null;
    }
    const list = element('ul', 'scenario-edges');
    list.setAttribute('aria-label', 'Переходы из шага');
    for (const edge of outgoing) {
      const { item: target, number } = stepIndex.get(edge.stepId);
      const alternate = edge.type === 'alternative';
      const review = edge.type === 'review';
      const parallel = edge.type === 'parallel';
      const repeat = target.id === item.id;
      const returns = repeat || (number < stepIndex.get(item.id).number && isReturn(item, target, stepIndex));
      const edgeCard = element('li', returns ? 'scenario-edge is-return' : 'scenario-edge');
      const mark = element('span', 'scenario-edge-symbol', returns ? '↶' : '→');
      mark.setAttribute('aria-hidden', 'true');
      const label = element('span', 'scenario-edge-text');
      label.append(element('strong', '', (repeat ? 'Повтор шага ' : returns ? 'Возврат к шагу ' : 'Шаг ') + number));
      const detail = edge.label || (alternate ? 'Вариант продолжения' : review ? 'Продолжение просмотра' : parallel ? 'Независимое действие' : '');
      if (detail) label.append(element('span', '', detail));
      edgeCard.append(mark, label);
      list.append(edgeCard);
    }
    return list;
  }

  function stepList(route, state, api, isOverviewOnly, processes, models) {
    const nav = element('details', 'scenario-flow');
    const summary = element('summary', '', 'Все шаги сценария');
    summary.dataset.scenarioControl = 'show-steps';
    summary.append(element('span', 'scenario-count', String(route.steps.length)));
    nav.append(summary);
    if (route.context) nav.append(element('p', 'scenario-context', route.context));
    const list = element('ol', 'scenario-step-list');
    const visited = new Set(state.trail || []);
    const stepIndex = orderedSteps(route);
    for (const { item, number } of stepIndex.values()) {
      const current = item.id === state.stepId;
      const wasVisited = visited.has(item.id) && !current;
      const node = element('li', 'scenario-flow-node');
      node.classList.toggle('is-current', current);
      node.classList.toggle('is-visited', wasVisited);
      const title = isOverviewOnly
        ? element('div', 'scenario-flow-card')
        : stepButton('step-' + item.id, '', () => api.step(item.id));
      title.classList.add('scenario-flow-card');
      if (current) title.setAttribute('aria-current', 'step');
      const top = element('span', 'scenario-flow-card-top');
      const stateLabel = current ? 'Текущий' : wasVisited ? 'Просмотрен' : item.id === route.initialStepId ? 'Начало' : '';
      top.append(element('span', 'scenario-flow-number', 'Шаг ' + number));
      if (stateLabel) top.append(element('span', 'scenario-flow-state', stateLabel));
      title.append(top, element('strong', 'scenario-flow-title', item.title));
      const process = processes.get(item.processId);
      if (process) title.append(element('span', 'scenario-flow-process', process.title));
      node.append(title);
      const edges = edgeList(item, stepIndex);
      if (edges) node.append(edges);
      list.append(node);
    }
    nav.append(list);
    const references = modelReferences(route, models, api);
    if (references) nav.append(references);
    return nav;
  }

  function overview(route, begin, isOverviewOnly, api) {
    const content = element('div', 'scenario-overview');
    const intro = element('div', 'scenario-intro');
    intro.append(element('p', 'scenario-goal', route.goal));
    if (isOverviewOnly) {
      intro.append(element('p', 'status', 'Порядок шагов требует уточнения.'));
    } else {
      const start = stepButton('start', 'Пройти по шагам', () => api.step(begin.id), { primary: true });
      start.append(symbol('→'));
      intro.append(start);
    }
    const fields = element('dl', 'scenario-fields');
    textField(fields, 'С чего всё начинается', route.start);
    textField(fields, 'Возможный результат', route.outcome);
    content.append(intro, fields);
    return content;
  }

  const transitionNames = {
    alternative: 'Выберите продолжение',
    parallel: 'Независимые действия',
    review: 'Продолжение просмотра'
  };

  function transitionGroup(type, transitions, steps, step, api) {
    const group = element('div', 'scenario-branches');
    group.append(element('h3', '', transitionNames[type] || 'Следующие шаги'));
    if (type === 'parallel') {
      group.append(element('p', 'meta', 'Эти действия можно посмотреть в любом порядке.'));
    }
    for (const transition of transitions) {
      const target = steps.get(transition.stepId);
      const choice = stepButton('next-' + target.id, '', () => api.step(target.id));
      const text = element('span', 'scenario-choice');
      if (transition.label && type !== 'review') text.append(element('span', '', transition.label));
      text.append(element('strong', '', type === 'review' && transition.label ? transition.label : target.title));
      choice.append(text, symbol(target.id === step.id ? '↶' : '→'));
      group.append(choice);
    }
    return group;
  }

  function navigation(step, steps, state, api, initialStepId) {
    const wrapper = element('div', 'scenario-navigation');
    const transitions = (step.next || []).filter(edge => steps.has(edge.stepId));
    if (state.complete) {
      wrapper.append(element('h3', '', 'Просмотр завершён'),
        stepButton('restart', 'Пройти ещё раз', () => api.step(initialStepId), { primary: true }));
    } else if (step.isFinal) {
      wrapper.append(element('h3', '', 'Последний шаг этой ветви'),
        stepButton('finish', 'Завершить просмотр', api.finish, { primary: true }));
    } else if (transitions.length === 1 && (!transitions[0].type || transitions[0].type === 'sequence')) {
      const next = stepButton('next', 'Далее', () => api.step(transitions[0].stepId), { primary: true });
      next.append(symbol('→'));
      wrapper.append(element('h3', '', 'Следующий шаг'), element('p', '', steps.get(transitions[0].stepId).title), next);
    } else if (!transitions.length) {
      wrapper.append(element('p', 'status', 'Продолжение требует уточнения.'));
    } else {
      const byType = new Map();
      for (const transition of transitions) {
        const type = transition.type || 'sequence';
        if (!byType.has(type)) byType.set(type, []);
        byType.get(type).push(transition);
      }
      for (const [type, group] of byType) wrapper.append(transitionGroup(type, group, steps, step, api));
    }
    if (state.trail?.length > 1 || state.complete) {
      const previous = stepButton('previous', 'Назад', api.previous);
      previous.prepend(symbol('←'));
      wrapper.append(previous);
    }
    return wrapper;
  }

  function details(step, route, steps, processes, state, api) {
    const main = element('div', 'scenario-step');
    const stepNumber = route.steps.indexOf(step) + 1;
    const article = element('div', 'scenario-article');
    const title = element('h2', '', step.title);
    title.tabIndex = -1;
    title.dataset.scenarioControl = 'current-title';
    const process = processes.get(step.processId);
    const summary = element('div', 'scenario-current');
    const repeated = state.trail?.at(-2) === step.id;
    summary.append(element('span', 'scenario-number', 'Шаг ' + stepNumber + (repeated ? ' · Повтор' : '')));
    if (process) summary.append(element('span', '', process.title));
    article.append(summary, title);
    if (step.description) article.append(element('p', 'scenario-description', step.description));

    const fields = element('dl', 'scenario-fields');
    textField(fields, 'Условие перехода', step.condition);
    textField(fields, 'Результат', step.result);
    if (step.next?.length === 1 && step.next[0].type === 'sequence' && step.next[0].label) {
      textField(fields, 'Продолжение', step.next[0].label);
    }
    const actions = element('div', 'actions scenario-links');
    if (step.processId) actions.append(button('open-process', 'Открыть процесс', () => api.openProcess(step.processId)));
    if (step.modelId) actions.append(button('open-model', 'BPMN-модель ' + step.modelId, () => api.openModel(step.modelId)));
    actions.append(button('copy-step', 'Копировать ссылку на шаг', api.copyStep));
    const facts = element('details','scenario-facts');
    facts.append(element('summary','','Условие и результат'),fields);
    article.append(facts);
    main.append(article, navigation(step, steps, state, api, route.initialStepId), actions);
    return main;
  }

  function render(root, state, api) {
    const previousFocus = root.contains(document.activeElement)
      ? document.activeElement?.dataset.scenarioControl
      : null;
    const { routes, models, processes } = window.ATLAS_DATA;
    const route = routes.find(item => item.id === state.routeId);
    const wasOpen = root.dataset.route === route?.id && root.querySelector('.scenario-flow:not(.scenario-trail)')?.open;
    root.dataset.route = route?.id || '';
    root.replaceChildren();
    root.hidden = !route;
    if (!route) return;

    const modelsById = new Map(models.map(model => [model.id, model]));
    const processesById = new Map(processes.map(item => [item.id, item]));
    const steps = new Map(route.steps.map(step => [step.id, step]));
    const begin = steps.get(route.initialStepId);
    const overviewOnly = route.mode === 'overview' || route.mode === 'survey' || !begin;
    const current = !overviewOnly ? steps.get(state.stepId) : null;
    const header = element('div', 'scenario-header');
    const heading = element('div', 'scenario-heading');
    const kicker = element('label', 'scenario-kicker', route.scope === 'poly'
      ? 'Сквозной сценарий · Планируемая интеграция' : 'Сквозной сценарий');
    kicker.prepend(window.AtlasMap.icon('overview'));
    const choose = element('select');
    choose.setAttribute('aria-label','Перейти к другому сценарию');
    for (const other of routes) choose.append(new Option(other.title,other.id));
    choose.value = route.id;
    choose.addEventListener('change',()=>api.startScenario(choose.value));
    kicker.append(choose);
    const h = element('h1', '', route.title);
    h.dataset.scenarioControl = 'route-title';
    h.tabIndex = -1;
    heading.append(kicker, h);
    const close = button('close-scenario', '', api.closeScenario);
    close.setAttribute('aria-label', 'Закрыть сценарий');
    close.title = 'Закрыть сценарий';
    close.append(element('span', '', 'Закрыть сценарий'), symbol('×'));
    header.append(heading, close);
    root.append(header);

    const body = element('div','scenario-body');
    const sheet = element('div', 'scenario-sheet');
    sheet.tabIndex = -1;
    if (state.pickSection) {
      const pick = element('div','scenario-branches scenario-pick');
      const title = element('h2','','Выберите шаг в разделе');
      title.tabIndex = -1;
      pick.append(title);
      for (const step of api.stepsInSection(state.pickSection)) {
        const choice = stepButton('pick-' + step.id,step.title,()=>api.step(step.id));
        choice.append(symbol('→'));
        pick.append(choice);
      }
      pick.append(stepButton('cancel-pick','Отмена',api.dismissPick));
      sheet.append(pick);
    } else {
      sheet.append(current
        ? details(current, route, steps, processesById, state, api)
        : overview(route, begin, overviewOnly, api));
    }
    if (state.trail?.length > 1) {
      const history = element('details','scenario-flow scenario-trail');
      const summary = element('summary','','Мой путь');
      summary.append(element('span','scenario-count',String(state.trail.length)));
      history.append(summary);
      const visits = element('ol','scenario-visits');
      state.trail.forEach((id, at) => {
        const visit = element('li');
        const link = stepButton('visit-' + at,steps.get(id).title,()=>api.rewind(at));
        if (at === state.trail.length - 1) link.setAttribute('aria-current','step');
        visit.append(link);
        visits.append(visit);
      });
      history.append(visits);
      sheet.append(history);
    }
    if (route.steps.length) {
      const flow = stepList(route, state, api, overviewOnly, processesById, modelsById);
      flow.open = wasOpen || overviewOnly;
      sheet.append(flow);
    }
    body.append(sheet);
    root.append(body);

    if (!overviewOnly) {
      const controls = element('div', 'actions scenario-controls');
      const followLabel = element('label', 'follow-control');
      const follow = element('input');
      follow.type = 'checkbox';
      follow.checked = Boolean(state.follow);
      follow.dataset.scenarioControl = 'follow';
      follow.addEventListener('change', () => api.follow(follow.checked));
      followLabel.append(follow, document.createTextNode('Следовать за шагом на карте'));
      controls.append(followLabel);
      if (current?.processId) controls.append(button('focus-step', 'Показать шаг на карте', api.focusStep));
      const sectionId = processesById.get(current?.processId)?.sectionId || modelsById.get(current?.modelId)?.sectionId;
      if (api.section()) controls.append(button('overview','К общей карте',api.overview));
      else if (sectionId) controls.append(button('open-section','Открыть раздел',()=>api.openSection(sectionId)));
      body.append(controls);
    }

    if (previousFocus) {
      const controls = [...root.querySelectorAll('[data-scenario-control]')];
      const same = controls.find(node => node.dataset.scenarioControl === previousFocus && !node.disabled);
      const fallback = root.querySelector('[data-scenario-control="current-title"]') || h;
      (same || fallback).focus({ preventScroll: true });
    }
  }

  window.AtlasScenario = { render };
})();
