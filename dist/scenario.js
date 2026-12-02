(() => {
  'use strict';

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value) node.textContent = value;
    return node;
  }

  function button(key, label, action, { primary = false, disabled = false } = {}) {
    const node = element('button', primary ? 'primary' : 'secondary', label);
    node.type = 'button';
    node.dataset.scenarioControl = key;
    node.disabled = disabled;
    node.addEventListener('click', action);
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

  function stepList(route, state, api, isOverviewOnly, processes) {
    const nav = element('nav', 'scenario-flow');
    nav.setAttribute('aria-label', 'Схема сценария');
    nav.append(element('h3', '', 'Схема сценария'));
    const list = element('ol', 'scenario-step-list scenario-flow-grid');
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
        : button('step-' + item.id, '', () => api.step(item.id));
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
    return nav;
  }

  function overview(route, begin, isOverviewOnly, api) {
    const content = element('div', 'scenario-overview');
    const details = element('dl', 'facts scenario-fields');
    textField(details, 'Цель', route.goal);
    textField(details, 'Начало', route.start);
    textField(details, 'Ожидаемый результат', route.outcome);
    content.append(details);
    const actions = element('div', 'actions');
    if (isOverviewOnly) {
      actions.append(element('p', 'status', 'Требует уточнения порядок прохождения шагов.'));
    } else {
      actions.append(button('start', 'Пройти по шагам', () => api.step(begin.id), { primary: true }));
    }
    content.append(actions);
    return content;
  }

  const transitionNames = {
    alternative: 'Выберите продолжение',
    parallel: 'Независимые действия',
    review: 'Продолжение просмотра'
  };

  function transitionGroup(type, transitions, steps, api) {
    const group = element('div', 'branch-options');
    group.append(element('strong', '', transitionNames[type] || 'Следующие шаги'));
    if (type === 'parallel') {
      group.append(element('p', 'meta', 'Эти действия можно посмотреть в любом порядке.'));
    }
    const actions = element('div', 'actions');
    for (const transition of transitions) {
      const target = steps.get(transition.stepId);
      const label = transition.label && type !== 'review'
        ? transition.label + ' · ' + target.title
        : transition.label || target.title;
      actions.append(button('next-' + target.id, label, () => api.step(target.id)));
    }
    group.append(actions);
    return group;
  }

  function navigation(step, steps, state, api) {
    const wrapper = element('div', 'scenario-navigation');
    const actions = element('div', 'actions');
    actions.append(button('previous', 'Назад', api.previous, { disabled: !(state.trail?.length > 1) }));
    const transitions = (step.next || []).filter(edge => steps.has(edge.stepId));
    if (step.isFinal || state.complete) {
      if (!state.complete) {
        actions.append(button('finish', 'Завершить просмотр', api.finish, { primary: true }));
      }
    } else if (transitions.length === 1 && (!transitions[0].type || transitions[0].type === 'sequence')) {
      actions.append(button('next', 'Далее', () => api.step(transitions[0].stepId), { primary: true }));
    }
    if (step.processId) actions.append(button('open-process', 'Открыть процесс', () => api.openProcess(step.processId)));
    if (step.modelId) actions.append(button('open-model', 'Открыть UML-модель', () => api.openModel(step.modelId)));
    actions.append(button('copy-step', 'Копировать ссылку на шаг', api.copyStep));
    wrapper.append(actions);
    if (state.complete) return wrapper;
    if (!step.isFinal && !transitions.length) {
      wrapper.append(element('p', 'status', 'Продолжение требует уточнения.'));
    } else if (transitions.length && (transitions.length > 1 || !actions.querySelector('[data-scenario-control="next"]'))) {
      const byType = new Map();
      for (const transition of transitions) {
        const type = transition.type || 'sequence';
        if (!byType.has(type)) byType.set(type, []);
        byType.get(type).push(transition);
      }
      for (const [type, group] of byType) wrapper.append(transitionGroup(type, group, steps, api));
    }
    return wrapper;
  }

  function details(step, route, steps, processes, state, api) {
    const main = element('div', 'scenario-step');
    const stepNumber = route.steps.indexOf(step) + 1;
    const title = element('h3', '', 'Шаг ' + stepNumber + ' · ' + step.title);
    title.tabIndex = -1;
    title.dataset.scenarioControl = 'current-title';
    const process = processes.get(step.processId);
    const current = process ? element('p', 'meta', process.title) : null;
    const summary = element('p', 'status');
    summary.setAttribute('role', 'status');
    summary.textContent = state.complete ? 'Просмотр завершён' : 'Шаг ' + stepNumber + ' из ' + route.steps.length;
    main.append(summary, title);
    if (current) main.append(current);
    if (step.description) main.append(element('p', 'scenario-description', step.description));

    const fields = element('dl', 'facts scenario-fields');
    textField(fields, 'Условие перехода', step.condition);
    textField(fields, 'Результат', step.result);
    if (step.next?.length === 1 && step.next[0].type === 'sequence' && step.next[0].label) {
      textField(fields, 'Продолжение', step.next[0].label);
    }
    main.append(fields, navigation(step, steps, state, api));
    return main;
  }

  function render(root, state, api) {
    const previousFocus = root.contains(document.activeElement)
      ? document.activeElement?.dataset.scenarioControl
      : null;
    const { routes, models, processes } = window.ATLAS_DATA;
    const route = routes.find(item => item.id === state.routeId);
    root.replaceChildren();
    root.hidden = !route;
    if (!route) return;

    const modelsById = new Map(models.map(model => [model.id, model]));
    const processesById = new Map(processes.map(item => [item.id, item]));
    const steps = new Map(route.steps.map(step => [step.id, step]));
    const begin = steps.get(route.initialStepId);
    const overviewOnly = route.mode === 'overview' || !begin;
    const current = !overviewOnly ? steps.get(state.stepId) : null;
    const header = element('div', 'scenario-header');
    const heading = element('div', 'scenario-heading');
    const h = element('h2', '', route.title);
    h.dataset.scenarioControl = 'route-title';
    h.tabIndex = -1;
    heading.append(h);
    if (route.context) heading.append(element('p', 'meta', route.context));
    const controls = element('div', 'actions scenario-controls');

    const followLabel = element('label', 'follow-control');
    const follow = element('input');
    follow.type = 'checkbox';
    follow.checked = Boolean(state.follow);
    follow.disabled = overviewOnly;
    follow.dataset.scenarioControl = 'follow';
    follow.addEventListener('change', () => api.follow(follow.checked));
    followLabel.append(follow, document.createTextNode(' Следовать за шагом'));
    controls.append(followLabel);
    if (current) controls.append(button('focus-step', 'Показать текущий шаг', api.focusStep));
    controls.append(button('close-scenario', 'Закрыть сценарий', api.closeScenario));
    header.append(heading, controls);
    root.append(header);

    root.append(current
      ? details(current, route, steps, processesById, state, api)
      : overview(route, begin, overviewOnly, api));
    if (route.steps.length) root.append(stepList(route, state, api, overviewOnly, processesById));
    const references = modelReferences(route, modelsById, api);
    if (references) root.append(references);

    if (previousFocus) {
      const controls = [...root.querySelectorAll('[data-scenario-control]')];
      const same = controls.find(node => node.dataset.scenarioControl === previousFocus && !node.disabled);
      const fallback = root.querySelector('[data-scenario-control="current-title"]') || h;
      (same || fallback).focus({ preventScroll: true });
    }
  }

  window.AtlasScenario = { render };
})();
