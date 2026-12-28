// Expand the two state machines into role-based processes. Each original
// transition stays traceable as an ordered path in the process diagram.
window.AtlasLifecycle = (() => {
  'use strict';
  const exchange = 'Биржа';
  const server = 'Сервер маркетов';

  function process(id, nodes, routes, extra = [], lifecycleNote) {
    const source = window.PROCESS_CATALOG.models.find(model=>model.id===id);
    const edges = [];
    function step(from, to, guard) {
      const prior = edges.findIndex(e=>e[0]===from && e[1]===to && e[2]===guard);
      if (prior>=0) return prior;
      return edges.push(guard ? [from,to,guard] : [from,to])-1;
    }
    const sourcePaths = source.edges.map(([from,to,guard])=>{
      // The asterisk marks the point of choice. Keep the source condition
      // verbatim on that sequence flow, including on loop-back branches.
      const path = routes[from+'>'+to];
      if (!path) throw Error(id+': no BPMN path for '+from+' → '+to);
      const via = path.split(' ');
      if (via[0]!==from || via.at(-1)!==to || via.includes('*')!==Boolean(guard)) {
        throw Error(id+': invalid BPMN path '+path);
      }
      const position = via.indexOf('*');
      if (position>=0) via.splice(position,1);
      return via.slice(1).map((next,i)=>step(via[i],next,position===i+1 ? guard : undefined));
    });
    for (const edge of extra) step(...edge);
    return {nodes,edges,sourcePaths,lifecycleNote};
  }

  return {
    '14.S1':process('14.S1',[
      ['i','start','',exchange],
      ['draft','action','Создать черновик рынка (draft)',exchange],
      ['draftEvent','decision','Как обработать черновик?',server],
      ['delete','action','Удалить черновик',exchange],
      ['open','action','Открыть торги (open)',exchange],
      ['quotes','call','Обновить котировки рынка (13)', 'Маркет-мейкер'],
      ['openEvent','decision','Что произошло во время торгов?',server],
      ['paused','action','Приостановить торги (suspended)',exchange],
      ['pauseEvent','decision','Что произошло во время паузы?',server],
      ['closed','action','Закрыть торги (closed)',exchange],
      ['closeEvent','decision','Что произошло после закрытия?',server],
      ['resolve','action','Снять заявки, рассчитать ожидающие выплаты и установить срок спора',exchange],
      ['pending','action','Ожидать команду или проверку срока (resolved)',server],
      ['windowEvent','decision','Как изменилось окно спора?',server],
      ['extend','action','Сдвинуть срок окна спора',exchange],
      ['paid','action','Сделать выплаты доступными (final)',exchange],
      ['paidEvent','decision','Получена команда отката?',server],
      ['rollback','action','Отменить проводки и восстановить позиции',exchange],
      ['void','action','Отменить сделки и вернуть ставки с комиссией (void)',exchange],
      ['f','end','',exchange],
      ['finishPaid','end','',server]
    ],{
      'i>draft':'i draft',
      'draft>f':'draft draftEvent * delete f',
      'draft>open':'draft draftEvent * open',
      'draft>paused':'draft draftEvent * paused',
      'draft>closed':'draft draftEvent * closed',
      'draft>void':'draft draftEvent * void',
      'open>paused':'open quotes openEvent * paused',
      'open>closed':'open quotes openEvent * closed',
      'open>pending':'open quotes openEvent * resolve pending',
      'open>void':'open quotes openEvent * void',
      'paused>open':'paused pauseEvent * open',
      'paused>closed':'paused pauseEvent * closed',
      'paused>pending':'paused pauseEvent * resolve pending',
      'paused>void':'paused pauseEvent * void',
      'closed>open':'closed closeEvent * open',
      'closed>paused':'closed closeEvent * paused',
      'closed>pending':'closed closeEvent * resolve pending',
      'closed>void':'closed closeEvent * void',
      'pending>pending':'pending windowEvent * extend pending',
      'pending>paid':'pending windowEvent * paid',
      'pending>closed':'pending windowEvent * rollback closed',
      'paid>closed':'paid paidEvent * rollback closed',
      'void>f':'void f'
    },[
      // No rollback is mandatory. A state can persist indefinitely, whereas
      // the process also needs an ordinary completion for a settled market.
      ['paidEvent','finishPaid','Окончание обработки']
    ],'В статусе final завершается текущая обработка выплаты. Позже администратор по-прежнему может запросить откат с указанием причины.'),
    '14.S2':process('14.S2',[
      ['i','start','',server],
      ['receive','action','Принять заявку из API или админки',server],
      ['checks','action','Проверить параметры заявки, рынок, счёт и резервы',exchange],
      ['validation','decision','Проверки пройдены?',exchange],
      ['rejected','action','Отклонить заявку и вернуть причину',exchange],
      ['reserve','action','Зарезервировать активы и зарегистрировать заявку',exchange],
      ['matching','action','Свести заявки по цене и времени',exchange],
      ['remaining','decision','Что осталось после сведения?',exchange],
      ['resting','action','Оставить остаток в книге (open)',exchange],
      ['bookEvent','decision','Что произошло с остатком?',exchange],
      ['update','action','Обновить объём остатка',exchange],
      ['filled','action','Завершить исполнение и вернуть излишек резерва (filled)',exchange],
      ['cancelled','action','Снять остаток и освободить резерв (cancelled)',exchange],
      ['f','end','',exchange]
    ],{
      'i>validation':'i receive checks validation',
      'validation>rejected':'validation * rejected',
      'validation>matching':'validation * reserve matching',
      'rejected>f':'rejected f',
      'matching>remaining':'matching * remaining',
      'remaining>filled':'remaining * filled',
      'remaining>resting':'remaining * resting',
      'remaining>cancelled':'remaining * cancelled',
      'resting>resting':'resting bookEvent * update resting',
      'resting>filled':'resting bookEvent * filled',
      'resting>cancelled':'resting bookEvent * cancelled',
      'filled>f':'filled f',
      'cancelled>f':'cancelled f'
    })
  };
})();
