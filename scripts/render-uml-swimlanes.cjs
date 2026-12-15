'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const assign = require('./uml-responsibilities.cjs');
const layout = require('./layout-uml-swimlanes.cjs');

const dist = path.resolve(__dirname, '../dist');
global.window = {};
require(path.join(dist, 'catalog.js'));
require(path.join(dist, 'registry.js'));

const escaping = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xml = value => String(value ?? '').replace(/[&<>"']/g, char => escaping[char]);
const round = value => Number(value.toFixed(2));
const sty = [
  'text{font-family:Segoe UI,Arial,sans-serif;fill:#172e42;text-anchor:middle}',
  '.lane-label{font-size:15px;font-weight:700;fill:#173b54}',
  '.node-label{font-size:13.6px;font-weight:650}',
  '.question{font-size:12.4px}',
  '.guard{font-size:11.2px;font-weight:600;fill:#235781}',
  '.flow{fill:none;stroke:#50677b;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round;marker-end:url(#arrow)}',
  '.back{stroke:#3d6c9b;stroke-dasharray:6 4}',
  '.action{fill:#fff;stroke:#537c9e;stroke-width:1.35}',
  '.call{fill:#ecf7f3;stroke:#377e70;stroke-width:1.35}',
  '.decision,.merge{fill:#fffae9;stroke:#aa742c;stroke-width:1.35}'
].join('\n');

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

function textLines(lines, x, cy, lineHeight, className) {
  const y = cy - (lines.length - 1) * lineHeight / 2;
  return lines.map((line, i) => '<text class="' + className + '" x="' + round(x) + '" y="' +
    round(y + i * lineHeight) + '" dominant-baseline="central">' + xml(line) + '</text>').join('');
}

function drawLane(lane, headerHeight, index) {
  const { x, y, width, height, label } = lane;
  const lines = breakLines(label, Math.max(12, Math.floor((width - 22) / 8)));
  const fill = index % 2 ? '#f5faf7' : '#f5f8fc';
  const header = index % 2 ? '#e5f1ea' : '#e5eff8';
  return '<g data-lane="' + xml(label) + '">' +
    '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + fill + '" stroke="#a9bfd0"/>' +
    '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + headerHeight + '" fill="' + header + '" stroke="#a9bfd0"/>' +
    textLines(lines, x + width / 2, y + headerHeight / 2, 17, 'lane-label') + '</g>';
}

function drawNode(node) {
  const { id, type, label, role, x, y, w, h, lines } = node;
  const cx = x + w / 2, cy = y + h / 2;
  let shape;
  if (type === 'start' || type === 'end') {
    const radius = Math.min(w, h) / 2 - 2;
    shape = type === 'start' ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="#17344c"/>' :
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + radius + '" fill="#fff" stroke="#17344c" stroke-width="1.5"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (radius - 3.2) + '" fill="#17344c"/>';
  } else if (type === 'decision' || type === 'merge') {
    const points = [cx + ',' + y, (x + w) + ',' + cy, cx + ',' + (y + h), x + ',' + cy].join(' ');
    shape = '<polygon class="' + type + '" points="' + points + '"/>';
  } else {
    shape = '<rect class="' + (type === 'call' ? 'call' : 'action') + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="8"/>';
    if (type === 'call') {
      const px = x + w - 17, py = y + h - 10;
      shape += '<path d="M' + px + ' ' + py + 'h10m-5-4v8m-5-4v4m10-4v4" fill="none" stroke="#377e70" stroke-width="1.2"/>';
    }
  }
  const name = label || ({ start: 'Начало', end: 'Конец', merge: 'Слияние' })[type] || type;
  return '<g data-node="' + xml(id) + '" data-responsibility="' + xml(role) + '"><title>' +
    xml(name + ' · ' + role) + '</title>' + shape +
    textLines(label ? lines : [], cx, cy, type === 'decision' ? 14.5 : 16, type === 'decision' ? 'node-label question' : 'node-label') + '</g>';
}

function drawEdge(edge, nodes, index) {
  const backwards = edge.back ?? nodes.get(edge.to).y < nodes.get(edge.from).y;
  const d = edge.points.map(({x, y}, i) => (i ? 'L' : 'M') + round(x) + ' ' + round(y)).join('');
  return '<path data-edge="' + index + '" data-from="' + xml(edge.from) + '" data-to="' + xml(edge.to) +
    '" class="flow' + (backwards ? ' back' : '') + '" d="' + d + '"><title>' +
    xml(edge.guard || (edge.from + ' → ' + edge.to)) + '</title></path>';
}

function drawGuard(edge) {
  if (!edge.guard || !edge.labelRect) return '';
  const {x, y, w, h} = edge.labelRect;
  const lines = edge.guardLines || edge.labelLines || edge.labelRect.lines || ['[' + edge.guard + ']'];
  return '<g class="edge-guard"><rect x="' + round(x) + '" y="' + round(y) + '" width="' + round(w) +
    '" height="' + round(h) + '" rx="3" fill="#fff" stroke="#dae7f0"/>' +
    textLines(lines, x + w / 2, y + h / 2, 13, 'guard') + '</g>';
}

function render(model, box) {
  const {width, height, lanes, nodes, edges, headerHeight, guardLegend = []} = box;
  const nodeIndex = new Map(nodes.map(node => [node.id, node]));
  assert.equal(nodeIndex.size, model.nodes.length, model.id + ': layout nodes');
  assert.equal(edges.length, model.edges.length, model.id + ': layout edges');
  const label = model.id + ' ' + model.title + ' · Дорожки ответственности';
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height +
      '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-labelledby="title">',
    '<title id="title">' + xml(label) + '</title>',
    '<style>' + sty + '</style>',
    '<defs><marker id="arrow" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="11" viewBox="0 0 10 11" refX="9" refY="5.5" orient="auto"><path d="M1 1L9 5.5 1 10z" fill="#50677b"/></marker></defs>',
    '<rect width="100%" height="100%" fill="#fff"/>',
    ...lanes.map((lane, i) => drawLane(lane, headerHeight, i)),
    ...edges.map((edge, i) => drawEdge(edge, nodeIndex, i)),
    ...edges.filter(edge => edge.guard).map(drawGuard),
    ...nodes.map(drawNode),
    ...guardLegend.map(item => drawGuard({ guard: item.guard, labelRect: item,
      guardLines: item.lines || [item.mark + ' [' + item.guard + ']'] })),
    '</svg>',
    ''
  ].join('\n');
}

const checkOnly = process.argv.includes('--check');
const mismatches = [];
const activity = window.ATLAS_DATA.models.filter(model => model.kind !== 'state');
for (const model of activity) {
  const file = path.join(dist, model.diagram);
  assert.ok(path.dirname(file).startsWith(path.join(dist, 'diagrams') + path.sep));
  const box = layout(model, assign(model));
  const result = render(model, box);
  if (checkOnly) {
    if (fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== result) mismatches.push(model.id);
  } else {
    fs.mkdirSync(path.dirname(file), {recursive: true});
    fs.writeFileSync(file, result, 'utf8');
  }
}
if (mismatches.length) throw Error('Расхождение UML-схем: ' + mismatches.join(', '));
console.log(JSON.stringify({swimlaneModels:activity.length, mode:checkOnly?'check':'write'}));
