'use strict';

const GRID = 8;
const MARGIN = 4;
const LANE_TOP = 2;
const HEADER = 8;
const FLOW = 'Управление потоком';
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const evenUnits = pixels => Math.ceil(pixels / (GRID * 2)) * 2;
const tidy = text => String(text ?? '').trim().replace(/\s+/gu, ' ');

function textWidth(text, size) {
  let width = 0;
  for (const char of text) {
    if (/[ilI1|.,:;!'\x22\s]/u.test(char)) width += .34;
    else if (/[mMwWЖШЩЮЫжшщюы]/u.test(char)) width += .91;
    else if (/[А-ЯA-ZЁ]/u.test(char)) width += .69;
    else width += .61;
  }
  return width * size;
}

// Balance lines within a label. Do not lose parts of a word or leave a
// reference like "(09)" alone when the preceding word fits beside it.
function wrapText(text, maxWidth, size) {
  const clean = tidy(text);
  if (!clean) return [];
  const words = clean.split(' ').flatMap(word =>
    textWidth(word, size) > maxWidth ? word.split(/(?<=-)(?=\p{L})/u) : [word]);
  const best = [{cost:0, lines:[]}];
  for (let i=1; i<=words.length; i++) {
    let line = '';
    for (let j=i-1; j>=0; j--) {
      line = words[j] + (line && !words[j].endsWith('-') ? ' ' : '') + line;
      const width = textWidth(line,size);
      if (j < i-1 && width > maxWidth) break;
      const dangling = i < words.length && /^(?:а|в|с|и|к|о|у|из|на|по|от|до|за|или)$/iu.test(words[i-1]);
      const cost = best[j].cost + (maxWidth - width)**2 + (dangling ? maxWidth*maxWidth*.3 : 0);
      if (!best[i] || cost < best[i].cost) best[i] = {cost, lines:[...best[j].lines,line]};
    }
  }
  return best[words.length].lines;
}

function longestWordWidth(text, size) {
  return Math.max(...tidy(text).split(' ').map(word => textWidth(word, size)));
}

// Pick the most compact diamond that fits the text at every line, including
// the optional actor. Long questions get more vertical space, not smaller type.
function questionShape(label, actor) {
  let best;
  for (const width of [240, 272, 304, 336]) {
    const actorLines = actor ? wrapText(actor, width * .44, 13) : [];
    const lines = wrapText(label, width * .54, 15.6);
    const rows = [...actorLines.map(line => textWidth(line, 13)), ...lines.map(line => textWidth(line, 15.6))];
    if (rows.some(size=>size + 16 >= width)) continue;
    const offsets = rows.map((_, i) => (i - (rows.length - 1) / 2) * 19);
    const required = rows.map((size, i) => 2 * (Math.abs(offsets[i]) + 8) * width / (width - size - 13));
    const h = evenUnits(Math.max(80, ...required, rows.length * 22 + 28));
    const w = width / GRID;
    const score = h + .72 * w;
    if (!best || score < best.score) best = { w, h, lines, actorLines, score };
  }
  if (!best) throw Error('Cannot fit decision: ' + label);
  return best;
}

function shapeRows(model, responsibilities, compact) {
  return model.nodes.map(([id, type, label], order) => {
    const role = responsibilities.get(id);
    if (!role) throw Error(model.id + ': no lane for ' + id);
    const node = { id, type, label: label || '', role, order };
    const actor = compact && role !== FLOW ? role : '';
    if (type === 'decision') return { ...node, ...questionShape(label, actor) };
    if (['start','end','merge'].includes(type)) return { ...node, w:4, h:4, lines:[], actorLines:[] };
    const lineWidth = Math.max(218, longestWordWidth(label, 16));
    const w = evenUnits(Math.max(256, lineWidth + 36));
    const lines = wrapText(label, lineWidth, 16);
    const actorLines = actor ? wrapText(actor, w * GRID - 56, 13.5) : [];
    const h = evenUnits(Math.max(60, 28 + 20 * lines.length + (actorLines.length ? 6 + 17 * actorLines.length : 0)));
    return { ...node, w, h, lines, actorLines };
  });
}

function activityRanks(nodes, edges) {
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const outgoing = nodes.map(() => []);
  const arrows = edges.map(([from,to,guard = ''], order) => {
    const a = index.get(from), b = index.get(to);
    if (a === undefined || b === undefined) throw Error('Unknown activity endpoint ' + from + '/' + to);
    const edge = { a, b, from, to, guard, order, back: false };
    outgoing[a].push(edge);
    return edge;
  });
  const marked = new Uint8Array(nodes.length);
  const postorder = [];

  // Rank the acyclic part of the activity. Route the cycle-closing edges after
  // the forward flow so a loop does not determine the main reading order.
  function visit(i) {
    if (marked[i] !== 0) return;
    marked[i] = 1;
    for (const edge of outgoing[i]) {
      if (marked[edge.b] === 1) edge.back = true;
      else visit(edge.b);
    }
    marked[i] = 2;
    postorder.push(i);
  }
  const start = nodes.findIndex(n => n.type === 'start');
  if (start >= 0) visit(start);
  nodes.forEach((_, i) => visit(i));

  const rank = new Uint32Array(nodes.length);
  for (const i of postorder.reverse()) {
    for (const edge of outgoing[i]) if (!edge.back) {
      rank[edge.b] = Math.max(rank[edge.b], rank[i] + 1);
    }
  }
  nodes.forEach((n, i) => { n.rank = rank[i]; });
  return arrows;
}

function placeNodes(nodes, wide, compact) {
  const top = compact ? 1 : LANE_TOP + HEADER;
  const keys = compact ? [''] : [...new Set(nodes.slice().sort((a,b) => a.rank-b.rank || a.order-b.order).map(n => n.role))];
  const lanes = keys.map(label => ({ label, ranks: new Map() }));
  const byRole = new Map(lanes.map(lane => [lane.label, lane]));
  for (const n of nodes) {
    const ranks = byRole.get(compact ? '' : n.role).ranks;
    if (!ranks.has(n.rank)) ranks.set(n.rank, []);
    ranks.get(n.rank).push(n);
  }

  const colGap = wide ? 8 + wide * 6 : compact ? 6 : 10;
  const sideGutter = wide ? 6 + wide * 8 : compact ? 8 : 6;
  let x = MARGIN;
  for (const lane of lanes) {
    const groups = [...lane.ranks.values()];
    lane.columns = Math.min(compact ? 3 : 2, Math.max(...groups.map(group => group.length)));
    const width = Math.max(...groups.map(group =>
      group.map(n=>n.w).sort((a,b)=>b-a).slice(0,lane.columns).reduce((a,b)=>a+b) +
      (Math.min(group.length,lane.columns) - 1) * colGap)) + 2 * sideGutter;
    lane.width = width;
    lane.x = x;
    x += width;
  }

  const maxRank = Math.max(...nodes.map(n => n.rank));
  let y = top + (wide ? 7 : 4);
  for (let rank = 0; rank <= maxRank; rank++) {
    const active = lanes.filter(lane => lane.ranks.has(rank));
    const maxRows = Math.max(...active.map(lane => Math.ceil(lane.ranks.get(rank).length / lane.columns)));
    const hasDecision = active.some(lane => lane.ranks.get(rank).some(n => n.type === 'decision'));
    for (let row = 0; row < maxRows; row++) {
      let rowHeight = 4;
      for (const lane of active) {
        for (const n of lane.ranks.get(rank).slice(row * lane.columns, (row + 1) * lane.columns)) rowHeight = Math.max(rowHeight, n.h);
      }
      for (const lane of active) {
        const batch = lane.ranks.get(rank).slice(row * lane.columns, (row + 1) * lane.columns);
        const middle = Math.floor(lane.x + lane.width / 2);
        const rowWidth = batch.reduce((sum,n)=>sum+n.w,0) + (batch.length-1) * colGap;
        let left = middle - rowWidth / 2;
        for (const n of batch) {
          n.gx = left + n.w / 2;
          left += n.w + colGap;
          n.gy = y + rowHeight / 2;
        }
      }
      y += rowHeight + (row < maxRows - 1 ? (wide ? 8 : 6) : 0);
    }
    y += wide ? 11 + wide * 3 : hasDecision ? 12 : 7;
  }
  const bottom = y + 3;
  return { lanes, right: x, bottom, top };
}

class Heap {
  constructor() { this.items = []; }
  push(score, id) {
    const list = this.items;
    const value = [score,id];
    let i = list.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (list[parent][0] <= score) break;
      list[i] = list[parent];
      i = parent;
    }
    list[i] = value;
  }
  take() {
    const list = this.items;
    const first = list[0];
    const last = list.pop();
    if (!list.length) return first;
    let i = 0;
    while (i * 2 + 1 < list.length) {
      const left = i * 2 + 1, right = left + 1;
      const child = right < list.length && list[right][0] < list[left][0] ? right : left;
      if (list[child][0] >= last[0]) break;
      list[i] = list[child];
      i = child;
    }
    list[i] = last;
    return first;
  }
}

const nodeBox = n => [n.gx-n.w/2, n.gy-n.h/2, n.gx+n.w/2, n.gy+n.h/2];

function removeRedundant(points) {
  const distinct = points.filter((p, i) => !i || p.x !== points[i-1].x || p.y !== points[i-1].y);
  return distinct.filter((p,i) => {
    if (i === 0 || i === distinct.length - 1) return true;
    const a = distinct[i-1], b = distinct[i+1];
    return !(a.x === p.x && p.x === b.x || a.y === p.y && p.y === b.y);
  });
}

function routeEdges(nodes, arrows, scene) {
  const width = scene.right + 1, height = scene.bottom + 1;
  const flat = (x,y) => y * width + x;
  const coordinates = id => ({ x: id % width, y: Math.floor(id / width) });
  const occupied = new Uint8Array(width * height);
  const horizontal = new Uint8Array(width * height);
  const vertical = new Uint8Array(width * height);
  const portsUsed = new Uint8Array(width * height);
  const distances = new Float64Array(width * height * 4);
  const parents = new Int32Array(width * height * 4);
  for (const node of nodes) {
    const [left,top,right,bottom] = nodeBox(node);
    for (let x = left - 1; x <= right + 1; x++) {
      for (let y = top - 1; y <= bottom + 1; y++) occupied[flat(x,y)] = 1;
    }
  }

  function ports(n, other, edge, inbound) {
    const px = other.gx - n.gx, py = other.gy - n.gy;
    const values = [];
    for (const [side,[dx,dy]] of DIR.entries()) {
      const along = dx ? px : py;
      const outOfFlow = along * (dx || dy) < -1;
      const forward = !edge.back && (inbound ? side === 3 : side === 1);
      const before = !edge.back && (inbound ? py < -1 : py > 1);
      const offsets = n.type === 'merge' ? [0,-1,1] : ['start','end'].includes(n.type) ? [0] :
        n.type === 'decision' ? [0,-2,2] : [0,-2,2,-4,4,-7,7];
      for (const offset of offsets) {
        if (Math.abs(offset) > (dx ? n.h : n.w)/2 - 1) continue;
        const x = n.gx + dx*n.w/2 + dy*offset;
        const y = n.gy + dy*n.h/2 + dx*offset;
        const p = { x: x + dx * 2, y: y + dy * 2 };
        const position = flat(p.x,p.y);
        if (occupied[position]) continue;
        const nudge = offset ? 3 + Math.abs(offset) * 1.4 : 0;
        const cost = Number(outOfFlow) * 13 + Number(before && !forward) * 8 + nudge + portsUsed[flat(x,y)] * 500;
        const diamond = n.type === 'decision' || n.type === 'merge';
        const start = {
          x: x - (diamond && dx ? dx * Math.abs(offset) * n.w / n.h : 0),
          y: y - (diamond && dy ? dy * Math.abs(offset) * n.h / n.w : 0)
        };
        values.push({ side, x, y, p, start, position, cost });
      }
    }
    return values;
  }

  function route(edge) {
    const a = nodes[edge.a], b = nodes[edge.b];
    const starts = ports(a,b,edge,false), ends = ports(b,a,edge,true);
    const endMap = new Map(ends.map(cell => [cell.position,cell]));
    const heuristic = (x,y) => Math.max(0, Math.abs(x-b.gx)-b.w/2-2) + Math.max(0, Math.abs(y-b.gy)-b.h/2-2);
    distances.fill(Infinity);
    // Include approach direction in the search state to price every bend and
    // keep the final segment aligned with the destination port.
    const heap = new Heap();
    for (const [i, begin] of starts.entries()) {
      const id = begin.position*4 + begin.side;
      if (begin.cost >= distances[id]) continue;
      distances[id] = begin.cost;
      parents[id] = -i-1;
      heap.push(begin.cost + heuristic(begin.p.x,begin.p.y),id);
    }

    let best = Infinity, terminal = -1, endpoint = null;
    while (heap.items.length) {
      const [estimate,id] = heap.take();
      if (estimate >= best) break;
      const cell = id >> 2, direction = id % 4;
      const {x,y} = coordinates(cell);
      if (estimate > distances[id] + heuristic(x,y) + .01) continue;
      const end = endMap.get(cell);
      if (end && (edge.a !== edge.b || parents[id] >= 0) && direction !== end.side) {
        const cost = distances[id] + end.cost + (direction === (end.side+2)%4 ? 0 : 5);
        if (cost < best) {
          best = cost;
          terminal = id;
          endpoint = end;
        }
      }
      for (const [side,[dx,dy]] of DIR.entries()) {
        if (side === (direction+2)%4) continue;
        const nextX = x+dx, nextY = y+dy;
        if (nextX <= MARGIN || nextX >= scene.right || nextY <= scene.top || nextY >= scene.bottom) continue;
        const next = flat(nextX,nextY);
        if (occupied[next]) continue;
        const along = dx ? horizontal : vertical;
        const across = dx ? vertical : horizontal;
        const overlap = along[cell] && along[next] ? 500 : 0;
        const beside = dx ? width : 1;
        const near = along[next-beside] || along[next+beside] ? 1.25 : 0;
        const cross = across[next] ? 65 : 0;
        const reversed = !edge.back && dy < 0 && b.gy > a.gy + 3 ? 1.8 : 0;
        const cost = distances[id] + 1 + (direction === side ? 0 : 4.5) + overlap + near + cross + reversed;
        const state = next*4 + side;
        if (cost >= distances[state]) continue;
        distances[state] = cost;
        parents[state] = id;
        heap.push(cost + heuristic(nextX,nextY),state);
      }
    }
    if (terminal < 0) return null;
    const cells = [];
    let last = terminal;
    while (last >= 0) {
      cells.push(coordinates(last >> 2));
      last = parents[last];
    }
    const start = starts[-last-1];
    cells.push({ x: start.x, y: start.y });
    cells.reverse();
    cells.push({ x: endpoint.x, y: endpoint.y });
    portsUsed[flat(start.x,start.y)]++;
    portsUsed[flat(endpoint.x,endpoint.y)]++;
    for (let i=1;i<cells.length;i++) {
      const p=cells[i-1], q=cells[i], dx=Math.sign(q.x-p.x), dy=Math.sign(q.y-p.y);
      if (dx && dy) throw Error('Diagonal route');
      const use=dx ? horizontal : vertical;
      for(let x=p.x,y=p.y; x!==q.x || y!==q.y; x+=dx,y+=dy) use[flat(x,y)]++;
      use[flat(q.x,q.y)]++;
    }
    cells[0] = start.start;
    cells[cells.length-1] = endpoint.start;
    return removeRedundant(cells).map(({x,y})=>({x:x*GRID,y:y*GRID}));
  }

  const routeLength = e => Math.abs(nodes[e.a].gx-nodes[e.b].gx) + Math.abs(nodes[e.a].gy-nodes[e.b].gy);
  const pending = arrows.slice().sort((a,b) => Number(a.back)-Number(b.back) ||
    Number(Boolean(b.guard))-Number(Boolean(a.guard)) || routeLength(a)-routeLength(b));
  for (const edge of pending) {
    edge.points = route(edge);
    if (!edge.points) return false;
  }
  return true;
}

const rectIntersects = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;

function reserveGuards(nodes, edges, scene) {
  const segments = edges.flatMap(e => e.points.slice(1).map((b,i) => {
    const a = e.points[i];
    return { e, i, a, b, h:a.y===b.y, length:Math.abs(b.x-a.x)+Math.abs(b.y-a.y),
      rect:{x:Math.min(a.x,b.x)-3,y:Math.min(a.y,b.y)-3,w:Math.abs(b.x-a.x)+6,h:Math.abs(b.y-a.y)+6} };
  }));
  const boxes = nodes.map(n => {
    const [x,y,right,bottom] = nodeBox(n).map(p=>p*GRID);
    return {x:x-5,y:y-5,w:right-x+10,h:bottom-y+10};
  });

  function candidates(edge, lines) {
    const w = Math.ceil(Math.max(...lines.map(line => textWidth(line,14)))) + 20;
    const h = lines.length * 17 + 10;
    let best;
    for (const segment of segments.filter(s=>s.e===edge)) {
      if (segment.length < 21) continue;
      const { a,b,h: horizontal,length,i } = segment;
      for (const fraction of [.5,.45,.32,.6,.16,.78,.9,.07,.24,.53,.69,.97]) {
        for (const direction of [0,1,-1]) {
          for (const gap of direction ? [7,15,28,44,60] : [0]) {
            const x = a.x+(b.x-a.x)*fraction + (horizontal ? 0 : direction*(w/2+gap));
            const y = a.y+(b.y-a.y)*fraction + (horizontal ? direction*(h/2+gap) : 0);
            const box = {x:x-w/2,y:y-h/2,w,h};
            if (box.x < MARGIN*GRID+3 || box.x+w>scene.right*GRID-3 || box.y<scene.top*GRID+3 || box.y+h>scene.bottom*GRID-3) continue;
            if (boxes.some(r=>rectIntersects(box,r))) continue;
            if (direction === 0 && Math.min(fraction,1-fraction)*length < (horizontal ? w : h)/2+12) continue;
            if (segments.some(s=>!(direction===0 && s===segment) && rectIntersects(box,s.rect))) continue;
            // Prefer a label along the vertical drop above the destination.
            const score = i*2 + Math.abs(.5-fraction)*18 + gap*.8 +
              (horizontal ? 4 : 0) + Math.max(0,(horizontal?w:h)-length)*.33;
            if (!best || score < best.score) best = {box,score};
          }
        }
      }
    }
    return best?.box;
  }

  // Reserve long conditions first. Keep the complete wording on the arrow.
  const guards = edges.filter(e=>tidy(e.guard)).sort((a,b)=>b.guard.length-a.guard.length);
  for (const edge of guards) {
    const text = tidy(edge.guard);
    let found;
    for (const width of [190, 154, 230, 114, 88]) {
      const lines = wrapText(text,width,14);
      const box = candidates(edge,lines);
      if (box) { found = {lines,box}; break; }
    }
    if (!found) return false;
    edge.guardLines = found.lines;
    edge.labelRect = found.box;
    boxes.push({x:found.box.x-4,y:found.box.y-4,w:found.box.w+8,h:found.box.h+8});
  }
  return true;
}

function layoutSwimlanes(model, responsibilities, compact = false) {
  for (const wide of [0,1,2]) {
    const nodes = shapeRows(model,responsibilities,compact);
    const arrows = activityRanks(nodes,model.edges);
    const scene = placeNodes(nodes,wide,compact);
    if (!routeEdges(nodes,arrows,scene)) continue;
    if (!reserveGuards(nodes,arrows,scene)) continue;

    let width = (scene.right+MARGIN)*GRID;
    if (compact) {
      // Remove only the unused routing gutters. A loop or a condition can
      // extend beyond the widest row of actions.
      const xs = nodes.flatMap(n=>[(n.gx-n.w/2)*GRID, (n.gx+n.w/2)*GRID]);
      for (const edge of arrows) {
        xs.push(...edge.points.map(p=>p.x));
        if (edge.labelRect) xs.push(edge.labelRect.x,edge.labelRect.x+edge.labelRect.w);
      }
      const left = Math.floor(Math.min(...xs))-28;
      width = Math.ceil(Math.max(...xs))-left+28;
      for (const n of nodes) n.gx -= left / GRID;
      for (const edge of arrows) {
        edge.points.forEach(p=>p.x-=left);
        if (edge.labelRect) edge.labelRect.x -= left;
      }
    }
    const frameHeight = scene.bottom*GRID;
    return {
      width, height: frameHeight+MARGIN*GRID, compact,
      headerHeight: HEADER*GRID,
      lanes:scene.lanes.map(l=>({label:l.label,x:l.x*GRID,y:LANE_TOP*GRID,width:l.width*GRID,height:frameHeight-LANE_TOP*GRID})),
      nodes:nodes.map(n=>({id:n.id,type:n.type,label:n.label,role:n.role,x:(n.gx-n.w/2)*GRID,y:(n.gy-n.h/2)*GRID,w:n.w*GRID,h:n.h*GRID,lines:n.lines,actorLines:n.actorLines})),
      edges:arrows.map(e=>({from:e.from,to:e.to,guard:e.guard,back:e.back,points:e.points,guardLines:e.guardLines,labelRect:e.labelRect}))
    };
  }
  throw Error(model.id + ': failed to lay out all activity edges and guards');
}

module.exports = layoutSwimlanes;
