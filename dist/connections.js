'use strict';

// This view shares the underlying process registry with the map. Moving the
// centre never changes the map camera or creates synthetic connections.
const AtlasConnections = (() => {
  const edgeNames = { call:'Вызов', data:'Данные', sequence:'Следующий шаг', dependency:'Зависимость' };
  const svgNS = 'http://www.w3.org/2000/svg';

  // The central card sticks to the viewport while long lists scroll. Keep
  // each connector attached to both cards, including the last item in a list.
  function connect(diagram, main) {
    const canvas = document.createElementNS(svgNS,'svg');
    canvas.setAttribute('class','link-bridges');
    canvas.setAttribute('aria-hidden','true');
    diagram.prepend(canvas);
    const links = [...diagram.querySelectorAll('.link-peer')].map(peer => {
      const path = document.createElementNS(svgNS,'path');
      canvas.append(path);
      for (const event of ['pointerenter','focusin']) peer.addEventListener(event,()=>path.classList.add('is-lit'));
      for (const event of ['pointerleave','focusout']) peer.addEventListener(event,()=>path.classList.remove('is-lit'));
      return {peer,path,incoming:peer.parentNode.classList.contains('incoming')};
    });
    const count = links.filter(link=>link.incoming).length;
    let update;
    function draw() {
      update = null;
      if (!diagram.isConnected) {
        observer.disconnect();
        window.removeEventListener('scroll',schedule);
        return;
      }
      if (!canvas.clientWidth) return;
      const frame = canvas.getBoundingClientRect(), box = main.getBoundingClientRect();
      links.forEach(({peer,path,incoming},i)=>{
        const side = peer.getBoundingClientRect();
        const index = incoming ? i : i-count;
        const total = incoming ? count : links.length-count;
        const at = (index+1)/(total+1);
        const centerY = box.y + box.height*at - frame.y;
        const peerY = side.y + side.height/2 - frame.y;
        const x = (incoming ? side.right : box.right) - frame.x;
        const end = (incoming ? box.left : side.left) - frame.x - 6;
        const y = incoming ? peerY : centerY, tip = incoming ? centerY : peerY;
        // Reverse the order of the vertical runs when the target is lower,
        // so that long paths never cross or coincide on crowded diagrams.
        const direction = Math.sign(tip-y);
        const slot = (index+.5)/total;
        const mid = x+6+(end-x-20)*(direction>0 ? 1-slot : slot);
        const r = Math.min(7,Math.abs(y-tip)/2);
        const curve = `H${mid-r} Q${mid} ${y} ${mid} ${y+r*direction} V${tip-r*direction} Q${mid} ${tip} ${mid+r} ${tip}`;
        path.setAttribute('d',`M${x} ${y} ${curve} H${end} m-6 -5 l6 5 -6 5`);
      });
    }
    const schedule = () => { update ??= requestAnimationFrame(draw); };
    const observer = new ResizeObserver(schedule);
    for (const node of [diagram, main, ...links.map(link=>link.peer)]) observer.observe(node);
    window.addEventListener('scroll',schedule,{passive:true});
    schedule();
  }

  function label(item) {
    const tag = element('span','link-section',index.section.get(item.sectionId).title);
    const [tint,ink] = AtlasMap.color(item.sectionId);
    tag.style.setProperty('--swatch', tint);
    tag.style.setProperty('--ink', ink);
    tag.prepend(AtlasMap.icon(item.sectionId));
    return tag;
  }

  function picker(current, explore) {
    const field = element('label','link-picker');
    const select = element('select');
    select.id = 'connections-process';
    for (const section of sections) {
      if (!section.processIds.length) continue;
      const group = element('optgroup');
      group.label = section.title;
      for (const id of section.processIds) group.append(new Option(index.process.get(id).title,id));
      select.append(group);
    }
    select.value = current.id;
    select.addEventListener('change',()=>explore(select.value));
    field.append(element('span','','Процесс в центре'),select);
    return field;
  }

  function column(current, incoming, explore) {
    const side = incoming ? 'incoming' : 'outgoing';
    const column = element('section','link-column ' + side);
    const grouped = new Map();
    let count = 0;
    for (const edge of relations) {
      if ((incoming ? edge.to : edge.from) !== current.id) continue;
      count++;
      const id = incoming ? edge.from : edge.to;
      if (!grouped.has(id)) grouped.set(id,[]);
      grouped.get(id).push(edge);
    }
    const heading = element('h3','', incoming ? 'Входящие связи' : 'Исходящие связи');
    heading.append(element('span','link-total',String(count)));
    column.append(heading);
    if (!grouped.size) {
      column.append(element('p','link-empty', incoming ? 'Входящих связей в реестре нет.' : 'Исходящих связей в реестре нет.'));
    }
    for (const [id, edges] of grouped) {
      const item = index.process.get(id);
      const shell = element('article','link-peer');
      const select = control('',()=>explore(id),'link-select');
      select.setAttribute('aria-label','Показать связи процесса «' + item.title + '»');
      const title = element('strong','',item.title);
      title.append(portal.icon('next'));
      select.append(label(item),title);
      shell.append(select);
      for (const edge of edges) {
        const description = element('div','link-description');
        description.append(element('p','',edge.label));
        const source = element('div','link-source');
        source.append(element('span','',edgeNames[edge.type] || edge.type),
          anchor('model',edge.modelId,'BPMN ' + edge.modelId));
        description.append(source);
        shell.append(description);
      }
      const arrow = element('span','link-arrow');
      arrow.append(portal.icon('right'));
      shell.append(arrow);
      column.append(shell);
    }
    return column;
  }

  function render(root, current, {explore}) {
    const center = element('div','link-center');
    const main = element('article','link-main');
    const title = element('h2','',current.title);
    title.tabIndex = -1;
    const actions = element('div','actions');
    actions.append(anchor('process',current.id,'Открыть процесс',{className:'button primary'}),
      anchor('atlas',null,'К разделу на карте',{section:current.sectionId,className:'button secondary'}));
    main.append(label(current), title, element('p','',current.goal), actions);
    center.append(main);
    const diagram = element('div','link-diagram');
    diagram.append(column(current,true,explore),center,column(current,false,explore));
    root.replaceChildren(picker(current,explore),diagram);
    connect(diagram,main);
  }
  return {render};
})();
