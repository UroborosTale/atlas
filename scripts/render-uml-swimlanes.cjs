'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const assign = require('./uml-responsibilities.cjs');
const layout = require('./layout-uml-swimlanes.cjs');

const dist = path.resolve(__dirname, '../dist');

const { drawEdge, drawGuard, marker, textLines, xml, sty } = require('./uml-svg.cjs');
const { element, laneName } = require('./bpmn-types.cjs');

// Sequence flows in a single pool are solid, even when they return to a
// previous task. Use a second colour for those iterations.
const style = sty + `
.flow{stroke:#646f8d;stroke-width:1.9}
.halo{stroke:#fafbff}
.back{stroke:#7260bc;stroke-dasharray:none}
.action{fill:#fff;stroke:#8795c5;stroke-width:1.7}
.call{fill:#edfbf8;stroke:#178572;stroke-width:3}
.decision,.merge{fill:#fff7e6;stroke:#c58323;stroke-width:1.8}
.lane-label{font-size:15px;fill:#253153;font-weight:650}
.node-label{font-weight:550}
`;

function breakLines(text, limit) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && line.length + word.length + 1 > limit) {
      lines.push(line);
      line = word;
    } else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  return lines;
}

function drawLane(lane, headerHeight, index) {
  const { x, y, width, height, label } = lane;
  const neutral = label==='Управление потоком';
  const lines = breakLines(laneName(label), Math.max(12, Math.floor((width - 54) / 9)));
  const palette = [
    ['#efedff','#6351ca'],['#e1f6f1','#167f70'],['#e7f1ff','#356abd'],
    ['#fff0dc','#a96513'],['#fbeaf3','#b1437a']
  ];
  const fill = index % 2 ? '#f6f8fd' : '#fff';
  const [tint,ink]=neutral ? ['#eef1f7','#6a738b'] : palette[index%palette.length];
  const human = /^(Оператор|Администратор|Пользователь|Владелец|Внешний участник)/.test(label);
  const icon = neutral ? 'M0 -8 8 0 0 8 -8 0Z M-2 -2 2 2 M2 -2 -2 2' :
    human ? 'M3 -4a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M-6 7v-2a6 4 0 0 1 12 0v2Z' :
      'M-8 -6h16v10H-8z M0 4v3 M-4 7h8';
  return '<g data-lane="' + xml(label) + '">' +
    '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + fill + '" stroke="#dfe2f1"/>' +
    '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + headerHeight + '" fill="'+tint+'" stroke="#d4daeb"/>' +
    '<g transform="translate('+(x+26)+' '+(y+headerHeight/2)+')"><circle r="15" fill="white" fill-opacity=".92"/>'+
    '<path d="'+icon+'" fill="none" stroke="'+ink+'" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></g>'+
    textLines(lines, x+width/2+14, y+headerHeight/2, 18, 'lane-label') + '</g>';
}

function taskIcon(tag,x,y) {
  const paths = {
    userTask:'M11 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M2 15v-2a6 4 0 0 1 12 0v2z M5 15v-2 M11 15v-2',
    manualTask:'M1 7h3l3-4a1 1 0 0 1 2 1L8 6h6a1 1 0 0 1 0 2H9h6a1 1 0 0 1 0 2H9h5a1 1 0 0 1 0 2H9h4a1 1 0 0 1 0 2H6l-2-1H1Z',
    serviceTask:'M6.6 1h2.8l.4 2 1.1.5 1.7-1.1 2 2-1.1 1.7.5 1.1 2 .4v2.8l-2 .4-.5 1.1 1.1 1.7-2 2-1.7-1.1-1.1.5-.4 2H6.6l-.4-2-1.1-.5-1.7 1.1-2-2 1.1-1.7-.5-1.1-2-.4V7.6l2-.4.5-1.1-1.1-1.7 2-2 1.7 1.1 1.1-.5Z M10.7 9a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 1 1 5.4 0'
  };
  return paths[tag] ? '<path data-symbol="'+tag+'" transform="translate('+(x+7)+' '+(y+6)+') scale(.86)" d="'+paths[tag]+'" fill="none" stroke="#505f91" stroke-width="1.5" stroke-linejoin="round"/>' : '';
}

function drawNode(node) {
  const { id, type, label, role, x, y, w, h, lines, actorLines } = node;
  const cx = x + w / 2, cy = y + h / 2;
  const tag=element(node);
  let shape;
  if (type === 'start' || type === 'end') {
    const start=type==='start';
    shape='<circle cx="'+cx+'" cy="'+cy+'" r="16" fill="'+(start?'#e7f9f2':'#fff1f3')+
      '" stroke="'+(start?'#088060':'#b83858')+'" stroke-width="'+(start?'2':'4.5')+'"/>';
  } else if (type === 'decision' || type === 'merge') {
    const points = [cx + ',' + y, (x + w) + ',' + cy, cx + ',' + (y + h), x + ',' + cy].join(' ');
    shape = '<polygon class="' + type + '" points="' + points + '"/>';
    const split=type==='decision';
    const top=cy-(lines.length+actorLines.length)*9;
    const markerY=split ? y+(top-y)/2+1 : cy;
    const r=split?5.5:Math.min(10,w*.15);
    shape+='<path data-symbol="xor" d="M'+(cx-r)+' '+(markerY-r)+'l'+(2*r)+' '+(2*r)+'m0 -'+(2*r)+'l-'+(2*r)+' '+(2*r)+'" fill="none" stroke="#a5680f" stroke-width="2.8" stroke-linecap="round"/>';
    shape+=textLines(actorLines,cx,cy+3-lines.length*9,18,'actor check');
    shape+=textLines(lines,cx,cy+3+actorLines.length*9,18,'node-label question');
  } else {
    shape = '<rect class="' + type + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="12"/>';
    shape += taskIcon(tag,x,y);
    const center=cy-(type==='call'?4:0);
    const offset = actorLines.length ? (actorLines.length * 17 + 6) / 2 : 0;
    shape += textLines(actorLines, cx, center - lines.length * 10 - 3, 17, type === 'call' ? 'actor sub' : 'actor');
    shape += textLines(lines, cx, center + offset, 20, 'node-label');
    if (type==='call') {
      shape+='<path data-symbol="collapsed" d="M'+(cx-6)+' '+(y+h-16)+'h12v12h-12Zm2 6h8m-4-4v8" fill="#fff" stroke="#126d60" stroke-width="1.5"/>';
    }
  }
  const name = label || ({ start: 'Начало', end: 'Конец', merge: 'Слияние' })[type] || type;
  return '<g data-node="' + xml(id) + '" data-responsibility="' + xml(role) + '" data-bpmn="'+tag+'"><title>' +
    xml(name + ' · ' + laneName(role)) + '</title>' + shape + '</g>';
}

function render(model, box, { edgeIds, paintNode = drawNode } = {}) {
  const {width, height, lanes, nodes, edges, headerHeight, compact} = box;
  assert.equal(nodes.length, model.nodes.length, model.id + ': layout nodes');
  assert.equal(edges.length, model.edges.length, model.id + ': layout edges');
  if (!compact) {
    const columns = new Map(lanes.map(lane=>[lane.label, lane]));
    for (const {id, role, x, y, w, h} of nodes) {
      const lane = columns.get(role);
      assert.ok(lane && x >= lane.x && x+w <= lane.x+lane.width &&
        y >= lane.y+headerHeight && y+h <= lane.y+lane.height,
        model.id + '/' + id + ': блок за границей дорожки ' + role);
    }
  }
  const label = 'BPMN · ' + model.id + ' ' + model.title + (compact ? ' · Компактный вид' : ' · Дорожки ответственности');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-labelledby="title" data-notation="BPMN">',
    '<title id="title">' + xml(label) + '</title>',
    '<style>' + style + '</style>',
    '<defs>' + marker('arrow','#646f8d') + marker('return','#7260bc') + '</defs>',
    '<rect width="100%" height="100%" fill="#fafbff"/>',
    ...(compact ? [] : lanes.map((lane, i) => drawLane(lane, headerHeight, i))),
    ...edges.map((edge, i) => drawEdge(edge, edgeIds?.[i] ?? i)),
    ...edges.map((edge, i) => drawGuard(edge, edgeIds?.[i] ?? i)).filter(Boolean),
    ...nodes.map(paintNode),
    '</svg>',
    ''
  ].join('\n');
}

module.exports = { render, drawNode };

if (require.main === module) {
  global.window = {};
  require(path.join(dist, 'catalog.js'));
  require(path.join(dist, 'registry.js'));
  const checkOnly = process.argv.includes('--check');
  const mismatches = [];
  const models = window.ATLAS_DATA.models;
  const {toBpmn} = require('./bpmn-xml.cjs');
  function emit(relative, result) {
    const file = path.resolve(dist, relative);
    assert.ok(['diagrams', 'bpmn'].some(dir => file.startsWith(path.join(dist, dir) + path.sep)));
    if (checkOnly) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== result) mismatches.push(file);
    } else {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, result, 'utf8');
    }
  }
  for (const model of models) {
    const roles = assign(model);
    const arrange = model.kind === 'state' ? require('./layout-lifecycle.cjs') : layout;
    const lanes = arrange(model, roles, false);
    emit(model.diagram, render(model, lanes));
    emit(model.bpmn, toBpmn(model, lanes));
    emit(model.flowDiagram, render(model, arrange(model, roles, true)));
  }
  if (mismatches.length) throw Error('Расхождение BPMN-схем: ' + mismatches.join(', '));
  console.log(JSON.stringify({processes:models.length,diagrams:models.length*2,mode:checkOnly?'check':'write'}));
}
