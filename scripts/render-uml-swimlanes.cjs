'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const assign = require('./uml-responsibilities.cjs');
const layout = require('./layout-uml-swimlanes.cjs');

const dist = path.resolve(__dirname, '../dist');

const { drawEdge, drawGuard, marker, textLines, xml, sty } = require('./uml-svg.cjs');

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
  const lines = breakLines(label, Math.max(12, Math.floor((width - 30) / 9)));
  const fill = index % 2 ? '#f6f7fd' : '#fcfcff';
  return '<g data-lane="' + xml(label) + '">' +
    '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + fill + '" stroke="#dfe2f1"/>' +
    '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + headerHeight + '" fill="#eeecff" stroke="#d9d5f7"/>' +
    textLines(lines, x + width / 2, y + headerHeight / 2, 19, 'lane-label') + '</g>';
}

function drawNode(node) {
  const { id, type, label, role, x, y, w, h, lines, actorLines } = node;
  const cx = x + w / 2, cy = y + h / 2;
  let shape;
  if (type === 'start' || type === 'end') {
    shape = type === 'start'
      ? '<circle cx="' + cx + '" cy="' + cy + '" r="14" fill="#584cdc" stroke="#e0ddff" stroke-width="4"/>'
      : '<circle cx="' + cx + '" cy="' + cy + '" r="15" fill="white" stroke="#363461" stroke-width="2"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#363461"/>';
  } else if (type === 'decision' || type === 'merge') {
    const points = [cx + ',' + y, (x + w) + ',' + cy, cx + ',' + (y + h), x + ',' + cy].join(' ');
    shape = '<polygon class="' + type + '" points="' + points + '"/>';
    shape += textLines(actorLines, cx, cy - lines.length * 9.5, 19, 'actor check');
    shape += textLines(lines, cx, cy + actorLines.length * 9.5, 19, 'node-label question');
  } else {
    shape = '<rect class="' + type + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="16"/>';
    if (type === 'call') {
      // UML rake identifies an invocation of another activity.
      shape += '<path d="M' + (x+w-26) + ' ' + (y+h-13) + 'h14m-7-5v10m-7-5v5m14-5v5" fill="none" stroke="#188472" stroke-width="1.7" stroke-linecap="round"/>';
    }
    const offset = actorLines.length ? (actorLines.length * 17 + 6) / 2 : 0;
    shape += textLines(actorLines, cx, cy - lines.length * 10 - 3, 17, type === 'call' ? 'actor sub' : 'actor');
    shape += textLines(lines, cx, cy + offset, 20, 'node-label');
  }
  const name = label || ({ start: 'Начало', end: 'Конец', merge: 'Слияние' })[type] || type;
  return '<g data-node="' + xml(id) + '" data-responsibility="' + xml(role) + '"><title>' +
    xml(name + ' · ' + role) + '</title>' + shape + '</g>';
}

function render(model, box, { edgeIds, paintNode = drawNode } = {}) {
  const {width, height, lanes, nodes, edges, headerHeight, compact} = box;
  assert.equal(nodes.length, model.nodes.length, model.id + ': layout nodes');
  assert.equal(edges.length, model.edges.length, model.id + ': layout edges');
  const label = model.id + ' ' + model.title + (compact ? ' · Ход процесса' : ' · Дорожки ответственности');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-labelledby="title">',
    '<title id="title">' + xml(label) + '</title>',
    '<style>' + sty + '</style>',
    '<defs>' + marker('arrow','#7d86a5') + marker('return','#7664c8') + '</defs>',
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
  const activity = window.ATLAS_DATA.models.filter(model => model.kind !== 'state');
  for (const model of activity) {
    const roles = assign(model);
    for (const compact of [false, true]) {
      const file = path.join(dist, compact ? model.flowDiagram : model.diagram);
      assert.ok(path.dirname(file).startsWith(path.join(dist, 'diagrams') + path.sep));
      const result = render(model, layout(model, roles, compact));
      if (checkOnly) {
        if (fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== result) mismatches.push(file);
      } else {
        fs.mkdirSync(path.dirname(file), {recursive: true});
        fs.writeFileSync(file, result, 'utf8');
      }
    }
  }
  if (mismatches.length) throw Error('Расхождение UML-схем: ' + mismatches.join(', '));
  console.log(JSON.stringify({swimlaneModels:activity.length,flowModels:activity.length,mode:checkOnly?'check':'write'}));
}
