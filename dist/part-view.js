// The overview uses the real transitions grouped by their endpoints.
// Shared layouts keep branch and return arrows apart.
window.AtlasBreakdown = (() => {
  'use strict';
// Reuse routes for matching graphs. A key combines the source and target
  // card indices, so a return has its own hit area and arrowhead.
  const row = {
    height:262, positions:[[170,131],[500,131],[830,131]],
    paths:{'01':[303,131,367,131], '12':[633,131,697,131]}
  };
  const branch = {
    height:412, positions:[[310,206],[690,96],[690,316]],
    paths:{'01':[310,132,310,96,557,96], '02':[310,280,310,316,557,316]}
  };
  const square = {
    height:412, positions:[[310,96],[690,96],[690,316],[310,316]],
    paths:{'01':[443,96,557,96], '12':[690,170,690,242], '23':[557,316,443,316]}
  };
  const choice = {
    height:412, positions:[[170,206],[500,96],[500,316],[830,206]],
    paths:{
      '01':[170,132,170,96,367,96], '02':[170,280,170,316,367,316],
      '13':[633,96,830,96,830,132], '23':[633,316,830,316,830,280]
    }
  };
  const split = {
    height:412, positions:[[170,206],[500,206],[830,96],[830,316]],
    paths:{'01':[303,206,367,206], '12':[500,132,500,96,697,96], '13':[500,280,500,316,697,316]}
  };
  const side = {
    height:412, positions:[[170,206],[500,96],[500,316],[830,316]],
    paths:{'01':choice.paths['01'], '02':choice.paths['02'], '23':[633,316,697,316]}
  };
  const sequence = {
    height:412, positions:[[170,96],[500,96],[170,316],[500,316],[830,316]],
    paths:{'01':[303,78,367,78], '10':[367,114,303,114], '02':[170,170,170,242],
      '23':[303,316,367,316], '34':[633,316,697,316]}
  };
  const extend = (plan,paths) => ({...plan,paths:{...plan.paths,...paths}});
  const direct = extend(row,{'02':[170,57,170,22,830,22,830,57]});
  const linkedChoice = extend(choice,{'12':[500,170,500,242]});
  const cycle = extend(square,{'23':[557,297,443,297], '32':[443,335,557,335]});
  const loop = extend(square,{'03':[286,170,286,242], '30':[334,242,334,170], '13':[630,170,630,206,388,206,388,242]});
  const blueprints = {
    '00.2':extend(sequence,{'12':[500,170,500,206,235,206,235,242]}),
    '00.3':extend(square,{'03':[310,170,310,242], '13':loop.paths['13']}),
    '01.1':cycle,
    '01.2':direct,
    '02.1':cycle,
    '02.2':extend(direct,{'01':[303,112,367,112], '10':[367,150,303,150]}),
    '03.0':linkedChoice,
    '03.1':extend(sequence,{'34':[633,297,697,297], '43':[697,335,633,335]}),
    '03.3':split,
    '03.4':row,
    '05':branch,
    '06':extend(row,{'12':[633,112,697,112], '21':[697,150,633,150]}),
    '07':{
      height:412, positions:[[170,96],[500,96],[830,96],[830,316],[500,316]],
      paths:{'01':[303,96,367,96], '12':[633,96,697,96], '23':[830,170,830,242], '34':[697,316,633,316]}
    },
    '08':{
      positions:[[170,292],[500,96],[500,292],[500,488],[830,292]],
      paths:{'01':[170,218,170,96,367,96], '02':[303,292,367,292], '03':[170,366,170,488,367,488],
        '14':[633,96,830,96,830,218], '24':[633,292,697,292], '34':[633,488,830,488,830,366]}
    },
    '09.1':extend(split,{'23':[830,170,830,242], '31':[697,364,442,364,442,280]}),
    '09.2':extend(side,{'12':[500,170,500,242]}),
    '10.1':square,
    '10.2':{
      positions:[[170,292],[500,292],[500,115],[500,488],[830,292]],
      paths:{'01':[303,292,367,292], '03':[170,366,170,488,367,488], '04':[170,218,170,19,830,19,830,218],
        '12':[500,218,500,189], '13':[500,366,500,414], '14':[633,292,697,292], '34':[633,488,830,488,830,366]}
    },
    '11.1':square,
    '11.2':loop,
    '12.1':extend(split,{'21':[697,48,442,48,442,132]}),
    '13.1':loop,
    '13.2':side,
    '14.1':row,
    '14.2':square,
    '14.3':extend(choice,{'03':[303,206,697,206]}),
    '14.4':{
      height:500, positions:[[170,250],[500,250],[830,140],[830,360]],
      paths:{'01':[303,250,367,250], '02':[170,176,170,30,830,30,830,66],
        '03':[170,324,170,470,830,470,830,434], '12':[500,176,500,140,697,140],
        '13':[560,324,560,341,697,341], '31':[697,389,460,389,460,324]}
    },
    // Shared exits run into the centre. Reopening and rollback have their
    // own return paths alongside the forward connections.
    '14.S1':{
      height:600, positions:[[160,300],[544,96],[544,504],[840,300],[467,300]],
      paths:{
        '01':[160,226,160,96,411,96], '02':[160,374,160,504,411,504], '04':[293,300,334,300],
        '12':[624,170,624,430], '21':[654,430,654,170],
        '14':[467,170,467,226], '24':[467,430,467,374],
        '13':[677,96,840,96,840,226], '23':[677,480,810,480,810,374], '32':[870,374,870,528,677,528]
      }
    },
    '14.6':choice,
    '15.1':row,
    '15.2':branch,
    '15.3':side,
    '16.1':extend(side,{'23':[633,297,697,297], '32':[697,335,633,335]}),
    '16.2':row,
    '17.1':side,
    '18.1':side,
    '19.1':linkedChoice,
    '19.2':square,
    '20.1':{
      height:412, positions:[[170,96],[500,96],[830,96],[170,316],[830,316]],
      paths:{'01':[303,96,367,96], '03':[170,170,170,242], '04':[235,170,235,206,765,206,765,242],
        '12':[633,96,697,96], '24':[830,170,830,242]}
    },
    '21.3':{
      height:584, positions:[[310,292],[690,96],[690,292],[690,488]],
      paths:{
        '01':[310,218,310,96,557,96], '02':[443,292,557,292], '03':[310,366,310,488,557,488]
      }
    },
    '02.3': {
      positions:[[170,292],[500,96],[500,292],[500,488],[830,292]],
      paths:{
        '01':[170,218,170,96,367,96], '02':[303,292,367,292],
        '03':[170,366,170,488,367,488], '04':[110,366,110,588,890,588,890,366],
        '14':[633,96,830,96,830,218], '34':[633,488,830,488,830,366]
      }
    },
    '03.2': {
      positions:[[170,292],[500,292],[830,292],[500,488],[500,96]],
      paths:{
        '01':[303,273,367,273], '04':[125,218,125,96,367,96],
        '10':[367,311,303,311], '12':[633,292,697,292], '13':[500,366,500,414],
        '20':[775,218,775,194,225,194,225,218], '23':[830,366,830,488,633,488],
        '24':[875,218,875,96,633,96], '30':[367,488,170,488,170,366]
      }
    },
    '04.1': {
      height:412,
      positions:[[170,206],[500,96],[830,96],[830,316],[500,316]],
      paths:{
        '01':[303,172,334,172,334,96,367,96],
        '12':[633,77,697,77], '21':[697,115,633,115],
        '23':[830,170,830,242], '31':[770,242,770,206,560,206,560,170],
        '34':[697,316,633,316], '41':[440,242,440,170]
      }
    },
    '14.5': {
      positions:[[170,292],[500,96],[500,292],[830,292],[500,488]],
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
    const full = button('Вся схема','part-tab part-full',()=>change('full'));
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
    const height = plan.height || 610;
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
      if(parts[a].visible.includes(to))continue;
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
      const sources = new Set(edge.indices.map(index=>model.edges[index][0]));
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
        if (sources.size > 1 && guide.origins?.[from]) body.append(el('span','part-origin',guide.origins[from]));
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
      glyph.dataset.icon=part.icon;
      glyph.append(icon(part.icon));
      const kind=el('span','part-kind');
      const count=model.nodes.filter(([key,type])=>part.ids.includes(key)&&['action','decision','call'].includes(type)).length;
      const word = count===1 ? 'блок' : count<5 ? 'блока' : 'блоков';
      const status = part.statuses?.join(' / ');
      const tag = status ? (i===0 ? 'Начало · ' : '') + status : (i===0 ? 'Начало' : count+' '+word);
      kind.append(glyph,el('span','',tag),icon('next'));
      const title=el('strong','',part.title);
      const caption=el('span','part-hint',part.hint);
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
      card.setAttribute('aria-label','Открыть подпроцесс «'+part.title+'». '+(status ? tag+'. ' : '')+part.summary);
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
      focus(selectedPart) {
        const card=cards[parts.indexOf(selectedPart)];
        card?.focus({preventScroll:true});
        if (card && !lines.clientWidth) card.scrollIntoView({block:'nearest'});
      },
      update(mode,selectedPart) {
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
        cards.forEach((card,i)=>card.classList.toggle('is-current',parts[i]===selectedPart));
      }
    };
  }
  return {create,blueprints,symbols};
})();
