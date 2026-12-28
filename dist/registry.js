'use strict';

(function buildAtlas() {
  const catalog = window.PROCESS_CATALOG;
  const local = typeof module!=='undefined' && module.exports;
  if (local) require('./lifecycle.js');
  const assign = local ? require('./responsibilities.js') : window.AtlasResponsibilities;
  const originals = new Map(catalog.models.map(model => [model.id, model]));
  const source = id => originals.get(id).source;
  const unique = values => [...new Set(values.filter(Boolean))];
  const meaningful = node => ['action', 'call', 'decision', 'state'].includes(node[1]);
  const sectionSummaries = {
    overview: 'От входных данных до результатов системы',
    collection: 'Парсер, ферма и турнирные данные',
    analytics: 'Рейтинг, вероятности и котировки',
    exchange: 'Заявки, расчёты и ручное ведение',
    simulation: 'Приоритетное слежение и тестирование',
    poly: 'Обмен, торги и расчёты с Poly'
  };
  const requiresClarification = model => model.documentationStatus === 'needs-clarification';

  // Numbered modules from the source become processes where they share one purpose.
  // The local exchange is split by domain; overview and state diagrams are shared.
  const inventory = [
    ['data-collection', 'Сбор данных', 'Получить сведения о турнирах и игроках и сохранить их в базе парсера.', ['03.0']],
    ['desktop', 'Управление настольным приложением', 'Запуск и остановка сценариев, открытие локальных сервисов.', ['01.1', '01.2']],
    ['farm', 'Запуск и управление фермой', 'Подготовка клиентов, контроль состояния и распределение назначений.', ['02.1', '02.2', '02.3']],
    ['tracking', 'Наблюдение за игроками и турнирами', 'Поиск турниров, чтение состояния и сохранение результатов.', ['03.1', '03.2', '03.3', '03.4'], ['00.2']],
    ['telegram', 'Управление и мониторинг через Telegram', 'Обработка команд, отчёты и оповещения о состоянии фермы.', ['04.1', '04.2']],
    ['lite', 'Облегчённый сбор и выгрузка данных', 'Сбор в режиме lite и подготовка ежедневной копии для рейтинга.', ['05'], ['00.1']],
    ['pokercraft', 'Импорт страниц PokerCraft', 'Перенос сохранённых страниц турниров в базу PokerCraft.', ['06']],
    ['legacy', 'Сбор стеков устаревшим сборщиком', 'Получение и выгрузка данных стеков при ручном запуске сборщика.', ['07']],
    ['parser-tools', 'Служебное обслуживание парсера', 'Запуск диагностики и операций с настройками, отчётами и базой.', ['08']],
    ['rating', 'Расчёт и просмотр рейтинга', 'Пересчёт рейтинга и предоставление результатов через локальный сайт.', ['09.1', '09.2'], ['00.1']],
    ['market-server', 'Эксплуатация сервера маркетов', 'Запуск сервера и предоставление защищённого административного доступа.', ['10.1', '10.2']],
    ['live-markets', 'Подготовка и синхронизация живых рынков', 'Открытие рынков живых турниров и обновление состояния по снимкам.', ['11.1', '11.2'], ['00.1', '00.2', '00.3']],
    ['probability', 'Расчёт вероятностей исходов', 'Расчёт модельных вероятностей и оценок надёжности для маркет-мейкера.', ['12.1'], ['00.2']],
    ['quoting', 'Котирование и контроль риска', 'Обновление котировок, проверка цен и управление режимом мейкера.', ['13.1', '13.2'], ['00.2', '00.3']],
    ['market-management', 'Управление жизненным циклом рынка', 'Создание, открытие, приостановка и отмена рынка локальной биржи.', ['14.1', '14.3'], ['14.S1']],
    ['orders', 'Обработка заявок участников', 'Постановка, исполнение и отмена заявок с учётом резервов.', ['14.2'], ['14.3', '14.S2']],
    ['settlement', 'Расчёт рынка и выплаты', 'Подготовка расчёта, возврат или выплата, обработка окна спора и отката.', ['14.4', '14.5'], ['00.2', '00.3', '14.S1']],
    ['accounts', 'Управление счетами участников', 'Пополнение, блокировка и разблокировка счетов.', ['14.6']],
    ['manual-tournament', 'Ручное ведение турнира', 'Ввод, обновление и подтверждение данных, возврат к снимкам парсера.', ['15.1', '15.2', '15.3'], ['00.3']],
    ['demo', 'Запуск и откат демо-турнира', 'Выполнение демонстрационных шагов и восстановление выбранного снимка.', ['16.1', '16.2']],
    ['participant-api', 'Доступ к операциям через API', 'Предоставление участнику данных и операций по выданному ключу.', ['17.1']],
    ['priority-tracking', 'Приоритетное слежение за рынками', 'Обновление списка приоритетного наблюдения по состоянию рынков.', ['18.1']],
    ['simulation', 'Симуляция и подбор параметров мейкера', 'Проверка поведения мейкера в симуляторе и подбор коэффициентов.', ['19.1', '19.2']],
    ['stress', 'Стресс-тестирование платформы', 'Запуск нагрузочных прогонов и выпуск отчёта.', ['20.1']],
    ['poly-dispatch', 'Передача турнирных данных между ПК', 'Передача данных парсера на основной ПК и распределение работы при сбое.', ['21.1']],
    ['poly-opening', 'Получение и открытие рынка Poly', 'Передача рынка на ПК 8 и открытие торгов при выполнении условий.', ['21.2']],
    ['poly-trading', 'Обмен данными, ценами и сделками с Poly', 'Передача сводок и котировок на Poly и приём фактов сделок на ПК 8.', ['21.3']],
    ['poly-fallback', 'Аварийная пауза и переход на резерв', 'Остановка торгов на Poly и переход на ручной ввод при сбое.', ['21.4']],
    ['poly-evidence', 'Передача результатов и подтверждений Poly', 'Сохранение и передача результата рынка и скриншотов вылета.', ['21.5']],
    ['poly-settlement', 'Расчёт и оспаривание на Poly', 'Ведение окна оспаривания, зачисление выплат или возврат ставок.', ['21.6']]
  ];

  function endingActions(model) {
    const nodes = new Map(model.nodes.map(node => [node[0], node]));
    const incoming = id => model.edges.filter(edge => edge[1] === id).map(edge => edge[0]);
    const visited = new Set();
    const nearest = id => {
      if (visited.has(id)) return [];
      visited.add(id);
      const node = nodes.get(id);
      return meaningful(node) && node[1] !== 'decision' ? [node[2]] : incoming(id).flatMap(nearest);
    };
    return model.nodes.filter(node => node[1] === 'end').flatMap(node => nearest(node[0]));
  }

  function processFrom([id, title, goal, primaryModelIds, shared = []]) {
    const main = originals.get(primaryModelIds[0]);
    const evidence = primaryModelIds.map(modelId => originals.get(modelId));
    const nodes = evidence.flatMap(model => model.nodes.filter(meaningful));
    const scope = main.sectionId === 'poly' ? 'poly' : 'current';
    return {
      id, title, goal, sectionId: main.sectionId, scope,
      source: main.source,
      primaryModelIds, modelIds: unique([...primaryModelIds, ...shared]),
      trigger: main.trigger, inputs: main.inputs, outputs: main.outputs,
      participants: unique(nodes.map(node => node[3]).filter(role => role !== 'Управление потоком')),
      actions: unique(evidence[0].nodes.filter(meaningful).map(node => node[2])),
      outcomes: unique(evidence.flatMap(endingActions)),
      ...(evidence.some(requiresClarification) ? {documentationStatus: 'needs-clarification'} : {})
    };
  }

  const processes = inventory.map(processFrom);
  const sections = catalog.sections.map(section => ({
    ...section,
    summary: sectionSummaries[section.id],
    processIds: processes.filter(process => process.sectionId === section.id).map(process => process.id)
  }));
  const models = catalog.models.map(model => ({
    ...model,
    ...window.AtlasLifecycle[model.id],
    notation: 'BPMN',
    diagram: 'bpmn/' + model.id + '.svg',
    bpmn: 'bpmn/' + model.id + '.bpmn',
    flowDiagram: 'diagrams/flow/' + model.id + '.svg',
    sourceDiagram: model.reviewedDiagram || (model.kind === 'activity' && model.diagram === 'diagrams/' + model.id + '.svg' ?
      'diagrams/swimlanes-2.5/' + model.id + '.svg' : model.diagram),
    scope: model.sectionId === 'poly' ? 'poly' : 'current',
    source: model.source,
    ...(requiresClarification(model) ? {documentationStatus: 'needs-clarification'} : {}),
    coverage: model.sectionId === 'overview' ? 'overview' : model.kind === 'state' ? 'shared' : 'process',
    processIds: processes.filter(process => process.modelIds.includes(model.id)).map(process => process.id)
  }));

  for (const model of models) model.roles = assign(model);

  // The model in the last column explicitly describes this call, transfer or dependency.
  const relationships = [
    ['desktop', 'farm', 'call', 'Запустить ферму из настольного приложения', '01.1'],
    ['desktop', 'tracking', 'call', 'Запустить сценарий слежения', '01.1'],
    ['desktop', 'rating', 'call', 'Открыть локальный сайт рейтинга', '01.2'],
    ['desktop', 'market-server', 'call', 'Открыть сайт маркетов', '01.2'],
    ['farm', 'tracking', 'data', 'Передать рабочим назначенные ники', '02.1'],
    ['tracking', 'farm', 'data', 'Передать отчёт рабочего ферме', '03.1'],
    ['farm', 'telegram', 'call', 'Запустить бота с настройками фермы', '02.1'],
    ['telegram', 'farm', 'call', 'Выполнить команду управления клиентами', '04.1'],
    ['lite', 'farm', 'call', 'Запустить службу фермы с рабочими процессами', '05'],
    ['lite', 'parser-tools', 'call', 'Создать сжатую копию базы', '05'],
    ['lite', 'rating', 'data', 'Подготовить ежедневный архив для рейтинга', '05'],
    ['data-collection', 'farm', 'call', 'При запуске фермы распределить задания между рабочими', '03.0'],
    ['data-collection', 'tracking', 'call', 'Выполнить наблюдение за турнирами и игроками', '03.0'],
    ['data-collection', 'rating', 'data', 'Предоставить итоги турниров для пересчёта рейтинга', '00.1'],
    ['data-collection', 'live-markets', 'data', 'Предоставить снимки и состояние игроков', '11.2'],
    ['data-collection', 'lite', 'data', 'Предоставить сохранённые данные для выгрузки', '05'],
    ['rating', 'live-markets', 'data', 'Использовать рейтинг игроков для расчёта модели рынков', '00.1'],
    ['live-markets', 'market-management', 'call', 'Создать рынок по правилам биржи', '11.1'],
    ['live-markets', 'probability', 'call', 'Обновить модель при синхронизации', '11.2'],
    ['live-markets', 'quoting', 'call', 'Обновить котировки при синхронизации', '11.2'],
    ['live-markets', 'settlement', 'call', 'Закрыть торги и подготовить расчёт', '11.2'],
    ['probability', 'quoting', 'data', 'Передать вероятности маркет-мейкеру', '12.1'],
    ['quoting', 'settlement', 'call', 'Предложить расчёт для определившегося исхода', '13.1'],
    ['quoting', 'orders', 'call', 'Проверить и обработать заявку по актуальной книге', '13.2'],
    ['market-management', 'probability', 'call', 'Пересчитать модель после открытия рынка', '14.1'],
    ['market-management', 'quoting', 'call', 'Обновить котировки рынка', '14.1'],
    ['orders', 'quoting', 'call', 'При необходимости обновить книгу с задержкой', '14.2'],
    ['accounts', 'orders', 'sequence', 'При блокировке снять открытые заявки и вернуть резервы', '14.6'],
    ['manual-tournament', 'probability', 'call', 'Пересчитать модель после ручного ввода', '15.1'],
    ['manual-tournament', 'quoting', 'call', 'Пересчитать котировки по ручному снимку', '15.1'],
    ['manual-tournament', 'settlement', 'call', 'Подготовить расчёт завершённого турнира', '15.1'],
    ['manual-tournament', 'live-markets', 'data', 'После переключения применить снимок парсера', '15.2'],
    ['manual-tournament', 'market-management', 'call', 'Создать и открыть стандартные рынки', '15.3'],
    ['demo', 'probability', 'call', 'Рассчитать модель на шаге демо-турнира', '16.1'],
    ['demo', 'quoting', 'call', 'Обновить котировки после расчёта модели', '16.1'],
    ['demo', 'settlement', 'call', 'Передать рынки на расчёт при окончании', '16.1'],
    ['participant-api', 'orders', 'call', 'Поставить либо отменить заявку участника', '17.1'],
    ['priority-tracking', 'tracking', 'data', 'Передать приоритетные назначения совместимым рабочим', '18.1'],
    ['poly-dispatch', 'poly-trading', 'call', 'Передать сводку при наличии связанного рынка Poly', '21.1'],
    ['poly-dispatch', 'poly-fallback', 'call', 'Приостановить торги при сбое парсера или ПК 8', '21.1'],
    ['poly-opening', 'poly-trading', 'dependency', 'Открытый рынок разрешает отправку соответствующих котировок', '21.3'],
    ['poly-evidence', 'poly-settlement', 'data', 'Передать результат рынка и скриншоты на Poly', '21.5']
  ];
  const relations = relationships.map(([from, to, type, label, modelId]) => ({
    id: from + '/' + to + '/' + modelId, from, to, type, label, modelId, source: source(modelId)
  }));
  const sectionRelations = [
    ['collection', 'Выгрузка готовых данных в режиме lite', '00.1'],
    ['analytics', 'Использование готовых данных в рейтинге и рынках', '00.1'],
    ['exchange', 'Вылет, расчёт и восстановление работы', '00.2']
  ].map(([to, label, modelId]) => ({
    id: 'overview/' + to, from: 'overview', to, type: 'dependency', label, modelId, source: source(modelId)
  }));

  const options = (stepId, label = '', type = 'sequence') => ({stepId, label, type});
  const referenceStep = (id, title, processId, modelId, description, condition, result, next) => ({
    id, title, processId, modelId, description, condition, result,
    next, isFinal: next.length === 0, source: source(modelId)
  });
  const step = (id, title, processId, modelId, next = [], facts = {}) => {
    const model = originals.get(modelId);
    return referenceStep(id, title, processId, modelId, facts.description || model.title,
      facts.condition || model.trigger, facts.result || model.outputs, next);
  };
  function route(id, goal, start, outcome, steps, referenceModelIds, context = '') {
    const original = catalog.routes.find(item => item.id === id);
    return {
      id, title: original.title, scope: original.scope, goal, start, outcome,
      initialStepId: steps[0].id, steps, referenceModelIds, mode: 'guided', context
    };
  }

  const routes = [
    route('data',
      'Что происходит с данными турнира после сохранения и как их используют для рейтинга, рынков и выгрузки lite?',
      'Данные турнира уже сохранены в базе парсера и поступил запрос на их использование.',
      'По своему триггеру обновился рейтинг, обновилось состояние рынков или подготовлена выгрузка.',
      [
        step('data-use', 'Определить способ использования готовых данных', null, '00.1', [
          options('data-rating', 'Запрошен пересчёт рейтинга', 'alternative'),
          options('data-markets', 'Цикл синхронизации рынков', 'alternative'),
          options('data-lite', 'Сработал таймер выгрузки lite', 'alternative')
        ], {description: 'Каждый потребитель читает сохранённые данные по собственному триггеру.'}),
        step('data-rating', 'Пересчитать рейтинг', 'rating', '09.1'),
        step('data-markets', 'Синхронизировать рынки', 'live-markets', '11.2'),
        step('data-lite', 'Подготовить ежедневную выгрузку', 'lite', '05')
      ], ['00.1'], 'Рейтинг, рынки и выгрузка работают по независимым триггерам. Ветви показывают разные способы использования сохранённых данных.'),
    route('payout',
      'Игрок исчез из списка участников. Как система проверяет вылет и когда биржа выплачивает выигрыш или возвращает ставки?',
      'Парсер подтверждает пропажу игрока при чтении турнира.',
      'Выплата становится доступна или рынок отменяется с возвратом ставок. Откат возвращает расчёт на подтверждение.',
      [
        step('payout-bust', 'Проверить пропажу игрока', 'tracking', '00.2', [options('payout-market')], {
          description: 'Рабочий парсера проверяет пропажу. Модуль хранения закрывает вход или записывает отметку о позднем вылете. Скриншот сохраняется при наличии кадра и включённой записи.',
          result: 'Сервер маркетов читает состояние первого входа из базы парсера.'
        }),
        step('payout-market', 'Обновить данные рынка', 'live-markets', '11.2', [
          options('payout-market', 'Турнир продолжается, исходы рынка ещё определяются', 'alternative'),
          options('payout-confirm', 'Исходы рынка определены или турнир завершился', 'alternative')
        ], {description: 'По новому снимку модель и мейкер обновляют вероятности и котировки. При завершении турнира с выбывшими без места прогон модели пропускается, расчёт готовится по правилам рынка.'}),
        step('payout-confirm', 'Подготовить и подтвердить расчёт', 'settlement', '14.4', [
          options('payout-dispute', 'Выплаты подтверждены, действует окно спора', 'alternative'),
          options('payout-final', 'Выплаты подтверждены, окно спора нулевое', 'alternative'),
          options('payout-return', 'Подтверждён возврат ставок', 'alternative')
        ], {description: 'Сервер готовит предложение. При включённом авторасчёте оно применяется сразу. В ручном режиме администратор подтверждает предложение или задаёт собственное решение, которое проверяет сервер.'}),
        step('payout-dispute', 'Провести окно спора', 'settlement', '14.5', [
          options('payout-dispute', 'Продлить окно с указанной причиной', 'alternative'),
          options('payout-final', 'Срок истёк либо окно завершено досрочно', 'alternative'),
          options('payout-confirm', 'Выполнен откат с указанной причиной', 'alternative')
        ], {result: 'Ожидающие выплаты зачисляются после закрытия окна. При откате позиции восстанавливаются.'}),
        step('payout-final', 'Сделать выплаты доступными', 'settlement', '14.5', [], {
          condition: 'Срок окна спора истёк, окно нулевое или завершено досрочно.',
          result: 'Биржа переводит выплаты в доступный баланс и присваивает рынку статус final. В фоновом цикле сервер поручает мейкеру вернуть доступный остаток бюджета в казначейство.'
        }),
        step('payout-return', 'Вернуть ставки', 'settlement', '14.4', [], {
          condition: 'Подтверждён возврат либо авторасчёт применил предложение возврата.',
          result: 'Биржа отменяет сделки, возвращает ставки и комиссию тейкеру. Для рынка void действует та же фоновая проверка остатка бюджета мейкера, что и для final.'
        })
      ], ['00.2', '14.S1']),
    route('parser-outage',
      'Что происходит с котировками, когда данные перестают обновляться, и как восстановить работу рынка?',
      'Сервер маркетов перестаёт получать свежие данные о живом турнире.',
      'Свежий снимок или ручные данные возвращают котирование либо позволяют рассчитать завершённый турнир.',
      [
        step('outage-check', 'Проверить свежесть снимка', 'live-markets', '00.3', [
          options('outage-resume', 'Свежий снимок поступил', 'alternative'),
          options('outage-pause', 'Истёк порог свежести', 'alternative')
        ], {description: 'Сервер сопоставляет время последнего снимка с порогом свежести. До истечения порога опрос продолжается.'}),
        step('outage-pause', 'Приостановить котирование', 'quoting', '00.3', [
          options('outage-resume', 'Парсер восстановился', 'alternative'),
          options('outage-manual', 'Администратор вводит данные', 'alternative'),
          options('outage-pause', 'Ожидание свежих данных', 'alternative')
        ], {condition: 'Истёк порог свежести mm_stale_s, по умолчанию 900 секунд.',
          result: 'Мейкер переходит в HALTED. В LIVE биржа выполняет запрошенные отмены заявок мейкера, в PAPER мейкер только записывает план. Торги участников локальной биржи остаются доступными.'}),
        step('outage-manual', 'Ввести состояние турнира вручную', 'manual-tournament', '15.1', [
          options('outage-settlement', 'Турнир окончен по ручным данным', 'alternative'),
          options('outage-return', 'Парсер восстановлен и выбран возврат', 'alternative'),
          options('outage-manual', 'Продолжается ручной ввод', 'alternative')
        ]),
        step('outage-return', 'Вернуть турнир под управление парсера', 'manual-tournament', '15.2', [options('outage-resume')]),
        step('outage-resume', 'Применить свежий снимок', 'live-markets', '11.2'),
        step('outage-settlement', 'Подготовить расчёт рынка', 'settlement', '14.4')
      ], ['00.3']),
    route('poly',
      'Как планируется открывать рынки, передавать результаты и проводить расчёты на Poly?',
      'ПК 7 передаёт данные турнира на ПК 8. Рынок создаёт администратор Poly.',
      'Poly зачисляет выплаты, обрабатывает отмену или приостанавливает торги при сбое.',
      [
        step('poly-roles', 'Распределить работу между ПК', 'poly-dispatch', '21.1', [
          options('poly-open', 'Перейти к открытию рынка', 'review'),
          options('poly-emergency', 'Сбой парсера или ПК 8', 'alternative')
        ]),
        step('poly-open', 'Получить и открыть рынок', 'poly-opening', '21.2', [
          options('poly-exchange', 'Открыты торги', 'sequence')
        ]),
        step('poly-exchange', 'Обменяться котировками и сделками', 'poly-trading', '21.3', [
          options('poly-result', 'Перейти к передаче результата', 'review'),
          options('poly-emergency', 'Сбой или аварийная команда', 'alternative')
        ]),
        step('poly-result', 'Передать результат и скриншоты', 'poly-evidence', '21.5', [
          options('poly-close', 'Poly получил результат рынка', 'sequence')
        ]),
        step('poly-close', 'Рассчитать рынок на Poly', 'poly-settlement', '21.6'),
        step('poly-emergency', 'Приостановить торги и перейти на резерв', 'poly-fallback', '21.4')
      ], [], 'Целевой сценарий из ТЗ. Предоставленный код подтверждает работу локальной биржи. Взаимодействие с Poly описано как целевой процесс.')
  ];

  const processSection = new Map(processes.map(({id, sectionId}) => [id, sectionId]));
  const routeTransitions = routes.flatMap(route => {
    const steps = new Map(route.steps.map(step => [step.id, step]));
    return route.steps.flatMap(step => step.next.flatMap(edge => {
      const target = steps.get(edge.stepId);
      if (edge.type === 'review' || !step.processId || !target?.processId || target.processId === step.processId) return [];
      return [{
        id: route.id + '/' + step.id + '/' + target.id,
        routeId: route.id, from: step.processId, to: target.processId,
        fromSection: processSection.get(step.processId), toSection: processSection.get(target.processId),
        fromStep: step.id, toStep: target.id, transition: edge.type, type: 'scenario',
        label: edge.label || 'Переход к шагу «' + target.title + '»',
        modelId: step.modelId, source: step.source
      }];
    }));
  });

  // Entry points in the overview and in the detailed BPMN use the same IDs as the SVG.
  const diagramNodes = {
    'payout-bust': {'00.2':'a'},
    'payout-market': {'00.2':'c', '11.2':'read'},
    'payout-confirm': {'00.2':'d3', '14.4':'auto'},
    'payout-dispute': {'00.2':'k', '14.5':'what'},
    'payout-final': {'00.2':'l', '14.5':'pay'},
    'payout-return': {'00.2':'j', '14.4':'void'},
    'data-use': {'00.1':'use'},
    'data-rating': {'00.1':'rate', '09.1':'validate'},
    'data-markets': {'00.1':'markets', '11.2':'origin'},
    'data-lite': {'00.1':'timer', '05':'export'},
    'outage-check': {'00.3':'a'},
    'outage-pause': {'00.3':'c'},
    'outage-manual': {'00.3':'e', '15.1':'enter'},
    'outage-return': {'00.3':'h', '15.2':'off'},
    'outage-resume': {'00.3':'i', '11.2':'read'},
    'outage-settlement': {'00.3':'f', '14.4':'proposal'},
    'poly-roles': {'21.1':'event'},
    'poly-open': {'21.2':'receive'},
    'poly-exchange': {'21.3':'event'},
    'poly-result': {'21.5':'publish'},
    'poly-close': {'21.6':'request'},
    'poly-emergency': {'21.4':'pause'}
  };
  for (const route of routes) {
    for (const step of route.steps) step.diagramNodes = diagramNodes[step.id];
  }

  const sectionRoutes = Object.fromEntries(sections.map(section => {
    const localRoutes = routes.flatMap(route => {
      const steps = route.steps.filter(step => processSection.get(step.processId) === section.id);
      if (!steps.length) return [];
      const related = [...new Set(steps.map(step => step.processId))].map(processId => {
        const members = steps.filter(step => step.processId === processId);
        return {
          id: route.id + '/' + processId, from: route.id, to: processId, type: 'membership',
          label: 'Участие в сценарии', modelId: members[0].modelId, source: members[0].source,
          routeId: route.id, stepIds: members.map(step => step.id)
        };
      });
      return [{ id: route.id, title: route.title, summary: route.goal, scope: route.scope, steps, related }];
    });
    return [section.id, localRoutes];
  }));

  window.ATLAS_DATA = {
    sections, processes, models, routes, relations, sectionRelations, routeTransitions, sectionRoutes,
    version: {id: '4.1', date: '2026-12-28', description: 'Жизненный цикл рынка 14.S1 с обзором статусов и пятью подпроцессами'}
  };
}());
