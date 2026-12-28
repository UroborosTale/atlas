'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const assign = require('./uml-responsibilities.cjs');
const layout = require('./layout-uml-swimlanes.cjs');
const {render, drawNode} = require('./render-uml-swimlanes.cjs');
const {xml, textLines} = require('./uml-svg.cjs');

const dist = path.resolve(__dirname, '../dist');
const folder = path.join(dist, 'diagrams/parts');
global.window = {};
require(path.join(dist, 'catalog.js'));
require(path.join(dist, 'registry.js'));
require(path.join(dist, 'parts.js'));

function drawPortal({id, x, y, w, h, role, lines, label}, target) {
  const cx = x+w/2, cy = y+h/2;
  const heading = cy-lines.length*9-3;
  const section = target.title === label ? 'Открыть раздел' : target.title;
  return '<g data-node="' + xml(id) + '" data-portal="' + xml(target.key) + '" data-responsibility="' + xml(role) + '">' +
    '<title>' + xml(section + ' → ' + label) + '</title>' +
    '<rect class="portal" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
      '" rx="15" fill="#eef6ff" stroke="#77a9eb" stroke-width="1.6"/>' +
    '<path d="M' + (x+w-34) + ' ' + heading + 'h13m-5-5 5 5-5 5" fill="none" stroke="#225ca9" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<text class="actor" x="' + (cx-8) + '" y="' + (heading-2) + '" style="fill:#225ca9" dominant-baseline="central">' + xml(section) + '</text>' +
    textLines(lines,cx,cy+11,18,'node-label') + '</g>';
}

// A merge may have all its incoming branches on other sheets. Indicate the
// entry above that diamond without inventing a second UML start symbol.
function entryLabel(node, incoming, isReturn, edges) {
  const sources = [...new Set(incoming.map(part => part.title))];
  const cy = node.y+node.h/2-2;
  const positions = [[node.x+node.w/2,node.y-18],[node.x+node.w+36,cy],[node.x-36,cy]];
  const [x,y] = positions.find(([cx,cy]) => !edges.some(({points}) =>
    points.slice(1).some((b,i) => {
      const a = points[i];
      return Math.min(a.x,b.x) < cx+30 && Math.max(a.x,b.x) > cx-30 &&
        Math.min(a.y,b.y) < cy+12 && Math.max(a.y,b.y) > cy-12;
    }))) || positions[0];
  return '<text class="actor" x="' + x + '" y="' + y +
    '" dominant-baseline="central"><title>' + xml(sources.join(' · ')) + '</title>' +
    (isReturn ? 'Возврат' : 'Вход') + '</text>';
}

// Break ties in the horizontal ordering of siblings. Keep the SVG itself in
// catalogue order so both modes have identical block and transition IDs.
const orderHints = {
  '01.1-events':['wait','event'],
  '01.1-events-lanes':['wait','event'],
  '09.1-changes-lanes':['loop','skip'],
  '10.1-connection-lanes':['s','connected'],
  '14.2-source':['s','botOrder'],
  '00.3-halt':['paper','cancel'],
  '02.2-state':['off','recover'],
  '02.2-startup':['ok','pending'],
  '06-tournaments-lanes':['commit','save-tour'],
  '07-cycle-lanes':['cycle','collect'],
  '03.2-watch': ['record-tour','merge-before-shared'],
  '03.2-window-lanes': ['record-tour','fail'],
  '04.1-command': ['manage','one'],
  '04.1-poll': ['read','poll'],
  '04.1-poll-lanes': ['poll','loop']
};
// Keep the three shared outcomes between the gateways. Each outcome is
// reached from above during trading and from below during a pause.
function trading(sub, lanes, compact) {
  const box = layout(sub, lanes, compact);
  const nodes = Object.fromEntries(box.nodes.map(n => [n.id,n]));
  const links = new Map(box.edges.map(e => [e.from+'>'+e.to,e]));
  function place(id,x,y) {
    const n = nodes[id];
    n.x = x - n.w/2;
    n.y = y - n.h/2;
  }
  function route(id,points,label) {
    const e = links.get(id);
    e.points = points.map(([x,y])=>({x,y}));
    if (e.labelRect) {
      e.labelRect.x = label[0] - e.labelRect.w/2;
      e.labelRect.y = label[1] - e.labelRect.h/2;
    }
  }
  const x = compact ? 784 : 1112, top = compact ? 360 : 176;
  const mid = top+320, bottom = top+640;
  const {open,quotes,openEvent,pauseEvent,paused} = nodes;
  place('open',compact?x:224,compact?72:top);
  place('quotes',compact?x:532,compact?204:top);
  place('openEvent',x,top);
  place('paused',224,mid);
  place('pauseEvent',x,bottom);
  box.width = x+440;
  box.height = bottom+196;
  if (!compact) {
    box.lanes = [[open,32,356],[quotes,388,288],[openEvent,676,844]]
      .map(([n,l,w])=>({label:n.role,x:l,width:w,y:16,height:box.height-48}));
    route('open>quotes',[[open.x+open.w,top],[quotes.x,top]]);
    route('quotes>openEvent',[[quotes.x+quotes.w,top],[openEvent.x,top]]);
  } else {
    route('open>quotes',[[x,open.y+open.h],[x,quotes.y]]);
    route('quotes>openEvent',[[x,quotes.y+quotes.h],[x,openEvent.y]]);
  }
  const start = compact ? [openEvent.x,top] : [x-3*openEvent.w/8,top+openEvent.h/8];
  const bend = compact ? [] : [[start[0],top+88]];
  const y = compact ? top : top+88;
  route('openEvent>paused',[start,...bend,[224,y],[224,paused.y]],[520,y]);
  route('paused>pauseEvent',[[224,paused.y+paused.h],[224,bottom],[pauseEvent.x,bottom]]);
  const returnY = bottom+116, entry = open.y+open.h/2;
  route('pauseEvent>open',[[x,pauseEvent.y+pauseEvent.h],[x,returnY],[56,returnY],[56,entry],[open.x,entry]],[520,returnY]);
  for (const [id,i] of [['closed',-1],['resolve',0],['void',1]]) {
    const col = x+i*280;
    place(id,col,mid);
    for (const [hub,cy,dir] of [[openEvent,top,1],[pauseEvent,bottom,-1]]) {
      const points = [[x+i*hub.w/4,cy+dir*hub.h*(i?0.25:0.5)]];
      if (i) points.push([points[0][0],cy+dir*128],[col,cy+dir*128]);
      points.push([col,mid-dir*nodes[id].h/2]);
      route(hub.id+'>'+id,points,[col,cy+dir*200]);
    }
  }
  return box;
}

function place(sub, lanes, compact) {
  if (sub.id === '14.S1-trading') return trading(sub, lanes, compact);
  const hint = orderHints[sub.id + (compact ? '' : '-lanes')];
  if (!compact && sub.id === '04.1-restart') {
    // Keep cancellation on the bot's side of the response from the orchestrator.
    const box = layout(sub, lanes, compact);
    const cancel = box.nodes.find(n=>n.id==='cancel');
    const merge = box.nodes.find(n=>n.id==='fold-restart');
    const exit = box.edges.find(e=>e.from==='cancel' && e.to==='fold-restart');
    const x = cancel.x-12, y = cancel.y+cancel.h/2;
    const port = merge.x+merge.w/4, turn = merge.y-24;
    exit.points = [{x:cancel.x,y},{x,y},{x,y:turn},{x:port,y:turn},{x:port,y:merge.y+merge.h/4}];
    return box;
  }
  if (compact && sub.id === '18.1-roles') {
    // At the common finish, route the nearer branch to the top of the
    // diamond and the outer one to its right edge.
    const box = layout(sub, lanes, compact);
    const path = id => box.edges.find(e=>e.from===id && e.to==='m2').points;
    const worker = path('k'), idle = path('idle');
    const side = worker.at(-1), top = idle.at(-1), turn = idle[1].y;
    worker.splice(2,worker.length-2,{x:worker[1].x,y:turn},{x:top.x,y:turn},top);
    idle.splice(1,idle.length-1,{x:idle[0].x,y:side.y},side);
    return box;
  }
  if (!hint) return layout(sub, lanes, compact);
  const nodes = sub.nodes.slice();
  const [a,b] = hint.map(id=>nodes.findIndex(([key])=>key===id));
  if (a<0 || b<0) return layout(sub, lanes, compact);
  [nodes[a],nodes[b]] = [nodes[b],nodes[a]];
  const box = layout({...sub,nodes}, lanes, compact);
  [box.nodes[a],box.nodes[b]] = [box.nodes[b],box.nodes[a]];
  return box;
}

// Each transition belongs to the part containing its source, including
// transitions that leave the part. Keep the parent indices for the reader.
function fragment(model, part, owner, roles, labels) {
  const local = new Set(part.visible);
  const nodes = model.nodes.filter(([id]) => local.has(id));
  const edges = [], edgeIds = [];
  const portals = new Map(), lanes = new Map(roles);
  for (const [i, edge] of model.edges.entries()) {
    const [from, to] = edge;
    if (!local.has(from)) continue;
    edges.push(edge);
    edgeIds.push(i);
    if (local.has(to) || portals.has(to)) continue;
    const target = owner.get(to);
    assert.ok(target, model.id + ': нет части для ' + to);
    portals.set(to, target);
    nodes.push([to, 'portal', labels[to] || target.title]);
    // The card marks an exit, not an additional action or responsibility.
    lanes.set(to, roles.get(from));
  }
  const sub = {id:model.id+'-'+part.key, title:part.title, nodes, edges};
  const entrances = new Map();
  for (const [id,type] of nodes) {
    if (type !== 'merge' || edges.some(([,to])=>to===id)) continue;
    entrances.set(id, model.edges.filter(([,to])=>to===id).map(([from])=>owner.get(from)));
  }
  return compact => {
    const box = place(sub, lanes, compact);
    const returns = nodes.some(([,type])=>type==='start') || box.edges.some(edge=>edge.back);
    return render(sub, box, {
      edgeIds,
      paintNode(node) {
        if (portals.has(node.id)) return drawPortal(node, portals.get(node.id));
        const incoming = entrances.get(node.id);
        const label = incoming ? entryLabel(node, incoming, returns, box.edges) : '';
        return label + drawNode(node);
      }
    });
  };
}

const checkOnly = process.argv.includes('--check');
const mismatches = [];
const models = new Map(window.ATLAS_DATA.models.map(model => [model.id,model]));
let total = 0;
for (const [id, {parts, portals = {}}] of Object.entries(window.AtlasParts.byModel)) {
  const model = models.get(id);
  const roles = assign(model);
  const owner = new Map();
  for (const part of parts) {
    for (const node of part.ids) {
      assert.ok(roles.has(node) && !owner.has(node), id + ': неизвестный или повторный блок ' + node);
      owner.set(node, part);
    }
  }
  assert.equal(owner.size, model.nodes.length, id + ': неполное разбиение на части');
  for (const part of parts) {
    const draw = fragment(model, part, owner, roles, portals);
    for (const compact of [true,false]) {
      const file = path.join(folder, id + '-' + part.key + (compact ? '' : '-lanes') + '.svg');
      assert.equal(path.dirname(file),folder);
      const result = draw(compact);
      if (checkOnly) {
        if (!fs.existsSync(file) || fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n') !== result) mismatches.push(file);
      } else {
        fs.mkdirSync(folder,{recursive:true});
        fs.writeFileSync(file,result,'utf8');
      }
      total++;
    }
  }
}
if (mismatches.length) throw Error('Расхождение UML-схем подпроцессов: ' + mismatches.join(', '));
console.log(JSON.stringify({parts:total/2,diagrams:total,mode:checkOnly?'check':'write'}));
