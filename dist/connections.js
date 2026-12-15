'use strict';

// This view shares the underlying process registry with the map. Moving the
// centre never changes the map camera or creates synthetic connections.
const AtlasConnections = (() => {
  const edgeNames = { call:'Вызов', data:'Данные', sequence:'Следующий шаг', dependency:'Зависимость' };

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
    for (const edge of relations) {
      if ((incoming ? edge.to : edge.from) !== current.id) continue;
      const id = incoming ? edge.from : edge.to;
      if (!grouped.has(id)) grouped.set(id,[]);
      grouped.get(id).push(edge);
    }
    const heading = element('h3','', incoming ? 'Входящие связи' : 'Исходящие связи');
    heading.append(element('span','link-total',String(grouped.size)));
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
          anchor('model',edge.modelId,'UML ' + edge.modelId));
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
  }
  return {render};
})();
