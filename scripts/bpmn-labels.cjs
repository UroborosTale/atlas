'use strict';

// SVG labels have an opaque background. BPMN DI labels can be transparent
// in editors, so find free space beside the same connector, close to the
// original label. Keep the SVG coordinates as a fallback on crowded diagrams.
function crosses({x,y,w,h}, {x:a,y:b,w:c,h:d}) {
  return x+w+3 > a && a+c+3 > x && y+h+3 > b && b+d+3 > y;
}

function editorLabels({nodes, edges, lanes, headerHeight}) {
  const labels = edges.map(e => e.labelRect);
  const lines = edges.map(({points}) => points.slice(1).map((b,i) => {
    const a = points[i];
    return {x:Math.min(a.x,b.x), y:Math.min(a.y,b.y), w:Math.abs(a.x-b.x), h:Math.abs(a.y-b.y)};
  }));
  const obstacles = nodes.concat(lines.flat());
  const limits = lanes.map(l => l.x).concat(Math.max(...lanes.map(l => l.x+l.width)));
  const top = lanes[0].y+headerHeight, bottom = lanes[0].y+lanes[0].height;
  for (const [i,r] of labels.entries()) {
    if (!r || !lines[i].some(line => crosses(r,line))) continue;
    let best = Infinity;
    // Allow text to wrap if the original box cannot fit beside a line.
    const widths = new Set([r.w, Math.min(140,r.w), Math.min(96,r.w)]);
    for (const line of lines[i]) {
      const vertical = !line.w;
      const length = vertical ? line.h : line.w;
      if (length < 24) continue;
      for (const w of widths) {
        const h = Math.max(r.h, 15*Math.ceil(edges[i].guard.length*7/w)+6);
        for (let d=8; d<length-7; d+=8) {
          const f = d/length;
          for (const side of [1,-1]) {
            const x = line.x+line.w*f-w/2+(vertical ? side*(w/2+6) : 0);
            const y = line.y+line.h*f-h/2+(vertical ? 0 : side*(h/2+6));
            if (y<top || y+h>bottom || x<limits[0] || x+w>limits.at(-1)) continue;
            const border = limits.some(a => a>x && a<x+w);
            const score = Math.hypot(x-r.x+(w-r.w)/2, y-r.y+(h-r.h)/2) + (border ? 80 : 0) + (r.w-w);
            const box = {x,y,w,h};
            if (score>=best || obstacles.some(o => crosses(box,o))) continue;
            if (labels.some((o,j) => o && j!==i && crosses(box,o))) continue;
            labels[i] = box;
            best = score;
          }
        }
      }
    }
  }
  return labels;
}
module.exports = editorLabels;
