// Reading groups for large activities. The catalogue still owns every block,
// guard and transition. A group never implies that its siblings run in order.
window.AtlasParts = (() => {
  'use strict';
  function part(key, title, summary, entry, ids) {
    return {key, title, summary, entry, ids:ids.split(' ')};
  }
  const byModel = {
    '02.3': {
      portals: {
        'merge-before-set':'Сохранить режим', 'telegram-on':'Проверить клиент',
        'merge-before-check':'Проверить перезапуск', m:'Сообщить об отказе',
        workers:'Переключить слежение', 'limit-mode':'Проверить лимит',
        'merge-before-shape':'Проверить изменение', 'ask-remove':'Удалить через Telegram',
        'web-ask':'Удалить на странице'
      },
      parts: [
        part('command','Выбор команды','Оператор выбирает действие на странице фермы или в Telegram.', 'request',
          's request cmd'),
        part('power','Включение и выключение','При включении из Telegram оркестратор проверяет клиент и готовность лобби.', 'telegram-on',
          'telegram-on merge-before-set set e'),
        part('tracking','Слежение и лимит','Оркестратор переключает рабочие процессы или меняет лимит наблюдений.', 'workers',
          'workers activity-final-e-1 limit-mode limit unchanged-limit activity-final-e-2'),
        part('clients','Состав фермы','Оператор добавляет клиента или подтверждает удаление через выбранный интерфейс.', 'shape',
          'ask-remove telegram-remove cancel-remove web-ask web-confirm web-purge web-cancel merge-before-shape shape edit activity-final-e-3'),
        part('restart','Перезапуск и отказ','Допустимый перезапуск попадает в очередь. При отказе интерфейс получает причину.', 'check',
          'merge-before-check check restart activity-final-e-4 m deny activity-final-e-5')
      ]
    },
    '03.2': {
      portals: {
        'finish-pass':'Завершить проход', filter:'Проверить строку', twice:'Проверить попытки',
        'merge-before-shared':'Общее окно', 'record-tour':'Записать турнир',
        'return-merge-right-inner':'Следующая строка',
        'return-merge-left':'Продолжить поиск', 'return-merge-right':'Вернуться к списку'
      },
      parts: [
        part('search','Поиск строк','Модуль проверяет лобби и перебирает строки турниров до конца прохода.', 'lobby',
          's lobby e search next more return-merge-left return-merge-right-inner return-merge-right return-merge-next'),
        part('filter','Проверка строки','Строку можно пропустить, учесть в отчёте или использовать для наблюдения.', 'filter',
          'filter skip future scout return-merge-right-outer'),
        part('window','Подбор окна','Модуль ищет подходящее окно. Две ошибки открытия подряд завершают проход.', 'twice',
          'twice open fail alien return-merge-left-outer'),
        part('watch','Назначение наблюдения','Модуль использует общее окно или проверяет статус найденного турнира.', 'record-tour',
          'merge-before-shared shared record-tour status reg close queue add return-merge-left-inner'),
        part('result','Передача результата','Найденные наблюдения поступают в очередь или напрямую в основной цикл.', 'summary',
          'finish-pass summary caller enqueue direct activity-final-e-1 activity-final-e-2')
      ]
    },
    '04.1': {
      portals: {
        loop:'Начать опрос', read:'Принять обновление', cmd:'Разобрать команду',
        confirm:'Запросить подтверждение', yes:'Обработать ответ',
        'fold-command':'Вернуться к опросу', 'fold-response':'Следующий запрос'
      },
      parts: [
        part('start','Запуск бота','Если бот включён и токен задан, он загружает чаты, меню и запускает опрос.', 'init-bot',
          's init-bot enabled off e init monitor announce'),
        part('poll','Опрос Telegram','Бот ждёт обновления, повторяет запрос после сетевой ошибки или останавливается вместе с фермой.', 'poll',
          'loop poll network shutdown stop activity-final-e-1 fold-poll return-merge-loop fold-response fold-command'),
        part('chat','Проверка чата','Код привязывает новый чат. Команды принимаются из уже привязанного чата.', 'read',
          'read chat link reject fold-link fold-chat'),
        part('command','Обработка команды','Бот отвечает сам или передаёт управление клиентами оркестратору.', 'cmd',
          'cmd one manage manage-result response'),
        part('restart','Массовый перезапуск','После запроса бот ждёт отдельного подтверждения. Оператор может отменить действие.', 'confirm',
          'confirm yes queue all cancel fold-restart')
      ]
    },
    '14.5': {
      portals: {
        zero:'Проверить срок окна', roll:'Восстановить позиции', f:'Выплатить выигрыш',
        request:'Отправить команду', waitm:'Вернуться к ожиданию',
        'merge-before-badCmd':'Отклонить команду', budgetCheck:'Проверить бюджет'
      },
      parts: [
        part('status','Статус рынка','Статус определяет, открыть ли окно спора, отменить расчёт или проверить остаток бюджета.', 'stage',
          's stage merge-before-badCmd badCmd badEnd'),
        part('dispute','Окно спора','Нулевое окно ведёт сразу к выплате. В остальных случаях сервер ждёт проверку или команду.', 'zero',
          'zero waitm wait what due'),
        part('command','Команды администратора','Администратор может завершить окно, продлить срок или запросить откат.', 'request',
          'request operation extend'),
        part('payout','Выплата и бюджет','После выплаты рынок получает статус final. Для final и void отдельно проверяется остаток средств мейкера.', 'pay',
          'f pay budgetCheck sweep positive budget done ef'),
        part('rollback','Откат расчёта','Биржа восстанавливает позиции и предложение, проверяет баланс и ждёт повторного подтверждения.', 'restore',
          'roll restore reopen spent debt rm retry er')
      ]
    }
  };
  return {byModel};
})();
