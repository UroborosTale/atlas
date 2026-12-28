// Reading groups for large processes. The model still owns every block,
// guard and transition. A group never implies that its siblings run in order.
window.AtlasParts = (() => {
  'use strict';
  function part(key, title, summary, entry, ids, hint, icon) {
    return {key, title, summary, entry, ids:ids.split(' '), hint, icon};
  }
  const byModel = {
    '00.2': {
      portals: {
        recalc:'Пересчитать вероятности', mc:'Принять новый снимок', m1:'Завершить турнир',
        close:'Закрыть торги', auto:'Проверить авторасчёт', m3:'Проверить остаток'
      },
      parts: [
        part('snapshot','Вылет и снимок','После подтверждения вылета система обновляет вход и проверяет, определены ли места выбывших игроков.',
          'a','s a b mc c d4 d1','Состояние входа и места игроков','people'),
        part('quotes','Обновление котировок','Система пересчитывает вероятности и котировки, затем проверяет, можно ли завершить торги.',
          'e','recalc e g d2 d5 d','Исходы или следующий снимок','pulse'),
        part('proposal','Подготовка расчёта','Система закрывает открытые торги и сохраняет предложение по расчёту рынка или возврату ставок.',
          'h','m1 h isOpen close closeMarket proposal f','Закрытие торгов и предложение','controls'),
        part('settlement','Выплата или возврат','После автоматического или ручного решения биржа возвращает ставки либо проводит выплаты с учётом окна спора.',
          'auto','auto approve verify m2 d3 j k l','Решение, спор и расчёт','wallet'),
        part('budget','Остаток бюджета','Для закрытых рынков система проверяет счёт мейкера и возвращает доступный остаток в казначейство.',
          'tick','m3 tick hasBudget left refund transfer settled z','Проверка счёта и возврат средств','send')
      ]
    },
    '00.3': {
      portals: {
        stale:'Остановить котирование', mb:'Принять снимок', manual:'Ввести данные вручную',
        f:'Завершить турнир', h:'Вернуться к парсеру'
      },
      parts: [
        part('freshness','Свежесть данных','Система проверяет возраст сохранённых данных и продолжает опрос, пока не поступит снимок или не истечёт срок ожидания.',
          'a','s ma a d1 b d0','Давность снимка и повторный опрос','clock'),
        part('halt','Остановка котирования','При устаревании данных мейкер переходит в HALTED и в режиме LIVE снимает свои заявки.',
          'stale','stale c mode paper cancel mc d2 ba','Отмена заявок и выбор источника','power'),
        part('manual','Ручное обновление','Оператор вводит данные или подтверждает их актуальность, после чего система проверяет возможность пересчёта.',
          'e','manual e store g d3 repair','Новые данные и пересчёт','controls'),
        part('resume','Итог восстановления','Система применяет снимок парсера либо завершает турнир по ручным данным и готовит расчёт рынков.',
          'd','h resume mb d i f m2 z','Снимок парсера или итог турнира','restart')
      ]
    },
    '01.1': {
      portals: {
        exists:'Проверить сценарий', wait:'Ждать события', stop:'Запросить остановку',
        'force-stop':'Остановить сразу', finish:'Записать код выхода'
      },
      parts: [
        part('select','Выбор сценария','Пользователь выбирает сценарий, а приложение проверяет обязательный ник и числовые параметры.',
          'open','s open select ui-nick sanitize focus end-focus','Ник и параметры запуска','window'),
        part('launch','Запуск процесса','Приложение находит сценарий, при необходимости просит остановить прежний процесс и запускает новый.',
          'exists','exists unknown previous nick message run end activity-final-end-1','Проверка команды и запуск','power'),
        part('events','События процесса','Приложение передаёт ответы пользователя, принимает запросы на остановку и фиксирует код выхода.',
          'event','wait event operator-input process-input finish log activity-final-end-2','Ответы, остановка и выход','chat'),
        part('stop','Остановка процесса','Оператор может завершить процесс сразу или запросить штатную остановку через сигнал или файл.',
          'stop','stop stop-kind soft signal done timeout force-stop hard','Сигнал, файл или немедленный стоп','clock')
      ]
    },
    '01.2': {
      portals: {
        launch:'Запустить сервис', m:'Вернуть адрес', reply:'Обработать ответ'
      },
      parts: [
        part('address','Запрос адреса','Приложение запрашивает адрес выбранного сайта и проверяет, отвечает ли порт.',
          'click','s click request port','Выбор сайта и проверка порта','window'),
        part('launch','Запуск сервиса','Приложение запускает сервис при необходимости и опрашивает порт до ответа, остановки процесса или исчерпания попыток.',
          'launch','launch poll check sleep fail','Опрос порта и лимит попыток','power'),
        part('reply','Ответ приложения','Приложение открывает сайт, сообщает об ошибке или пропускает ответ, если пользователь уже выбрал другой сайт.',
          'current','m url reply current display error skip e','Открытие сайта или ошибка','send')
      ]
    },
    '02.1': {
      portals: {
        read:'Запустить ферму', cycle:'Начать цикл', health:'Проверить клиентов',
        'merge-before-snapshot':'Опубликовать состояние'
      },
      parts: [
        part('command','Команда фермы','После загрузки настроек ферма подготавливает префиксы, показывает состояние, останавливает процессы или начинает запуск.',
          'load','s load cmd setup status down e activity-final-e-1 activity-final-e-2','Подготовка, статус, пуск и стоп','controls'),
        part('launch','Запуск клиентов','Оркестратор запускает хранитель сессий, экраны и клиентов, а также разрешённые интерфейсы управления.',
          'read','read clients web','Экраны, клиенты и интерфейсы','power'),
        part('cycle','Рабочий цикл','При каждом проходе ферма проверяет запросы, учитывает режим слежения и публикует текущее состояние.',
          'stop','cycle stop clean activity-final-e-3 request tracking merge-before-snapshot snapshot wait','Остановка или следующий проход','restart'),
        part('assign','Назначение ников','Оркестратор проверяет готовность рабочих, распределяет ники по нагрузке или очищает назначения.',
          'health','health plan ready report roles clear write-merge write','Роли, отчёты и нагрузка','people')
      ]
    },
    '02.2': {
      portals: {
        start:'Проверить готовность', pending:'Подождать до проверки', fail:'Обработать сбой'
      },
      parts: [
        part('state','Состояние клиента','Ферма проверяет состояние клиента и решает, нужно ли подождать, отключить его, перезапустить или провести диагностику.',
          'state','s state pending wait off recover diag e activity-final-e-1 activity-final-e-2 activity-final-e-3','Ожидание, запуск и диагностика','pulse'),
        part('startup','Проверка запуска','Ферма ждёт готовности экрана, клиента и лобби, затем проверяет свежесть отчёта рабочего процесса.',
          'start','start worker read-report fresh-report ok activity-final-e-5','Готовность лобби и возраст отчёта','clock'),
        part('failure','Реакция на сбой','Причина сбоя, настройки перезапуска и число аварий за час определяют, отключить клиента или назначить паузу.',
          'stop-worker','fail stop-worker check disable crashes count dead down activity-final-e-6 activity-final-e-7 activity-final-e-8','Отключение или пауза','restart')
      ]
    },
    '02.3': {
      portals: {
        'merge-before-set':'Сохранить режим', 'telegram-on':'Проверить клиент', 'merge-before-check':'Проверить перезапуск',
        m:'Сообщить об отказе', workers:'Переключить слежение', 'limit-mode':'Проверить лимит',
        'merge-before-shape':'Проверить изменение', 'ask-remove':'Удалить через Telegram', 'web-ask':'Удалить на странице'
      },
      parts: [
        part('command','Выбор команды','Оператор выбирает действие на странице фермы или в Telegram.',
          'request','s request cmd','Страница фермы или Telegram','controls'),
        part('power','Включение и выключение','При включении из Telegram оркестратор проверяет клиент и готовность лобби.',
          'telegram-on','telegram-on merge-before-set set e','Режим работы и готовность лобби','power'),
        part('tracking','Слежение и лимит','Оркестратор переключает рабочие процессы или меняет лимит наблюдений.',
          'workers','workers activity-final-e-1 limit-mode limit unchanged-limit activity-final-e-2','Процессы и число наблюдений','pulse'),
        part('clients','Состав фермы','Оператор добавляет клиента или подтверждает удаление через выбранный интерфейс.',
          'shape','ask-remove telegram-remove cancel-remove web-ask web-confirm web-purge web-cancel merge-before-shape shape edit activity-final-e-3','Добавление и удаление клиента','people'),
        part('restart','Перезапуск и отказ','Допустимый перезапуск попадает в очередь. При отказе интерфейс получает причину.',
          'check','merge-before-check check restart activity-final-e-4 m deny activity-final-e-5','Очередь задач или причина отказа','restart')
      ]
    },
    '03.0': {
      portals: {
        operator:'Выбрать сценарий', shell:'Ввести команду', service:'Запустить службу lite',
        startFarm:'Распределить задания', single:'Получить список игроков', ready:'Найти турнир'
      },
      parts: [
        part('start','Способ запуска','Оператор запускает слежение из приложения или командной строки. В режиме lite службу фермы запускает systemd.',
          'source','s source','Приложение, команда или lite','power'),
        part('operator','Запуск оператором','Оператор выбирает сценарий в приложении или запускает команду вручную. Дальнейшие шаги зависят от того, запущена ли ферма.',
          'operator','operator desktop shell mode farm','С фермой или без неё','controls'),
        part('farm','Подготовка фермы','В режиме lite сначала запускается служба. При любом запуске фермы оркестратор распределяет задания, а рабочий читает назначенные ники.',
          'assign','service startFarm assign readList','Рабочие и назначенные игроки','people'),
        part('capture','Сбор и запись','Без фермы рабочий получает ники из параметров запуска или списка игроков. В обоих режимах он находит турнир и считывает данные для записи в SQLite.',
          'read','single ready read save z','Поиск турнира и запись в SQLite','search')
      ]
    },
    '03.1': {
      portals: {
        'pass-ready':'Проверить условия обхода', 'bad-args':'Сообщить об ошибке', init:'Подготовить слежение',
        loop:'Проверить остановку', drain:'Принять наблюдения'
      },
      parts: [
        part('mode','Режим работы','Модуль определяет, запрошен ли обход или слежение, и проверяет обязательные параметры.',
          'mode','s mode check bad-args error activity-final-e-1','Проверка настроек и выбор режима','controls'),
        part('pass','Обход списка','Модуль проверяет лобби и обходит ники без удержания окон один раз или с заданным интервалом.',
          'pass-ready','pass-ready passes pass again delay no-lobby e','Разовый или повторный обход','people'),
        part('search','Первый поиск','Модуль регистрирует игроков и запускает поиск турниров синхронно либо в фоне.',
          'init','init first-background scan repeat-scan launch-merge background start-search','Поиск турниров и фоновый сканер','search'),
        part('loop','Цикл слежения','Модуль проверяет запрос на остановку, обновляет назначения и отчёт, а при потере входа выдерживает паузу.',
          'stop','loop stop close activity-final-e-2 maintain login pause','Условия остановки, вход и пауза','restart'),
        part('observe','Обработка окон','Модуль принимает наблюдения в пределах лимита, обрабатывает снимки открытых окон и фиксирует изменения.',
          'drain','drain watching read save','Очередь наблюдений и снимки','eye')
      ]
    },
    '03.2': {
      portals: {
        'finish-pass':'Завершить проход', filter:'Проверить строку', twice:'Проверить попытки',
        'merge-before-shared':'Общее окно', 'record-tour':'Записать турнир', 'return-merge-right-inner':'Следующая строка',
        'return-merge-left':'Продолжить поиск', 'return-merge-right':'Вернуться к списку'
      },
      parts: [
        part('search','Поиск строк','Модуль проверяет лобби и перебирает строки турниров до конца прохода.',
          'lobby','s lobby e search next more return-merge-left return-merge-right-inner return-merge-right return-merge-next','Готовность лобби и обход списка','search'),
        part('filter','Проверка строки','Строку можно пропустить, учесть в отчёте или использовать для наблюдения.',
          'filter','filter skip future scout return-merge-right-outer','Пропуск, отчёт или наблюдение','filter'),
        part('window','Подбор окна','Модуль ищет подходящее окно. Две ошибки открытия подряд завершают проход.',
          'twice','twice open fail alien return-merge-left-outer','Поиск и открытие окна','window'),
        part('watch','Назначение наблюдения','Модуль использует общее окно или проверяет статус найденного турнира.',
          'record-tour','merge-before-shared shared record-tour status reg close queue add return-merge-left-inner','Проверка статуса турнира','eye'),
        part('result','Передача результата','Найденные наблюдения поступают в очередь или напрямую в основной цикл.',
          'summary','finish-pass summary caller enqueue direct activity-final-e-1 activity-final-e-2','В очередь или в основной цикл','send')
      ]
    },
    '03.3': {
      portals: {
        state:'Проверить строку игрока', 'late-entry':'Проверить вход', 'final-entry':'Проверить вход'
      },
      parts: [
        part('frame','Проверка кадра','Модуль проверяет доступность окна и пригодность кадра, затем обновляет данные турнира и блайндов.',
          'frame','s frame leave status info persist-tour e activity-final-e-1 activity-final-e-2','Окно, место игрока и блайнды','window'),
        part('proof','Подтверждение вылета','Если строка игрока пропала или появилась метка вылета, модуль ищет подтверждение и проверяет срок регистрации.',
          'state','state active proof retry late activity-final-e-3 activity-final-e-4','Строка игрока и срок регистрации','search'),
        part('late','Регистрация открыта','Модуль отмечает поздний вылет у открытого входа и продолжает поиск игрока, даже если вход не найден.',
          'late-entry','late-entry pending resume-merge continue-watch activity-final-e-5','Отметка вылета и повторный поиск','clock'),
        part('finish','Регистрация закрыта','Модуль закрывает найденный вход, обновляет итог игрока и завершает наблюдение.',
          'final-entry','final-entry result before-close close activity-final-e-6','Итог игрока и закрытие окон','people')
      ]
    },
    '03.4': {
      portals: {
        m:'Проверить стол', keep:'Проверить статус'
      },
      parts: [
        part('entry','Вход игрока','Модуль продолжает текущий вход, создаёт новый или закрывает прежний перед повторным входом.',
          'entry','s entry same new re','Текущий, новый или повторный вход','people'),
        part('snapshot','Стол и снимок','Модуль проверяет стол и рост баунти, затем решает, сохранить снимок, обновить место или пропустить запись.',
          'table','m table bounty store snap lite','Баунти, место и данные кадра','window'),
        part('finish','Итог турнира','При подтверждённом завершении турнира модуль закрывает оставшийся вход и пересчитывает общий итог игрока.',
          'done','keep done open-at-finish finish-frame close merge-before-score score e','Место, приз и закрытие входа','wallet')
      ]
    },
    '04.1': {
      portals: {
        loop:'Начать опрос', read:'Принять обновление', cmd:'Разобрать команду',
        confirm:'Запросить подтверждение', yes:'Обработать ответ', 'fold-command':'Вернуться к опросу',
        'fold-response':'Следующий запрос'
      },
      parts: [
        part('start','Запуск бота','Если бот включён и токен задан, он загружает чаты, меню и запускает опрос.',
          'init-bot','s init-bot enabled off e init monitor announce','Токен, меню и уведомления','power'),
        part('poll','Опрос Telegram','Бот ждёт обновления, повторяет запрос после сетевой ошибки или останавливается вместе с фермой.',
          'poll','loop poll network shutdown stop activity-final-e-1 fold-poll return-merge-loop fold-response fold-command','Обновления, ошибки и остановка','pulse'),
        part('chat','Проверка чата','Код привязывает новый чат. Команды принимаются из уже привязанного чата.',
          'read','read chat link reject fold-link fold-chat','Привязка и проверка доступа','chat'),
        part('command','Обработка команды','Бот отвечает сам или передаёт управление клиентами оркестратору.',
          'cmd','cmd one manage manage-result response','Ответ бота или команда ферме','controls'),
        part('restart','Массовый перезапуск','После запроса бот ждёт отдельного подтверждения. Оператор может отменить действие.',
          'confirm','confirm yes queue all cancel fold-restart','Подтверждение или отмена','restart')
      ]
    },
    '05': {
      portals: {
        init:'Запустить службу', export:'Создать архив'
      },
      parts: [
        part('setup','Событие и установка','При установке пакета система проверяет базовый префикс, готовит службы и при необходимости сразу запускает сбор.',
          'cause','s cause setup prefix enable start-now missing-prefix end-start-now end-missing-prefix','Установка, запуск или экспорт','controls'),
        part('collect','Сбор данных','Служба в режиме lite проверяет вход в аккаунты и собирает данные для рейтинга только у готовых клиентов.',
          'profile','init profile start-clients login wait avail ready collect idle e end-idle','Статус клиентов и база рейтинга','pulse'),
        part('export','Выгрузка для рейтинга','По таймеру или команде система создаёт архив базы, а при выгрузке службой удаляет старые архивы.',
          'export','export export-ok export-error export-kind rotate merge-before-rank rank end-export-error end-rank','Архив базы и срок хранения','send')
      ]
    },
    '06': {
      portals: {
        next:'Проверить список', all:'Выбрать результаты'
      },
      parts: [
        part('parse','Чтение файлов','Импортёр загружает настройки и ники, затем разбирает карточки турниров и таблицы результатов из JSON или HTML.',
          'select','s select nicks file type blocks html merge parse more','Файлы JSON и страницы HTML','window'),
        part('tournaments','Обработка турниров','Импортёр находит или создаёт карточки турниров, проверяет вкладку «Игроки» и после обхода фиксирует изменения.',
          'tour-left','next tour-left save-tour players-tab update-card commit summary e','Карточки турниров и сводка','search'),
        part('results','Результаты игроков','В режиме --all импортёр сохраняет все оплаченные результаты, в остальных случаях учитывает только выбранных игроков.',
          'all','all paid tracked','Все призёры или выбранные игроки','people')
      ]
    },
    '07': {
      portals: {
        mode:'Выбрать режим', ocr:'Проверить распознавание', cycle:'Начать сбор стеков',
        'merge-before-finish':'Завершить сбор'
      },
      parts: [
        part('launch','Проверка запуска','Сборщик читает параметры и проверяет лицензию, а при отказе сообщает причину и код завершения.',
          'launch','s launch config gate no e','Настройки и лицензия','power'),
        part('mode','Режим работы','Параметры запуска определяют, показать сводку по базе, выгрузить Excel или начать сбор стеков.',
          'mode','mode show export activity-final-e-1 activity-final-e-2','Сводка, экспорт или сбор стеков','controls'),
        part('ocr','Готовность OCR','Если распознавание доступно, сборщик запускает рабочие процессы и запись результатов.',
          'ocr','ocr fail workers activity-final-e-3','Проверка OCR и запуск процессов','eye'),
        part('cycle','Сбор стеков','Сборщик обходит лобби, распознаёт стеки, сохраняет корректные данные и проверяет запрос на остановку.',
          'collect','cycle collect recognize write stop delay wait-stop','Распознавание и запись данных','restart'),
        part('finish','Завершение сбора','Сборщик дожидается завершения рабочих процессов и записи, формирует итоговый Excel и закрывает базу.',
          'finish','merge-before-finish finish write-excel close activity-final-e-4','Очереди, итоговый файл и база','send')
      ]
    },
    '08': {
      portals: {
        cal:'Разметить экран', bench:'Проверить OCR', data:'Показать данные',
        base:'Создать копию базы', query:'Выполнить поиск', present:'Проверить разметку',
        m:'Вернуть результат'
      },
      parts: [
        part('choose','Выбор операции','Параметры запуска определяют, какая служебная операция нужна.',
          'select','s select tool','Команда и параметры запуска','controls'),
        part('screen','Разметка и OCR','Парсер сохраняет координаты областей экрана или выполняет задачу распознавания.',
          'cal','cal save bench','Координаты и распознавание','eye'),
        part('data','Работа с данными','Парсер показывает данные, готовит демо-базу или копию для рейтинга, выполняет поиск или выводит загрузку фермы.',
          'data','data base query','Просмотр, экспорт или поиск','search'),
        part('reset','Сброс разметки','Парсер проверяет настройки, при необходимости запрашивает подтверждение и создаёт резервную копию перед удалением разметки.',
          'present','present ask confirmed backup missing','Проверка и резервная копия','restart'),
        part('result','Результат операции','После выбранной операции парсер возвращает результат команды или запущенный сервис.',
          'result','m result e','Ответ команды или сервис','send')
      ]
    },
    '09.1': {
      portals: {
        loop:'Выбрать периоды', from:'Восстановить историю', done:'Проверить варианты'
      },
      parts: [
        part('inputs','Подготовка данных','Модуль проверяет параметры, загружает данные игроков и турниров, затем обновляет справочники.',
          'validate','s validate valid error read refs','Параметры, игроки и турниры','people'),
        part('changes','Выбор периодов','Модуль сравнивает периоды и выбирает полный пересчёт, обновление с первого изменения или пропуск.',
          'events','loop events changed first delta skip','Все периоды или только изменения','filter'),
        part('compute','Пересчёт рейтинга','Модуль восстанавливает историю до выбранной даты и последовательно обновляет рейтинг и прогнозы.',
          'restore','from restore period-loop period compute write','Рейтинг и прогнозы по периодам','pulse'),
        part('report','Итоги пересчёта','Если есть следующий вариант, расчёт повторяется, иначе модуль сохраняет сводку и время пересчёта.',
          'more','done more mark end','Следующий вариант или сводка','clock')
      ]
    },
    '09.2': {
      portals: {
        apply:'Найти параметры', 'merge-before-set':'Проверить параметры', 'start-job':'Проверить занятость',
        status:'Проверить результат'
      },
      parts: [
        part('operation','Операции с рейтингом','Пользователь выбирает просмотр рейтинга, служебную команду, настройку параметров или фоновое задание.',
          'select','s select view cli activity-final-end-1','Сайт, консоль или задача','window'),
        part('settings','Параметры рейтинга','Сервер проверяет и сохраняет параметры, после чего интерфейс может запросить пересчёт.',
          'set','apply missing activity-final-end-3 merge-before-set set valid-params param-error save reset submit end','Применение, изменение или сброс','controls'),
        part('job','Фоновое задание','Если другая задача не заняла сервер, он выдаёт номер задания и запускает пересчёт или подбор.',
          'check','start-job check busy activity-final-end-2 run execute','Проверка занятости и запуск','power'),
        part('status','Статус задания','Сервер записывает результат выполнения, отмену или причину ошибки.',
          'status','status ok cancel error activity-final-end-4 activity-final-end-5 activity-final-end-6','Успех, отмена или ошибка','pulse')
      ]
    },
    '10.1': {
      portals: {
        connected:'Проверить подключение', setup:'Настроить сервер', work:'Начать приём запросов'
      },
      parts: [
        part('connection','Подключение к базе','При запуске выбирается указанная строка подключения или запускается локальная база PostgreSQL.',
          'dsn','s dsn local external local-ready local-failed','Локальная или внешняя база','model'),
        part('checks','Условия запуска','Сервер проверяет требования к входу для выбранного адреса и доступность PostgreSQL.',
          'addr','connected addr auth_error db db_error end activity-final-end-1','Адрес, вход и доступность базы','filter'),
        part('setup','Настройка сервера','Сервер готовит биржу и турнир, запускает синхронизацию, открывает HTTP-сервер и при необходимости создаёт администраторов.',
          'setup','setup initial live http first admin ready','Биржа, турнир и администраторы','controls'),
        part('service','Работа и остановка','Сервер принимает запросы до прерывания в консоли или остановки через настольное приложение.',
          'work','work shutdown stop close-child activity-final-end-2','Обслуживание запросов и выход','power')
      ]
    },
    '10.2': {
      portals: {
        payload:'Проверить POST-запрос', valid:'Проверить данные входа', logout:'Завершить сессию',
        'merge-before-access':'Проверить доступ', 'merge-before-notfound':'Вернуть ошибку 404', result:'Подготовить ответ'
      },
      parts: [
        part('request','Тип запроса','Администратор управляет паролем из консоли, запрашивает данные или отправляет команду через веб-интерфейс.',
          'kind','s kind prompt cli cli-done cli-refusal end read-route','Консоль, чтение или POST','window'),
        part('post','Проверка POST','Сервер проверяет формат и содержимое JSON, затем выбирает обработчик запроса.',
          'payload','payload post bad activity-final-end-4','Формат данных и маршрут','filter'),
        part('session','Вход и выход','При верных данных сервер создаёт сессию, а при выходе завершает её и сбрасывает cookie.',
          'valid','valid new-session session fail logout activity-final-end-1 activity-final-end-2','Проверка данных и сессия','people'),
        part('access','Доступ и операция','Сервер проверяет права, затем ищет скриншот или выполняет операцию админки.',
          'access','merge-before-access access denied activity-final-end-3 shot evidence process dispatched','Права, снимок или действие','search'),
        part('response','Ответ сервера','Сервер возвращает данные, файл или код ошибки с учётом результата операции.',
          'result','result ok merge-before-notfound notfound wrong error activity-final-end-5 activity-final-end-6 activity-final-end-7','Данные, файл или ошибка','send')
      ]
    },
    '11.1': {
      portals: {
        list:'Выбрать турнир', bind:'Проверить каталог', ready_open:'Проверить новые рынки'
      },
      parts: [
        part('mode','Способ запуска','При автоматическом запуске сервер сбрасывает платформу, создаёт турнир и открывает набор рынков.',
          'mode','s mode auto_reset auto_launch auto_done merge-before-auto_finish auto_finish','Сервер или администратор','power'),
        part('catalog','Выбор рынков','Администратор выбирает турнир и рынки из каталога, затем подтверждает первый запуск.',
          'list','list pick data nodata catalog choose first confirm submit','Снимок, каталог и подтверждение','search'),
        part('create','Создание рынков','Сервер проверяет каждый рынок и записывает результат создания, пропуск или ошибку.',
          'bind','bind loop check create created skip merge-before-error error done more','Черновики и счета мейкера','parts'),
        part('result','Открытие и итоги','Сервер открывает новые рынки, обновляет котировки и при завершении турнира готовит расчёт.',
          'ready_open','ready_open open reprice merge-before-closed closed resolve out report end','Котировки, расчёт и отчёт','pulse')
      ]
    },
    '11.2': {
      portals: {
        copy:'Скопировать скриншоты', 'read-start':'Прочитать снимок', positions:'Проверить места',
        complete:'Проверить режим', bots:'Проверить запуск ботов', loop:'Следующий турнир'
      },
      parts: [
        part('source','Режим обновления','Сервер обходит турниры в фоне с пропуском ручного ввода или проверяет один турнир по заявке.',
          'origin','s origin loop available manual skip','Фоновый обход или одна заявка','restart'),
        part('snapshot','Снимок турнира','При изменениях модуль добавляет новых игроков, сохраняет состояние турнира и данные для отката.',
          'read','copy read-start read needed wait join save','Новые игроки и изменения','people'),
        part('prices','Обновление рынков','Модуль проверяет места игроков и решает, нужно ли обновить котировки или подготовить итоговый расчёт.',
          'positions','positions model prices checked ended finish','Места, котировки и расчёт','pulse'),
        part('result','Итоги прохода','После фонового обхода сервер запускает ботов, если они включены и изменился хотя бы один незавершённый турнир.',
          'continue','complete continue bots moves done end','Следующий турнир или ход ботов','controls')
      ]
    },
    '12.1': {
      portals: {
        'merge-before-loop':'Выбрать рынок', 'merge-before-case':'Оценить исход', next:'Следующий рынок',
        persist:'Сохранить прогноз'
      },
      parts: [
        part('simulation','Моделирование турнира','Модель имитирует остаток турнира и выполняет отдельные прогоны по стеку и рейтингу.',
          'inputs','s inputs simulate decompose','Прогоны по стеку и рейтингу','people'),
        part('market','Проверка рынка','Модель берёт выплаты из правил, если исход уже известен, или рассчитывает их по прогонам.',
          'loop','merge-before-loop loop decided exact payoffs next','Правила или данные прогонов','filter'),
        part('outcomes','Оценка исходов','Модель исключает прогоны с возвратом, оценивает исходы и при необходимости применяет калибровку.',
          'exclude','merge-before-case exclude case tie ko standard probs calibrate merge-before-more more','Среднее, погрешность и калибровка','pulse'),
        part('publish','Передача оценок','Сервер сохраняет прогон с вероятностями и передаёт расчёт для обновления котировок.',
          'persist','persist send end','Сохранение и запуск котирования','send')
      ]
    },
    '13.1': {
      portals: {
        risk:'Рассчитать риск', riskops:'Обработать заявки', recipe:'Записать результат',
        'after-quote':'Проверить исходы', processed:'Следующий рынок'
      },
      parts: [
        part('markets','Выбор рынка','Сервер перебирает рынки, проверяет наличие оценок, а мейкер проверяет счёт и статус рынка.',
          'load','s load loop eligible active processed more end','Оценки, счёт и статус рынка','filter'),
        part('plan','План котирования','Мейкер рассчитывает риск, цены и объёмы заявок, а в режиме PAPER сохраняет план без размещения.',
          'risk','risk sweep planned quote paper','Риск, цены и режим работы','controls'),
        part('orders','Размещение заявок','В режиме LIVE биржа снимает заявки и размещает только те части новых заявок, которые одобрил мейкер.',
          'riskops','riskops placement-loop placements approve approved publish nochange checked-order','Снятие, проверка и размещение','wallet'),
        part('result','Проверка исходов','Мейкер обновляет мониторинг, а сервер проверяет, можно ли закрыть торги и подготовить расчёт.',
          'log','recipe log after-quote is_exact close proposal','Мониторинг и закрытие торгов','eye')
      ]
    },
    '13.2': {
      portals: {
        change:'Применить режим', delay:'Проверить задержку', book:'Проверить статус рынка'
      },
      parts: [
        part('event','Событие и настройки','Сервер различает заявку и изменение настроек, проверяет параметры администратора и записывает причину в аудит.',
          'event','s event change-request confirm-kill confirm submit settings reject audit end','Команда или заявка участника','controls'),
        part('mode','Режим мейкера','В зависимости от настройки мейкер снимает заявки, обновляет котировки сразу или ждёт следующего прохода.',
          'change','change kill paper now quote later activity-final-end-1 activity-final-end-3','Остановка, PAPER или LIVE','power'),
        part('refresh','Актуальность цены','Если нужна задержка, сервер ждёт и проверяет, следует ли обновить турнир или пересчитать котировки по сохранённой модели.',
          'delay','delay wait refresh linked sync changed fallback calculated reprice','Задержка и обновление котировок','clock'),
        part('order','Решение по заявке','Биржа проверяет статус рынка и передаёт заявку на обработку только при открытых торгах.',
          'closed','book closed refuse trade activity-final-end-4 activity-final-end-5','Отказ или обработка по книге','wallet')
      ]
    },
    '14.1': {
      portals: {
        draft:'Создать черновик', errors:'Сообщить об ошибке', im:'Выбрать время открытия'
      },
      parts: [
        part('parameters','Параметры рынка','Сервер проверяет параметры, которые задал администратор или подготовил каталог турнира.',
          'source','s source choose preset params valid','Админка или каталог турнира','controls'),
        part('draft','Создание черновика','Биржа создаёт черновик, пулы и счёт мейкера, а при ошибке транзакции сервер отменяет изменения.',
          'draft','draft fund setup committed abort errors error eb','Обеспечение и бюджет мейкера','wallet'),
        part('open','Открытие рынка','Сервер оставляет рынок в черновиках или открывает его и запускает расчёт вероятностей и котировок.',
          'im','im op model maker m ok e','Статус, вероятности и котировки','power')
      ]
    },
    '14.2': {
      portals: {
        orders:'Проверить заявку', reserve:'Создать резерв', result:'Вернуть результат'
      },
      parts: [
        part('source','Приём заявки','Заявки из API и админки проходят через сервер, а боты и мейкер направляют их сразу на биржу.',
          'source','s source req test testKind rejectTest testEnd botOrder makerOrder serverOrders delay','API, админка, боты и мейкер','send'),
        part('checks','Допуск заявки','Биржа проверяет условия заявки, блокирует книгу исхода и проверяет рынок, счёт и резервы.',
          'format','orders format lock ok reject err eb','Формат, рынок, счёт и резервы','filter'),
        part('match','Исполнение заявки','Биржа резервирует активы, сводит заявки по цене и времени, обрабатывает остаток и возвращает лишний резерв.',
          'reserve','reserve match remain book drop m refund','Сделки, остаток и резерв','wallet'),
        part('result','Ответ по заявке','Биржа возвращает сведения об исполнении, а сервер при необходимости отмечает рынок для обновления.',
          'result','result viaServer direct signal e','Статус и обновление рынка','restart')
      ]
    },
    '14.3': {
      portals: {
        draftOpen:'Проверить статус', delete:'Удалить черновик', edit:'Сохранить правки',
        void:'Отменить рынок', cancel:'Снять заявку', m:'Вернуть результат',
        'm-operations':'Завершить правки'
      },
      parts: [
        part('command','Проверка команды','Сервер определяет команду, а биржа проверяет статус рынка, основание операции или принадлежность заявки.',
          'source','s source cmd requestCancel dispatch accept checks ok err eb kind','Автор, параметры и права','filter'),
        part('state','Статус рынка','При открытии рынка сервер запускает пересчёт вероятностей и котировок, а изменения статуса попадают в аудит.',
          'draftOpen','draftOpen openDraft state afterStatus opened probabilities maker m-status','Открытие, пауза или закрытие','power'),
        part('edit','Правка и удаление','Биржа удаляет черновик или сохраняет правки, а изменение лимита риска приводит к обновлению котировок.',
          'edit','delete edit riskChange budget riskRefresh m-edits','Черновик, комиссия и лимит риска','controls'),
        part('result','Отмена и результат','При отмене биржа откатывает сделки или снимает заявку, после чего сервер возвращает результат команды.',
          'cancel','void cancel m-removals m-operations m result e','Рынок, заявка и ответ сервера','restart')
      ]
    },
    '14.4': {
      portals: {
        wait:'Запросить подтверждение', v:'Начать возврат', r:'Проверить выплаты',
        invalid:'Сообщить об ошибке'
      },
      parts: [
        part('proposal','Основание расчёта','Сервер готовит новое предложение, берёт прежнее после отката или ждёт решения администратора.',
          'event','s event close proposal early decided choice auto old','Результат турнира или команда','clock'),
        part('confirm','Подтверждение','Администратор выбирает выплаты или возврат, а после ошибки может повторить подтверждение.',
          'confirm','wait confirm isvalid invalid fail reapply rejected kind','Проверка и повторная отправка','people'),
        part('refund','Возврат ставок','Биржа снимает заявки, откатывает сделки, возвращает ставки с комиссией и присваивает рынку статус void.',
          'refund','v refund void ev','Откат сделок и возврат комиссии','restart'),
        part('payout','Подготовка выплат','Биржа проверяет выплаты по исходам, обнуляет позиции и устанавливает срок спора.',
          'values','r values resolve state dispute er','Размер выплат и окно спора','wallet')
      ]
    },
    '14.5': {
      portals: {
        zero:'Проверить срок окна', roll:'Восстановить позиции', f:'Выплатить выигрыш',
        request:'Отправить команду', waitm:'Вернуться к ожиданию', 'merge-before-badCmd':'Отклонить команду',
        budgetCheck:'Проверить бюджет'
      },
      parts: [
        part('status','Статус рынка','Статус определяет, открыть ли окно спора, отменить расчёт или проверить остаток бюджета.',
          'stage','s stage merge-before-badCmd badCmd badEnd','Проверка статуса и причины','filter'),
        part('dispute','Окно спора','Нулевое окно ведёт сразу к выплате. В остальных случаях сервер ждёт проверку или команду.',
          'zero','zero waitm wait what due','Срок и фоновая проверка','clock'),
        part('command','Команды администратора','Администратор может завершить окно, продлить срок или запросить откат.',
          'request','request operation extend','Завершение, продление или откат','controls'),
        part('payout','Выплата и бюджет','После выплаты рынок получает статус final. Для final и void отдельно проверяется остаток средств мейкера.',
          'pay','f pay budgetCheck sweep positive budget done ef','Зачисление и возврат остатка','wallet'),
        part('rollback','Откат расчёта','Биржа восстанавливает позиции и предложение, проверяет баланс и ждёт повторного подтверждения.',
          'restore','roll restore reopen spent debt rm retry er','Позиции, баланс и новый расчёт','restart')
      ]
    },
    '14.S1': {
      // The same exit can be reached from two distinct trading states.
      origins: {openEvent:'Во время торгов', pauseEvent:'Во время паузы'},
      portals: {
        open:'Открыть торги', paused:'Приостановить торги', closed:'Закрыть торги',
        resolve:'Рассчитать выплаты', void:'Вернуть ставки'
      },
      parts: [
        part('draft','Черновик рынка','Черновик можно удалить. Если рынок создан, торги можно открыть, сразу приостановить или закрыть. Отмена рынка требует причины.',
          'draft','i draft draftEvent delete','Выбор начального статуса','window'),
        part('trading','Торги и пауза','При открытии рынка маркет-мейкер обновляет котировки. Торги можно приостановить и возобновить. Из обоих состояний доступны закрытие, расчёт и возврат.',
          'open','open quotes openEvent paused pauseEvent','Котировки и контроль риска','pulse'),
        part('closed','Закрытие торгов','После закрытия рынок можно снова открыть, поставить на паузу, рассчитать или отменить. Сюда же рынок возвращается после отката.',
          'closed','closed closeEvent','Открытие, пауза, расчёт или отмена','controls'),
        part('settlement','Расчёт и выплата','Биржа рассчитывает выплаты и устанавливает срок спора. Срок можно продлить. Откат до или после выплаты возвращает рынок в закрытое состояние.',
          'resolve','resolve pending windowEvent extend paid paidEvent rollback finishPaid','Срок спора и откат выплаты','clock'),
        part('refund','Возврат ставок','При отмене рынка биржа отменяет сделки, возвращает ставки и комиссию. Рынок получает статус void.',
          'void','void f','Отмена сделок и возврат комиссии','wallet')
      ]
    },
    '14.6': {
      portals: {
        amount:'Проверить сумму', block:'Заблокировать счёт', unblock:'Снять блокировку',
        done:'Записать операцию'
      },
      parts: [
        part('request','Выбор операции','Запрос определяет, нужно ли изменить баланс счёта, заблокировать его или снять блокировку.',
          'request','s request choose','Тип операции со счётом','controls'),
        part('balance','Изменение баланса','Биржа проверяет сумму, наличие счёта и остаток после операции. При нарушении проверок она возвращает ошибку.',
          'amount','amount valid deposit bad badEnd','Проверка суммы и остатка','wallet'),
        part('access','Блокировка счёта','При блокировке биржа снимает открытые заявки и возвращает резервы. Разблокировка снимает ограничение.',
          'block','block release unblock','Заявки и возврат резервов','people'),
        part('audit','Подтверждение','По запросу сервера биржа записывает операцию в аудит и возвращает подтверждение.',
          'audit','done audit reply e','Запись в аудит и ответ','send')
      ]
    },
    '15.1': {
      portals: {
        add:'Сохранить данные', market:'Проверить рынок'
      },
      parts: [
        part('form','Ввод и проверка','Сервер проверяет данные турнира и список игроков, а при ошибке форма сохраняет введённые значения.',
          'enter','s enter send validate ok error displayError ee','Поля, игроки и ошибки формы','window'),
        part('save','Сохранение шага','Сервер при необходимости добавляет игроков, меняет источник данных и сохраняет состояние турнира и ставок.',
          'add','add mode save','Новые игроки, режим и снимок','people'),
        part('result','Рынок и итог сохранения','Сервер проверяет, можно ли обновить котировки и пора ли закрыть торги, затем возвращает номер шага и предупреждения.',
          'market','market calc quote m finished settle outm show display e','Котировки и завершение турнира','pulse')
      ]
    },
    '15.2': {
      portals: {
        confirm:'Подтвердить данные', manualOn:'Выбрать источник'
      },
      parts: [
        part('event','Событие и источник','При устаревании данных мейкер приостанавливает торги, а при запросе смены режима сервер проверяет источник турнира.',
          'evt','s evt halt eh requestReturn source reject ee','Свежесть данных и смена режима','clock'),
        part('snapshot','Подтверждение данных','Если снимок существует, сервер сохраняет его как новый шаг без изменения данных.',
          'confirm','confirm same hasCurrent fresh ef noCurrent noCurrentEnd','Проверка и повторное сохранение','eye'),
        part('source','Выбор источника','Администратор включает ручной ввод, сохраняет текущий режим или возвращает турнир парсеру.',
          'manualOn','manualOn unchanged endUnchanged manual endManual off next e','Ручной ввод или снимок парсера','controls')
      ]
    },
    '15.3': {
      portals: {
        fresh:'Проверить платформу', failure:'Отклонить создание', hasState:'Проверить турнир',
        batch:'Открыть рынки', reply:'Вернуть результат'
      },
      parts: [
        part('form','Выбор действия','Администратор заполняет форму нового турнира или запускает рынки для уже существующего турнира.',
          'entry','s entry form valid','Тип операции и проверка имён','window'),
        part('create','Создание турнира','Сервер при необходимости сбрасывает платформу, проверяет состояние турнира и сохраняет начальный снимок либо отклоняет создание.',
          'fresh','fresh reset base stateValid failure err ee create only eo','Состояние, игроки и шаг 0','people'),
        part('drafts','Подготовка рынков','Для существующего турнира сервер проверяет наличие данных и отбирает рынки без дублей, затем биржа создаёт черновики.',
          'hasState','hasState noState noStateEnd choose open made','Проверка данных и черновики','filter'),
        part('open','Запуск торгов','Если черновики созданы, сервер открывает рынки пакетом и запускает пересчёт вероятностей и котировок.',
          'batch','batch recalc quote reply show e','Открытие, котировки и результат','pulse')
      ]
    },
    '16.1': {
      portals: {
        newStart:'Создать демо', stepStart:'Проверить демо', botsStep:'Проверить ход ботов',
        reply:'Вернуть номера шагов', loop:'Начать следующий шаг'
      },
      parts: [
        part('command','Выбор команды','Демо запускается вместе с сервером, шаги идут по таймеру или по команде, а ботов можно запустить отдельно.',
          'cmd','s cmd initAdmin pick initTimer act count eb','Новое демо, шаги или ход ботов','controls'),
        part('setup','Новое демо','После сброса платформы сервер готовит турнир, счета и рынки, запускает расчёт котировок и сохраняет снимок шага 0.',
          'new','newStart new createDemo provision model initialQuotes startSnapshot en','Подготовка турнира и снимок','power'),
        part('step','Шаг турнира','Для идущего демо сервер сохраняет снимок ставок, выполняет события шага и обновляет вероятности и котировки.',
          'has','stepStart has err ee unfinished loop save advance reprice modelStep quoteStep','События, состояние и котировки','clock'),
        part('result','Боты и завершение шага','После возможного хода ботов сервер проверяет, пора ли закрыть рынки, выполнить ещё один шаг или вернуть результат.',
          'botsStep','botsStep bots afterBots done settle more reply notify eo','Заявки ботов и проверка итога','restart')
      ]
    },
    '16.2': {
      portals: {
        snap:'Найти снимок ставок', load:'Восстановить биржу'
      },
      parts: [
        part('target','Выбор шага','Администратор подтверждает откат, а сервер определяет целевой шаг и проверяет его допустимость.',
          'ask','s ask confirmed cancelled submit target has err ee','Подтверждение и границы отката','controls'),
        part('replay','Повтор событий','Для отката нужны снимок ставок и исходное значение seed, с которым симулятор воспроизводит турнир до выбранного шага.',
          'snap','snap allow ea seed replay match same_error error em','Снимок ставок и сверка состояния','restart'),
        part('restore','Восстановление биржи','Сервер восстанавливает биржу, удаляет последующие шаги, возвращает турнир в live и обновляет кэш цен.',
          'load','load audit warm report e','Биржа, журнал отката и кэш цен','wallet')
      ]
    },
    '17.1': {
      portals: {
        keys:'Обработать ключ', private:'Проверить доступ', route:'Выбрать операцию'
      },
      parts: [
        part('request','Тип и формат запроса','Запросы на управление ключами идут отдельным путём, а для запросов участника API проверяет формат и маршрут.',
          'entry','s entry req format badRequest badEnd','Администратор или участник','send'),
        part('keys','Управление ключами','После проверки прав администратора сервер создаёт или отзывает ключ и записывает действие в журнал.',
          'keys','keys adminAuth denyAdmin denyEnd keyAction keyResult ek','Права, выдача и отзыв ключа','controls'),
        part('access','Доступ и лимиты','Для закрытых операций API проверяет ключ, затем применяет лимит запросов ко всем разрешённым операциям.',
          'private','private active auth ea m limit rate er','Проверка ключа и частоты запросов','filter'),
        part('operation','Операции участника','Участник читает данные, размещает или отменяет заявку и получает результат либо ошибку в JSON.',
          'route','route delay read place accepted dirty cancel done reply e','Чтение, подача и отмена заявок','wallet')
      ]
    },
    '18.1': {
      portals: {
        m0:'Обновить список', d2:'Проверить режим', i:'Определить роль'
      },
      parts: [
        part('settings','Режим слежения','Администратор выбирает режим, подтверждает включение или отменяет его, а сервер записывает принятые изменения.',
          'event','s event a confirm send audit','Событие и настройка режима focus','controls'),
        part('file','Список наблюдений','Сервер отбирает пары игроков и турниров для открытых и приостановленных рынков либо указывает обычный режим.',
          'db','m0 db skip d1 b pairs c dm d m1 e','Отбор пар и обновление файла','filter'),
        part('worker','Проверка назначений','Рабочий парсера проверяет назначения и файл focus, чтобы выбрать обычный список игроков или работу по ролям.',
          'd2','d2 f g d3 h','Назначения и чтение файла focus','eye'),
        part('roles','Роли рабочих','Рабочий действует самостоятельно, ищет турниры для трекеров, ведёт назначенные пары или ждёт готовности.',
          'i','i d4 j k idle scout m2 z','Поиск, слежение или ожидание','people')
      ]
    },
    '19.1': {
      portals: {
        params:'Передать параметры', m1:'Начать прогон', mf:'Показать ошибку',
        request:'Проверить ответ', full:'Передать отчёт'
      },
      parts: [
        part('request','Выбор сценария','На сайте и в командной строке можно запросить список сценариев или сразу запустить симуляцию.',
          'd1','s d1 a meta display','Сценарии и способы запуска','parts'),
        part('web','Запуск с сайта','Сервер проверяет сценарий, длительность и параметры мейкера, затем запускает процесс с ограничением в 120 секунд.',
          'params','params b d2 c','Проверка параметров и лимит 120 с','window'),
        part('run','Симуляция рынка','Симулятор воспроизводит работу мейкера и в зависимости от способа запуска передаёт отчёт или сообщает о сбое.',
          'd','m1 d e d3 where cliError g d4 cliReport','Прогон и формирование отчёта','pulse'),
        part('result','Результат на сайте','Если корректный отчёт получен вовремя, сервер регистрирует запуск и сайт показывает графики, иначе появляется ошибка.',
          'webResult','full request webResult mf f h i m3 z','Срок ответа, графики и ошибки','clock')
      ]
    },
    '19.2': {
      portals: {
        acceptable:'Сравнить варианты', d1:'Рассмотреть применение', next:'Проверить изменения'
      },
      parts: [
        part('run','Прогоны по сценариям','Симулятор проверяет наборы коэффициентов на пяти сценариях и рассчитывает прибыль, средний спред и долю двустороннего котирования.',
          'a','s a b c d','Пять сценариев и их показатели','pulse'),
        part('select','Выбор коэффициентов','Среди допустимых вариантов выбирается минимальный средний спред, а если таких вариантов нет, решает максимальная средняя прибыль.',
          'acceptable','acceptable e fallback selected f','Ограничения, спред и прибыль','filter'),
        part('apply','Решение о применении','Администратор оставляет результат для анализа или вносит коэффициенты и указывает причину изменений.',
          'd1','d1 g reason required','Подтверждение и причина изменений','controls'),
        part('update','Обновление параметров','Мейкер проверяет каждый параметр по очереди и при успешном сохранении сервер обновляет котировки турнира 1.',
          'more','next more send validate reject persist requote m1 z','Проверка, запись и котировки','restart')
      ]
    },
    '20.1': {
      portals: {
        d2:'Проверить калибровку', r:'Загрузить повторы', replay:'Выбрать турнир',
        m2:'Сформировать отчёты'
      },
      parts: [
        part('command','Команда стресс-теста','Пользователь выбирает режим, а для одиночного запуска программа читает параметры и готовит калибровку.',
          'a','s a d1 k getCal','calib, battery, run или report','controls'),
        part('calibration','Калибровка','Программа берёт готовую калибровку из кэша или рассчитывает её по турнирам, а без базы использует запасные значения.',
          'd2','d2 cached source c d m1 e ready','Кэш, база или запасные значения','filter'),
        part('battery','Серия прогонов','После обновления кэша повторов команда calib выводит сводку, а battery выполняет серию и перепроверяет рискованные сценарии.',
          'r','r d3 cal f g h','Повторы и проверка рисков','restart'),
        part('run','Одиночный прогон','Команда run проводит тест на историческом или синтетическом турнире, при необходимости сохраняет журнал и выводит результат.',
          'replay','replay real synthetic single perform log save result l','Тип турнира, события и результат','pulse'),
        part('report','Выпуск отчётов','Генератор читает сохранённые результаты серии и записывает отчёты в выбранную папку.',
          'i','m2 i j m3 z','Чтение raw.json.gz и отчёты','window')
      ]
    },
    '21.3': {
      portals: {
        summary:'Передать сводку', quote:'Подготовить цены', trade:'Передать данные сделки'
      },
      parts: [
        part('event','Тип события','Выбор ветви зависит от того, что произошло. ПК 8 готовит сводку или котировки, а Poly сообщает о сделке.',
          'event','s event','Сводка, котировки или сделка','filter'),
        part('summary','Сводка турнира','ПК 8 отправляет сведения о турнире в Poly. Площадка показывает сводку участникам.',
          'summary','summary show e','От ПК 8 к участникам Poly','window'),
        part('quotes','Проверка котировок','ПК 8 проверяет параметры котировки и статус торгов. Если проверка не пройдена, цены остаются без публикации.',
          'quote','quote check submit block activity-final-e-1 activity-final-e-2','Публикация цен или отказ','pulse'),
        part('trade','Учёт сделки','Poly передаёт сведения о совершённой сделке. ПК 8 принимает данные для учёта.',
          'trade','trade account activity-final-e-3','От Poly к ПК 8','wallet')
      ]
    }
  };

  // A shared final, possibly reached via a merge, completes the current branch.
  // Show it on every sheet that leads to it without adding a spurious trip to
  // a different subprocess. Each node still has just one owner in ids.
  for (const model of window.ATLAS_DATA.models) {
    const guide = byModel[model.id];
    if (!guide) continue;
    // The lifecycle conversion keeps the original state IDs on its tasks.
    // Show the actual status codes on the overview without a second registry.
    if (model.kind === 'state') {
      const source = window.PROCESS_CATALOG.models.find(item => item.id === model.id);
      for (const part of guide.parts) {
        part.statuses = source.nodes.flatMap(([id, type, label]) => {
          if (type !== 'state' || !part.ids.includes(id)) return [];
          return [label.match(/\(([^()]+)\)$/)?.[1] || label];
        });
      }
    }
    const ends = new Set(model.nodes.filter(([,type])=>type==='end').map(([id])=>id));
    const finish = new Map([...ends].map(id=>[id,[id]]));
    for (const [id,type] of model.nodes) {
      if (type!=='merge') continue;
      const out = model.edges.filter(([from])=>from===id);
      if (out.length===1 && !out[0][2] && ends.has(out[0][1])) finish.set(id,[id,out[0][1]]);
    }
    for (const part of guide.parts) {
      const visible = new Set(part.ids);
      for (const [from,to] of model.edges) {
        if (part.ids.includes(from) && finish.has(to)) {
          for (const node of finish.get(to)) visible.add(node);
        }
      }
      part.visible = [...visible];
    }
  }
  return {byModel};
})();
