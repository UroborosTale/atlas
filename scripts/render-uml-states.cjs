'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { drawEdge, drawGuard, marker, textLines, xml, sty } = require('./uml-svg.cjs');
const dist = path.resolve(__dirname, '../dist');
global.window = {};
require('../dist/catalog.js');
require('../dist/registry.js');

// These two lifecycle graphs have many reverse transitions. Keep their routes
// explicit, but derive every caption, status code and edge index from the catalog.
// Anchors are absolute centers. Routes are lists of orthogonal waypoints.
// Label coordinates are [cx, cy, width, optional line length]. A trailing true marks a return.
const layouts = {
  '14.S1': {
    width: 1240, height: 1032,
    centers: {
      i: [636, 28], draft: [636, 122], f: [42, 100],
      open: [218, 427], paused: [636, 427], closed: [1054, 427],
      void: [218, 805], pending: [636, 805], paid: [1054, 805]
    },
    routes: {
      'i draft': [[[636, 44], [636, 84]]],
      'draft f': [[[521, 100], [57, 100]], [285, 100, 158]],
      'draft open': [[[552, 160], [552, 223], [150, 223], [150, 389]], [351, 223, 276]],
      'draft paused': [[[636, 160], [636, 389]], [636, 208, 138]],
      'draft closed': [[[720, 160], [720, 223], [1122, 223], [1122, 389]], [921, 223, 170]],
      'open paused': [[[333, 407], [521, 407]], [427, 374, 174, 22]],
      'paused open': [[[521, 447], [333, 447]], [427, 480, 178, 22], true],
      // Cross only the pause command, keeping the settlement paths below clear.
      'open closed': [[[214, 389], [214, 285], [1058, 285], [1058, 389]], [414, 285, 236, 26]],
      'closed open': [[[1010, 389], [1010, 330], [262, 330], [262, 389]], [824, 330, 276], true],
      'paused closed': [[[751, 407], [939, 407]], [845, 383, 160]],
      'closed paused': [[[939, 447], [751, 447]], [845, 471, 138], true],
      'open pending': [[[302, 465], [302, 630], [440, 630], [440, 797], [521, 797]], [440, 697, 210]],
      'paused pending': [[[636, 465], [636, 767]], [636, 642, 158, 17]],
      'closed pending': [[[1010, 465], [1010, 658], [872, 658], [872, 798], [751, 798]], [872, 711, 240, 29]],
      'draft void': [[[521, 142], [66, 142], [66, 794], [103, 794]], [255, 142, 225]],
      'open void': [[[150, 465], [150, 767]], [150, 654, 148, 16]],
      'paused void': [[[549, 465], [549, 562], [236, 562], [236, 767]], [419, 562, 194, 25]],
      'closed void': [[[1169, 408], [1218, 408], [1218, 998], [218, 998], [218, 843]], [636, 998, 508]],
      'pending pending': [[[595, 843], [595, 912], [677, 912], [677, 843]], [636, 936, 364], true],
      'pending paid': [[[751, 827], [939, 827]], [845, 872, 174, 19]],
      'pending closed': [[[723, 767], [723, 579], [988, 579], [988, 465]], [855, 579, 230, 28], true],
      'paid closed': [[[1104, 767], [1104, 465]], [1104, 596, 170, 19], true],
      'void f': [[[103, 828], [42, 828], [42, 115]]]
    }
  },
  '14.S2': {
    width: 1000, height: 994,
    centers: {
      i: [500, 35], validation: [500, 140], rejected: [166, 300],
      matching: [500, 300], remaining: [500, 463], resting: [500, 647],
      filled: [166, 778], cancelled: [834, 778], f: [500, 914]
    },
    routes: {
      'i validation': [[[500, 51], [500, 86]]],
      'validation rejected': [[[368, 140], [166, 140], [166, 262]], [268, 106, 172, 19]],
      'validation matching': [[[500, 194], [500, 262]], [621, 228, 210, 24]],
      'rejected f': [[[51, 300], [26, 300], [26, 964], [500, 964], [500, 929]]],
      'matching remaining': [[[500, 338], [500, 409]], [606, 366, 176]],
      'remaining filled': [[[368, 463], [166, 463], [166, 740]], [267, 428, 184, 22]],
      'remaining resting': [[[500, 517], [500, 609]], [604, 555, 180, 21]],
      'remaining cancelled': [[[632, 463], [834, 463], [834, 740]], [733, 428, 180, 21]],
      'resting resting': [[[459, 685], [459, 795], [541, 795], [541, 685]], [500, 829, 226, 26], true],
      'resting filled': [[[385, 647], [252, 647], [252, 740]], [297, 613, 120, 14]],
      'resting cancelled': [[[615, 647], [748, 647], [748, 740]], [706, 613, 148, 16]],
      'filled f': [[[166, 816], [166, 914], [485, 914]]],
      'cancelled f': [[[834, 816], [834, 914], [515, 914]]]
    }
  }
};

const style = [
  sty,
  '.active{fill:#f1efff;stroke:#968bee}',
  '.code{font-size:14px;font-weight:550;fill:#565e77}'
].join('\n');

function shape([id, type, label], [x, y]) {
  const [w, h] = { start: [32, 32], end: [30, 30], state: [230, 76], decision: [264, 108] }[type];
  return { id, type, label, x, y, w, h };
}

function wrap(text, limit = Infinity) {
  const rows = [];
  for (const word of text.split(' ')) {
    if (rows.length && rows.at(-1).length + 1 + word.length <= limit) rows[rows.length-1] += ' ' + word;
    else rows.push(word);
  }
  return rows;
}

function drawNode({ id, type, label, x, y, w, h }) {
  const parts = ['<g data-node="' + xml(id) + '"><title>' +
    xml(label || (type === 'start' ? 'Начало' : 'Завершение')) + '</title>'];
  if (type === 'start') {
    parts.push('<circle cx="' + x + '" cy="' + y + '" r="14" fill="#584cdc" stroke="#e0ddff" stroke-width="4"/>');
  } else if (type === 'end') {
    parts.push('<circle cx="' + x + '" cy="' + y + '" r="15" fill="white" stroke="#363461" stroke-width="2"/>',
      '<circle cx="' + x + '" cy="' + y + '" r="10" fill="#363461"/>');
  } else if (type === 'decision') {
    const points = [[x,y-h/2],[x+w/2,y],[x,y+h/2],[x-w/2,y]].join(' ');
    parts.push('<polygon class="decision" points="' + points + '"/>', textLines(wrap(label, 17), x, y, 19, 'node-label question'));
  } else {
    const tone = ['open', 'resting', 'pending'].includes(id) ? 'action active' : ['filled', 'paid'].includes(id) ? 'call' : 'action';
    const [, name, code] = label.match(/^(.*?)(?: (\(\w+\)))?$/u);
    parts.push('<rect class="' + tone + '" x="' + (x-w/2) + '" y="' + (y-h/2) +
      '" width="' + w + '" height="' + h + '" rx="16"/>',
      textLines(wrap(name, 23), x, y - (code ? 11 : 0), 19, 'node-label'));
    if (code) parts.push(textLines([code], x, y+12, 0, 'code'));
  }
  return parts.join('') + '</g>';
}

function transition([from, to, guard], routes) {
  const [points, anchor, back] = routes[from + ' ' + to];
  const edge = { from, to, guard, back, points: points.map(([x, y]) => ({ x, y })) };
  assert.equal(Boolean(anchor), Boolean(guard), 'Caption for ' + from + ' → ' + to);
  if (guard) {
    const [cx, cy, w, limit] = anchor;
    edge.guardLines = wrap(guard, limit);
    const h = 17 * edge.guardLines.length + 10;
    edge.labelRect = { x: cx - w/2, y: cy - h/2, w, h };
  }
  return edge;
}

// A manual edit to the catalog can add a line to a caption. Catch it before
// the label covers a connector or another state.
function checkLayout(nodes, edges) {
  const bounds = new Map(nodes.map(({ id, x, y, w, h }) => [id, { x: x-w/2, y: y-h/2, w, h }]));
  const boxes = [...bounds.values(), ...edges.map(e => e.labelRect).filter(Boolean)];
  const separated = (a,b) => a.x+a.w+5 <= b.x || b.x+b.w+5 <= a.x || a.y+a.h+5 <= b.y || b.y+b.h+5 <= a.y;
  for (const [i, box] of boxes.entries()) {
    assert.ok(boxes.slice(i+1).every(other => separated(box, other)), 'Overlapping state or caption ' + i);
  }
  for (const { from, to, points, labelRect } of edges) {
    const key = from + ' → ' + to;
    for (const [id, p] of [[from, points[0]], [to, points.at(-1)]]) {
      const {x, y, w, h} = bounds.get(id);
      assert.equal(Math.max(Math.abs(p.x-x-w/2)/(w/2), Math.abs(p.y-y-h/2)/(h/2)), 1, key);
    }
    for (let i=1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      assert.ok(a.x === b.x || a.y === b.y, key);
      const segment = { x: Math.min(a.x,b.x), y: Math.min(a.y,b.y), w: Math.abs(a.x-b.x), h: Math.abs(a.y-b.y) };
      for (const box of boxes) {
        if (box === bounds.get(from) || box === bounds.get(to) || separated(box, segment)) continue;
        // An inline label can interrupt its own straight segment. Keep a
        // gap for the arrowhead and bends, and forbid all other overlaps.
        const inline = segment.w
          ? segment.y === box.y+box.h/2 && segment.x+14 <= box.x && box.x+box.w+14 <= segment.x+segment.w
          : segment.x === box.x+box.w/2 && segment.y+14 <= box.y && box.y+box.h+14 <= segment.y+segment.h;
        assert.ok(box === labelRect && inline, key + ': caption or state across connector');
      }
    }
  }
}

function draw(model) {
  const {width, height, centers, routes} = layouts[model.id];
  const nodes = model.nodes.map(n => shape(n, centers[n[0]]));
  assert.equal(Object.keys(routes).length, model.edges.length);
  const edges = model.edges.map(edge => transition(edge, routes));
  checkLayout(nodes, edges);
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' +
      width + ' ' + height + '" role="img" aria-labelledby="title">',
    '<title id="title">' + xml(model.id + ' ' + model.title) + '</title>',
    '<style>' + style + '</style>',
    '<defs>' + marker('arrow','#7d86a5') + marker('return','#7664c8') + '</defs>',
    '<rect width="100%" height="100%" fill="#fafbff"/>',
    ...edges.map(drawEdge),
    ...edges.map(drawGuard).filter(Boolean),
    ...nodes.map(drawNode), '</svg>', ''
  ].join('\n');
}

const check = process.argv.includes('--check');
const models = window.ATLAS_DATA.models.filter(m => m.kind === 'state');
for (const model of models) {
  const file = path.resolve(dist, model.diagram);
  assert.ok(file.startsWith(path.join(dist, 'diagrams') + path.sep));
  const svg = draw(model);
  if (check) assert.equal(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), svg, 'Расхождение UML ' + model.id);
  else fs.writeFileSync(file, svg, 'utf8');
}
console.log(JSON.stringify({stateModels: models.length, mode: check ? 'check' : 'write'}));
