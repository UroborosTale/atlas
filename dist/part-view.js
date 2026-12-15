// The overview uses the real transitions grouped by their endpoints.
// Positions and bend points keep the links apart in these four small graphs.
window.AtlasBreakdown = (() => {
  'use strict';
  const blueprints = {
    '02.3': {
      positions:[[170,292],[500,96],[500,292],[500,488],[830,292]],
      hints:['Страница фермы или Telegram','Режим работы и готовность лобби','Процессы и число наблюдений','Добавление и удаление клиента','Очередь задач или причина отказа'],
      icons:['controls','power','pulse','people','restart'],
      paths:{
        '01':[170,218,170,96,367,96], '02':[303,292,367,292],
        '03':[170,366,170,488,367,488], '04':[110,366,110,588,890,588,890,366],
        '14':[633,96,830,96,830,218], '34':[633,488,830,488,830,366]
      }
    },
    '03.2': {
      positions:[[170,292],[500,292],[830,292],[500,488],[500,96]],
      hints:['Готовность лобби и обход списка','Пропуск, отчёт или наблюдение','Поиск и открытие окна','Проверка статуса турнира','В очередь или в основной цикл'],
      icons:['search','filter','window','eye','send'],
      paths:{
        '01':[303,273,367,273], '04':[125,218,125,96,367,96],
        '10':[367,311,303,311], '12':[633,292,697,292], '13':[500,366,500,414],
        '20':[775,218,775,194,225,194,225,218], '23':[830,366,830,488,633,488],
        '24':[875,218,875,96,633,96], '30':[367,488,170,488,170,366]
      }
    },
    '04.1': {
      positions:[[170,206],[500,96],[830,96],[830,316],[500,316]],
      hints:['Токен, меню и уведомления','Обновления, ошибки и остановка','Привязка и проверка доступа','Ответ бота или команда ферме','Подтверждение или отмена'],
      icons:['power','pulse','chat','controls','restart'],
      paths:{
        '01':[303,172,334,172,334,96,367,96],
        '12':[633,77,697,77], '21':[697,115,633,115],
        '23':[830,170,830,242], '31':[770,242,770,206,560,206,560,170],
        '34':[697,316,633,316], '41':[440,242,440,170]
      }
    },
    '14.5': {
      positions:[[170,292],[500,96],[500,292],[830,292],[500,488]],
      hints:['Проверка статуса и причины','Срок и фоновая проверка','Завершение, продление или откат','Зачисление и возврат остатка','Позиции, баланс и новый расчёт'],
      icons:['filter','clock','controls','wallet','restart'],
      paths:{
        '01':[170,218,170,96,367,96], '03':[110,366,110,588,890,588,890,366],
        '04':[170,366,170,488,367,488], '12':[478,170,478,218], '13':[633,96,830,96,830,218],
        '20':[367,292,303,292], '21':[522,218,522,170], '23':[633,292,697,292], '24':[500,366,500,414]
      }
    }
  };
  const symbols = {
    controls:'M4 6h7m4 0h5M4 12h2m4 0h10M4 18h10m4 0h2M11 4v4h4V4zM6 10v4h4v-4zM14 16v4h4v-4z',
    power:'M12 3v9M7 5.5a8.6 8.6 0 1 0 10 0',
    pulse:'M2 12h5l3-9 4 18 3-9h5', people:'M2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 4 5',
    restart:'M3 5v6h6M3.3 10a9 9 0 1 1 .8 6',search:'M20 20l-5-5M10 17a7 7 0 1 1 0-14 7 7 0 0 1 0 14',
    filter:'M3 4h18l-7 9v6l-4 2v-8z',window:'M3 4h18v16H3zM3 9h18M6 6.5h1',
    eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 1 0 0 6',
    send:'M3 9l18-6-6 18-4-8zM21 3 11 13',chat:'M5 18a8 8 0 0 1-2-5v-2a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8v1a8 8 0 0 1-8 8H9l-5 2zM8 9h8M8 14h5',
    clock:'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M12 7v5l3 2',
    wallet:'M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7M21 13h-6v3h6',
    parts:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    model:'M8 3h8v5H8zM3 16h7v5H3zM14 16h7v5h-7zM12 8v4M6.5 16v-4h11v4',
    next:'M4 12h16M14 6l6 6-6 6',down:'M6 9l6 6 6-6'
  };
  const svg = (tag,attrs) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
    return n;
  };
  function icon(key) {
    const n = svg('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,
      'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'});
    n.append(svg('path',{d:symbols[key]}));
    return n;
  }
  function el(tag,css,text) {
    const node = document.createElement(tag);
    node.className = css;
    if (text) node.textContent = text;
    return node;
  }
  function button(label,css,fn) {
    const n = el('button',css,label);
    n.type = 'button';
    n.addEventListener('click',fn);
    return n;
  }
  function curve(points) {
    const step = (x,y) => Math.sign(y-x)*11;
    let d='M'+points.slice(0,2).join(' ');
    for(let i=2;i<points.length-2;i+=2) {
      const x=points[i], y=points[i+1];
      d+='L'+(x+step(x,points[i-2]))+' '+(y+step(y,points[i-1]))+'Q'+x+' '+y+' '+
        (x+step(x,points[i+2]))+' '+(y+step(y,points[i+3]));
    }
    const [x,y]=points.slice(-2);
    return d+'L'+(x+step(x,points.at(-4))*.45)+' '+(y+step(y,points.at(-3))*.45);
  }

  function create(model, guide, change, take) {
    const {parts} = guide;
    const plan = blueprints[model.id];
    const owner = new Map(parts.flatMap((part,i)=>part.ids.map(id=>[id,i])));
    const bar = el('div','part-bar');
    const tabs = el('div','part-tabs');
    const home = button('Обзор','part-tab part-home',()=>change('overview'));
    home.prepend(icon('parts'));
    const full = button('Полная UML','part-tab part-full',()=>change('full'));
    full.prepend(icon('model'));
    const label = el('label','part-tab part-menu');
    const picker = el('select','part-picker');
    picker.setAttribute('aria-label','Перейти к подпроцессу');
    picker.append(new Option('Подпроцессы',''));
    picker.options[0].disabled = true;
    for (const part of parts) picker.append(new Option(part.title,part.key));
    picker.addEventListener('change',()=>change(picker.value));
    const selected = el('span','part-caption');
    label.append(selected,icon('down'),picker);
    tabs.append(home,label,full);
    const start = button('Пройти с начала','part-start',()=>change(parts[0].key,true));
    start.append(icon('next'));
    const meta = el('span','part-meta');
    bar.append(tabs,start,meta);

    const overview = el('section','part-overview');
    overview.setAttribute('aria-label','Обзорная схема подпроцессов');
    const canvas = el('div','part-canvas');
    const height = model.id === '04.1' ? 412 : 610;
    canvas.style.setProperty('--part-height',height);
    const lines = svg('svg',{class:'part-lines',viewBox:'0 0 1000 '+height,preserveAspectRatio:'none','aria-hidden':'true'});
    const defs = svg('defs',{});
    for(const [name,color] of [['forward','#797fa9'],['return','#8872ca'],['active','#5546da']]) {
      const marker=svg('marker',{id:'part-'+name,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'12',markerHeight:'12',orient:'auto',markerUnits:'userSpaceOnUse'});
      marker.append(svg('path',{d:'M0 0 10 5 0 10 2.5 5Z',fill:color}));
      defs.append(marker);
    }
    lines.append(defs);
    canvas.append(lines);
    const edges = new Map();
    for(const [index,[from,to]] of model.edges.entries()) {
      const a=owner.get(from), b=owner.get(to), key=''+a+b;
      if(a===b)continue;
      if(!edges.has(key)) {
        const path=svg('path',{d:curve(plan.paths[key]),'data-link':key});
        const kind=b<a && !(model.id==='14.5' && key==='20') ? 'return' : 'forward';
        path.classList.add('part-wire',kind);
        lines.append(path);
        edges.set(key,{a,b,path,kind,indices:[]});
      }
      edges.get(key).indices.push(index);
    }
    // A single overview line can represent multiple different conditions.
    // Present all of them before following any one of the source edges.
    function showLinks(edge) {
      const dialog=el('dialog','part-dialog');
      dialog.setAttribute('aria-labelledby','part-title');
      const heading=el('div','part-heading');
      const close=button('×','part-close',()=>dialog.close());
      close.setAttribute('aria-label','Закрыть');
      const title=el('h2','',parts[edge.b].title);
      title.id='part-title';
      heading.append(el('span','','Из подпроцесса «'+parts[edge.a].title+'»'),close);
      dialog.append(heading,title);
      const note=edge.indices.length>1 ? 'Выберите переход' : 'Переход между подпроцессами';
      dialog.append(el('p','',note));
      const names = new Map(model.nodes.map(([id,,name])=>[id,name]));
      for(const index of edge.indices) {
        const [from,to,guard]=model.edges[index];
        const option=button('','part-route',()=>{
          dialog.close();
          take(index);
        });
        option.dataset.edge=index;
        const caption = guard || names.get(from);
        const dest = guide.portals[to] || names.get(to);
        const body = el('span','');
        if (caption && caption !== dest) body.append(el('small','',caption));
        body.append(el('strong','',dest));
        option.append(body,icon('next'));
        dialog.append(option);
      }
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      dialog.addEventListener('click',event=>{
        if (event.target!==dialog) return;
        const b=dialog.getBoundingClientRect();
        if(event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
      });
      overview.append(dialog);
      dialog.showModal();
    }
    const cards=[];
    const trace = index => {
      for(const {a,b,path,kind} of edges.values()) {
        const on=a===index || b===index;
        path.classList.toggle('is-lit',on);
        path.setAttribute('marker-end','url(#part-'+(on?'active':kind)+')');
      }
    };
    parts.forEach((part,i)=>{
      const [x,y]=plan.positions[i];
      const card=button('','part-card',()=>change(part.key));
      card.dataset.part=part.key;
      card.style.left=x/10+'%';
      card.style.top=100*y/height+'%';
      const glyph=el('span','part-icon');
      glyph.append(icon(plan.icons[i]));
      const kind=el('span','part-kind');
      const count=model.nodes.filter(([key,type])=>part.ids.includes(key)&&['action','decision','call'].includes(type)).length;
      const word = count===1 ? 'блок' : count<5 ? 'блока' : 'блоков';
      kind.append(glyph,el('span','',i===0?'Начало':count+' '+word),icon('next'));
      const title=el('strong','',part.title);
      const caption=el('span','part-hint',plan.hints[i]);
      const mobile=el('span','part-summary',part.summary);
      card.append(kind,title,caption,mobile);
      const unit=el('div','part-unit');
      unit.append(card);
      const destinations=[...edges.values()].filter(edge=>edge.a===i);
      if (destinations.length) {
        const links=el('div','part-out');
        for(const edge of destinations) {
          const name=model.id==='14.5' && i===2 && edge.b===0 ? 'Ошибка команды' : parts[edge.b].title;
          const link=button(name,'part-link',()=>showLinks(edge));
          link.prepend(icon('next'));
          link.setAttribute('aria-haspopup','dialog');
          link.setAttribute('aria-label','Переходы из «'+part.title+'» в «'+parts[edge.b].title+'»');
          link.dataset.link=''+i+edge.b;
          links.append(link);
        }
        unit.append(links);
      }
      card.setAttribute('aria-label','Открыть подпроцесс «'+part.title+'». '+part.summary);
      card.title=part.summary;
      card.addEventListener('focus',()=>trace(i));
      card.addEventListener('pointerenter',()=>trace(i));
      card.addEventListener('blur',()=>trace());
      card.addEventListener('pointerleave',()=>trace());
      cards.push(card);
      canvas.append(unit);
    });
    trace();
    const hits=svg('svg',{class:'part-lines part-hits',viewBox:'0 0 1000 '+height,preserveAspectRatio:'none'});
    for (const [key,edge] of edges) {
      const {path,a,b,kind}=edge;
      const label=parts[a].title+' → '+parts[b].title;
      const hit=svg('path',{class:'part-hit',d:path.getAttribute('d'),role:'button',tabindex:'0',
        'data-link':key,'aria-haspopup':'dialog','aria-label':'Посмотреть переходы. '+label});
      const caption=svg('title',{});
      caption.textContent=label;
      hit.append(caption);
      const enter=()=>{
        path.classList.add('is-lit');
        path.setAttribute('marker-end','url(#part-active)');
        for (const i of [a,b]) cards[i].classList.add('linked');
      };
      const leave=()=>{
        path.classList.remove('is-lit');
        path.setAttribute('marker-end','url(#part-'+kind+')');
        for (const i of [a,b]) cards[i].classList.remove('linked');
      };
      hit.addEventListener('click',()=>showLinks(edge));
      hit.addEventListener('keydown',event=>{
        if (event.key==='Enter'||event.key===' ') {
          event.preventDefault();
          showLinks(edge);
        }
      });
      for(const event of ['pointerenter','focus']) hit.addEventListener(event,enter);
      for(const event of ['pointerleave','blur']) hit.addEventListener(event,leave);
      hits.append(hit);
    }
    canvas.append(hits);
    const foot=el('div','part-legend');
    foot.append(el('span','part-forward','Переход'));
    if([...edges.values()].some(e=>e.kind==='return'))foot.append(el('span','part-return','Возврат'));
    foot.append(el('span','part-tip','Блок открывает схему, стрелка показывает переходы'));
    overview.append(canvas,foot);
    return {
      bar,overview,
      focus(id) {
        const card=cards[owner.get(id)];
        card?.focus({preventScroll:true});
        if (card && !lines.clientWidth) card.scrollIntoView({block:'nearest'});
      },
      update(mode,id) {
        const part = parts.find(p=>p.key===mode);
        const show=mode==='overview';
        overview.hidden=!show;
        home.setAttribute('aria-pressed',String(show));
        full.setAttribute('aria-pressed',String(mode==='full'));
        label.classList.toggle('is-current',!!part);
        selected.textContent=part?.title || 'Подпроцессы';
        picker.value=part?.key||'';
        meta.hidden=show;
        meta.textContent=part ? 'Подпроцесс '+(parts.indexOf(part)+1)+' из '+parts.length : 'Все блоки модели';
        start.hidden=!show;
        cards.forEach((card,i)=>card.classList.toggle('is-current',owner.get(id)===i));
      }
    };
  }
  return {create,blueprints};
})();
