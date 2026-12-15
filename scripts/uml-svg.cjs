'use strict';

const escaping = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xml = value => String(value ?? '').replace(/[&<>"']/g, char => escaping[char]);
const round = value => Number(value.toFixed(2));
const sty = [
  'text{font-family:Inter,"Segoe UI",Arial,sans-serif;fill:#1b203a;text-anchor:middle}',
  '.lane-label{font-size:16px;font-weight:650}',
  '.node-label{font-size:16px;font-weight:600}',
  '.question{font-size:15px;fill:#543410}',
  '.actor{font-size:13px;font-weight:600;fill:#5549b6}',
  '.actor.sub{fill:#097562}.actor.check{fill:#895816}',
  '.guard{font-size:13.5px;font-weight:550;fill:#414967}',
  '.yes{fill:#08624e}.no{fill:#a93550}',
  '.flow,.halo{fill:none;stroke:#7d86a5;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;marker-end:url(#arrow)}',
  '.halo{stroke:#fafbff;stroke-width:7;marker-end:none}',
  '.back{stroke:#7664c8;stroke-dasharray:6 5;marker-end:url(#return)}',
  '.action{fill:#fff;stroke:#adb5db;stroke-width:1.55}',
  '.call{fill:#eafaf5;stroke:#54b7a3;stroke-width:1.55}',
  '.decision,.merge{fill:#fff6e2;stroke:#d69b39;stroke-width:1.7;stroke-linejoin:round}',
  '.merge{fill:#edeaff;stroke:#8b7ee0}'
].join('\n');

function textLines(lines, x, cy, lineHeight, className) {
  // Optical centre of Segoe UI and Arial with the central baseline.
  const y = cy - 2 - (lines.length - 1) * lineHeight / 2;
  return lines.map((line, i) => '<text class="' + className + '" x="' + round(x) + '" y="' +
    round(y + i * lineHeight) + '" dominant-baseline="central">' + xml(line) + '</text>').join('');
}

// Keep the ends tangent to the node ports. Round just the interior bends.
function roundedPath(points) {
  const point = p => round(p.x) + ' ' + round(p.y);
  const length = (a,b) => Math.abs(a.x-b.x) + Math.abs(a.y-b.y);
  let d = 'M' + point(points[0]);
  for (let i=1; i<points.length-1; i++) {
    const p = points[i], a = points[i-1], b = points[i+1];
    const radius = Math.min(10, length(p,a)/2, length(p,b)/2);
    const toward = q => point({x:p.x + Math.sign(q.x-p.x)*radius, y:p.y + Math.sign(q.y-p.y)*radius});
    d += 'L' + toward(a) + 'Q' + point(p) + ' ' + toward(b);
  }
  return d + 'L' + point(points.at(-1));
}

function drawEdge(edge, index) {
  const d = roundedPath(edge.points);
  return '<path class="halo" d="' + d + '"/><path data-edge="' + index + '" data-from="' + xml(edge.from) + '" data-to="' + xml(edge.to) +
    '" class="flow' + (edge.back ? ' back' : '') + '" d="' + d + '"><title>' +
    xml(edge.guard || (edge.from + ' → ' + edge.to)) + '</title></path>';
}

function drawGuard(edge, index) {
  if (!edge.guard || !edge.labelRect) return '';
  const {x, y, w, h} = edge.labelRect;
  const [ink, fill, border] = /^да$/i.test(edge.guard) ? ['yes','#e2f8f0','#a0dcc8'] :
    /^нет$/i.test(edge.guard) ? ['no','#ffeff2','#f1b6c4'] : ['condition','#ffffff','#ced4e8'];
  return '<g data-guard="' + index + '"><rect x="' + round(x) + '" y="' + round(y) + '" width="' +
    round(w) + '" height="' + round(h) + '" rx="' + (ink === 'condition' ? 8 : 13) +
    '" fill="' + fill + '" stroke="' + border + '"/>' +
    textLines(edge.guardLines, x + w / 2, y + h / 2, 17, 'guard ' + ink) + '</g>';
}

function marker(id, color) {
  return '<marker id="' + id + '" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" viewBox="0 0 12 12" refX="11" refY="6" orient="auto"><path d="M0 0L11 6 0 12 2.5 6Z" fill="' + color + '"/></marker>';
}

module.exports = { drawEdge, drawGuard, marker, textLines, xml, round, sty };
