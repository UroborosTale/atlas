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
    const required = rows.map((size, i) => 2 * (Math.abs(offsets[i]) + 11) * width / (width - size - 13));
    const h = evenUnits(Math.max(80, ...required, rows.length * 22 + 28));
    const w = width / GRID;
    const score = h + .72 * w;
    if (!best || score < best.score) best = { w, h, lines, actorLines, score };
  }
  if (!best) throw Error('Cannot fit decision: ' + label);
  return best;
}

function shapeRows(model, responsibilities, compact, smallMerge = compact) {
  return model.nodes.map(([id, type, label], order) => {
    const role = responsibilities.get(id);
    if (!role) throw Error(model.id + ': no lane for ' + id);
    const node = { id, type, label: label || '', role, order };
    const actor = compact && role !== FLOW ? role : '';
    if (type === 'decision') return { ...node, ...questionShape(label, actor) };
    if (type === 'merge') {
      // Extra entry points need their own stretch of the diamond's outline.
      const degree = model.edges.filter(([a,b]) => a === id || b === id).length;
      const size = degree <= 3 || (smallMerge && degree === 4) ? 4 : degree <= 6 ? 8 : 12;
      return { ...node, w:size, h:size, lines:[], actorLines:[] };
    }
    if (['start','end'].includes(type)) return { ...node, w:4, h:4, lines:[], actorLines:[] };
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

// Put frequently interacting roles close to each other. Keep the role
// containing the initial node on the left by default. Keep the order on ties.
function orderLanes(lanes,nodes,arrows,moveStart) {
  function cost() {
    const centers = new Map();
    let x = 0;
    for (const lane of lanes) {
      centers.set(lane.label,x+lane.width/2);
      x += lane.width;
    }
    return arrows.reduce((sum,e) =>
      sum + Math.abs(centers.get(nodes[e.a].role) - centers.get(nodes[e.b].role)),0);
  }
  let best = cost();
  for (let pass=0; pass<lanes.length; pass++) {
    const initial = best;
    for (let i=moveStart ? 0 : 1;i<lanes.length;i++) {
      for (let j=i+1;j<lanes.length;j++) {
        [lanes[i],lanes[j]] = [lanes[j],lanes[i]];
        const value = cost();
        if (value < best) best = value;
        else [lanes[i],lanes[j]] = [lanes[j],lanes[i]];
      }
    }
    if (initial === best) break;
  }
  let x = MARGIN;
  for (const lane of lanes) { lane.x = x; x += lane.width; }
}

// Align siblings with their predecessors, keeping the minimum gap. Groups
// that would overlap are shifted together before clamping to the lane.
function alignRow(row, lane, gap, gutter) {
  const groups = [];
  let offset = 0;
  for (const node of row) {
    node.offset = offset + node.w/2;
    offset += node.w + gap;
    groups.push({items:[node],mean:node.aim-node.offset});
    while (groups.length>1 && groups.at(-2).mean > groups.at(-1).mean) {
      const b = groups.pop(), a = groups.pop();
      const items = [...a.items,...b.items];
      groups.push({items,mean:(a.mean*a.items.length+b.mean*b.items.length)/items.length});
    }
  }
  const low = lane.x + gutter, high = lane.x + lane.width - gutter - offset + gap;
  for (const group of groups) {
    const left = Math.max(low,Math.min(high,Math.round(group.mean)));
    for (const node of group.items) node.gx = left + node.offset;
  }
}

function placeNodes(nodes, wide, compact, arrows, strategy, settings = {}) {
  const aligned = strategy !== 'centered';
  const top = compact ? 1 : LANE_TOP + HEADER;
  const keys = compact ? [''] : [...new Set(nodes.slice().sort((a,b) => a.rank-b.rank || a.order-b.order).map(n => n.role))];
  if (!compact && settings.laneOrder) {
    const order = settings.laneOrder.map(id=>nodes.find(n=>n.id===id).role);
    keys.sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  }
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
    if (aligned && compact && groups.every(row => row.reduce((sum,n)=>sum+n.w+colGap,-colGap) <= 132)) {
      lane.columns = Math.max(...groups.map(row=>row.length));
    }
    const width = Math.max(...groups.map(group =>
      group.map(n=>n.w).sort((a,b)=>b-a).slice(0,lane.columns).reduce((a,b)=>a+b) +
      (Math.min(group.length,lane.columns) - 1) * colGap)) + 2 * sideGutter;
    lane.width = width;
    lane.x = x;
    x += width;
  }

  if (strategy === 'aligned' && !compact) orderLanes(lanes,nodes,arrows,settings.moveStart);
  const incoming = new Map(nodes.map(n=>[n,[]]));
  for (const edge of arrows) if (!edge.back) incoming.get(nodes[edge.b]).push(nodes[edge.a]);
  const maxRank = Math.max(...nodes.map(n => n.rank));
  let y = top + (wide ? 7 : 4);
  for (let rank = 0; rank <= maxRank; rank++) {
    const active = lanes.filter(lane => lane.ranks.has(rank));
    if (aligned) for (const lane of active) {
      const group = lane.ranks.get(rank);
      for (const n of group) {
        const parents = incoming.get(n);
        const middle = lane.x + lane.width/2;
        const weights = parents.map(p=>1/(n.rank-p.rank));
        const total = weights.reduce((sum,w)=>sum+w,0);
        const target = total ? parents.reduce((sum,p,i)=>sum+p.gx*weights[i],0)/total : middle;
        n.aim = compact || group.length>1 ? target : middle;
        if (compact && n.type === 'merge' && parents.length % 2 === 1) {
          n.aim = parents.map(p=>p.gx).sort((a,b)=>a-b)[Math.floor(parents.length/2)];
        }
      }
      group.sort((a,b)=>a.aim-b.aim || (compact && strategy === 'alternate' ? b.order-a.order : a.order-b.order));
    }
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
        if (aligned && batch.length) alignRow(batch,lane,colGap,sideGutter);
      }
      y += rowHeight + (row < maxRows - 1 ? (wide ? 8 : 6) : 0);
    }
    // Four or more alternatives need room for several labelled exits.
    const fan = !compact && active.some(lane=>lane.ranks.get(rank).some(n=>
      n.type==='decision' && arrows.filter(e=>nodes[e.a]===n).length>=4));
    y += wide ? 11 + wide * 3 : fan ? 18 : hasDecision ? (settings.decisionGap || 12) : 7;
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

function routeEdges(nodes, arrows, scene, compact, priority) {
  const width = scene.right + 1, height = scene.bottom + 1;
  const flat = (x,y) => y * width + x;
  const coordinates = id => ({ x: id % width, y: Math.floor(id / width) });
  const occupied = new Uint8Array(width * height);
  const horizontal = new Uint8Array(width * height);
  const vertical = new Uint8Array(width * height);
  const portsUsed = new Uint8Array(width * height);
  const exits = new Map(nodes.map(n=>[n,[0,0,0,0]]));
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
      const offsets = n.type === 'merge' ? (n.w > 8 || (n.w === 8 && dy) ? [0,-2,2] : [0]) : ['start','end'].includes(n.type) ? [0] :
        n.type === 'decision' ? [0,-2,2] : [0,-2,2,-4,4,-7,7];
      if (priority === 'spread' && !dx && n.type === 'decision' && !inbound) offsets.push(-9,9);
      if (!dx && Math.abs(px) === 1 && (n.type === 'action' || n.type === 'call')) offsets.push(dy*px);
      for (const offset of offsets) {
        if (Math.abs(offset) > (dx ? n.h : n.w)/2 - 1) continue;
        const x = n.gx + dx*n.w/2 + dy*offset;
        const y = n.gy + dy*n.h/2 + dx*offset;
        const p = { x: x + dx * 2, y: y + dy * 2 };
        const position = flat(p.x,p.y);
        if (occupied[position]) continue;
        if (portsUsed[flat(x,y)]) continue;
        const nudge = offset ? 3 + Math.abs(offset) * 1.4 : 0;
        const bottomEntry = n.type === 'merge' && inbound && side === 1 && !edge.back;
        const crowded = priority === 'guards' && !inbound && edge.guard && exits.get(n)[side];
        const cost = Number(crowded)*(compact ? 80 : 38) + Number(outOfFlow) * 18 + Number(before && !forward) * 8 + nudge + Number(bottomEntry)*45;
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
        const cost = distances[id] + end.cost + (direction === (end.side+2)%4 ? 0 : 9);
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
        const near = along[next-beside] || along[next+beside] ? 4 : 0;
        const cross = across[next] ? 75 : 0;
        const reversed = !edge.back && dy < 0 && b.gy > a.gy + 3 ? 8 : 0;
        const cost = distances[id] + 1 + (direction === side ? 0 : parents[id] < 0 ? 8 : 5.5) + overlap + near + cross + reversed;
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
    exits.get(a)[start.side]++;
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
  const weight = edge => priority === 'direct' ? Number(nodes[edge.a].gx !== nodes[edge.b].gx) :
    priority === 'short' ? 0 : Number(!edge.guard);
  const pending = arrows.slice().sort((a,b) => Number(a.back)-Number(b.back) ||
    weight(a)-weight(b) || routeLength(a)-routeLength(b));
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
    let distance = 0;
    for (const segment of segments.filter(s=>s.e===edge)) {
      const prefix = distance;
      distance += segment.length;
      if (segment.length < 21) continue;
      const { a,b,h: horizontal,length,i } = segment;
      const advance = Math.min(.5,((horizontal ? w : h)/2+38)/length);
      const allowance = ((horizontal?w:h)/2+13)/length;
      for (const fraction of [.5,advance,.45,.32,.6,.16,.78,.9,.07,.24,.53,.69,.97,allowance,1-allowance]) {
        if (fraction<=0 || fraction>=1) continue;
        for (const direction of [0,1,-1]) {
          const half = (horizontal ? h : w)/2;
          // Adjacent exits from one decision may run in parallel. Let the
          // condition sit off centre as long as its line still meets the box.
          for (const shift of direction ? [half*.45,half-10,half+7] : [0]) {
            const inline = shift < half;
            const x = a.x+(b.x-a.x)*fraction + (horizontal ? 0 : direction*shift);
            const y = a.y+(b.y-a.y)*fraction + (horizontal ? direction*shift : 0);
            const box = {x:x-w/2,y:y-h/2,w,h};
            if (box.x < MARGIN*GRID+3 || box.x+w>scene.right*GRID-3 || box.y<scene.top*GRID+3 || box.y+h>scene.bottom*GRID-3) continue;
            if (boxes.some(r=>rectIntersects(box,r))) continue;
            if (inline && Math.min(fraction,1-fraction)*length < (horizontal ? w : h)/2+12) continue;
            if (segments.some(s=>!(inline && s===segment) && rectIntersects(box,s.rect))) continue;
            // Anchor near the decision, even on a long detour. A centred
            // label interrupts just its own line and cannot float between two.
            const along = prefix + length*fraction;
            const clearance = 10;
            const margin = {x:box.x-clearance,y:box.y-clearance,w:w+2*clearance,h:h+2*clearance};
            if (!inline && segments.some(s=>s.e!==edge && rectIntersects(margin,s.rect))) continue;
            const penalty = inline ? (shift === 0 ? 0 : 7 + shift/half*12) : 31;
            const score = i + Math.abs(.5-fraction)*10 + penalty + Math.max(0,along-130)*.115 +
              (horizontal ? 6 : 0) + Math.max(0,(horizontal?w:h)-length)*.18;
            if (!best || score < best.score) best = {box,score};
          }
        }
      }
    }
    return best;
  }

  // Reserve long conditions first. Keep the complete wording on the arrow.
  const guards = edges.filter(e=>tidy(e.guard)).sort((a,b)=>b.guard.length-a.guard.length);
  const nodeCount = boxes.length;
  for (let attempt=0; attempt<3; attempt++) {
    boxes.length = nodeCount;
    const failed = guards.find(edge => !place(edge));
    if (!failed) return true;
    if (failed === guards[0]) break;
    guards.splice(guards.indexOf(failed),1);
    guards.unshift(failed);
  }
  return false;

  function place(edge) {
    const text = tidy(edge.guard);
    let found;
    for (const width of [190, 154, 230, 114, 88]) {
      const lines = wrapText(text,width,14);
      const match = candidates(edge,lines);
      if (!match) continue;
      const score = match.score + lines.length*4;
      if (!found || found.score > score) found = {lines, box:match.box, score};
      if (match.score < 12) break;
    }
    if (!found) return false;
    edge.guardLines = found.lines;
    edge.labelRect = found.box;
    boxes.push({x:found.box.x-4,y:found.box.y-4,w:found.box.w+8,h:found.box.h+8});
    return true;
  }
}

// Compare complete routes: an attractive row order can still send a
// connector around a terminal node, or across half a dozen other branches.
function quality(edges, scene) {
  const segments = [];
  let crossings = 0, cost = (scene.right + scene.bottom)*3;
  for (const e of edges) {
    let walked = 0, captionAt = Infinity;
    const label = e.labelRect;
    cost += (e.points.length-2)*32;
    for (let i=1;i<e.points.length;i++) {
      const a=e.points[i-1], b=e.points[i];
      const x=Math.min(a.x,b.x), y=Math.min(a.y,b.y), w=Math.abs(a.x-b.x), h=Math.abs(a.y-b.y);
      if (!e.back && b.y<a.y) cost += 160+2*h;
      if (i===e.points.length-1 && w+h<22) cost += 24;
      for (const s of segments) {
        if (s.edge===e) continue;
        if (!!w !== !!s.w) {
          if (x<=s.x+s.w && s.x<=x+w && y<=s.y+s.h && s.y<=y+h) crossings++;
        } else if (w ? Math.abs(y-s.y)<12 && Math.min(x+w,s.x+s.w)-Math.max(x,s.x)>16 :
                       Math.abs(x-s.x)<12 && Math.min(y+h,s.y+s.h)-Math.max(y,s.y)>16) cost += 190;
      }
      segments.push({x,y,w,h,edge:e});
      if (label && label.x<=x+w+8 && label.x+label.w>=x-8 && label.y<=y+h+8 && label.y+label.h>=y-8) {
        captionAt = Math.min(captionAt,walked + (w ? Math.abs(label.x+label.w/2-a.x) : Math.abs(label.y+label.h/2-a.y)));
      }
      walked += w+h;
    }
    cost += walked;
    if (label) cost += Math.max(0,captionAt-190)*1.5;
  }
  return {cost:cost+crossings*690,crossings};
}

// Reviewed layouts for the branches where the shortest route introduced
// extra crossings. Hints affect placement only. If a changed model no longer
// fits, try the general layout search instead of dropping a guard or edge.
const reviewed = {
  flow: {
    '00.2-quotes': {order:'aligned', priority:'direct', wide:1},
    '08-choose': {order:'aligned', priority:'guards', wide:1},
    '08-reset': {order:'aligned', priority:'guards', decisionGap:26},
    '09.2-operation': {order:'aligned', priority:'direct', wide:1},
    '14.3-command': {order:'centered', priority:'guards', wide:1},
    '14.S1-draft': {order:'aligned', priority:'direct', wide:1, decisionGap:16},
    '14.S1-settlement': {order:'aligned', priority:'direct', decisionGap:22},
    '00.2': {order:'alternate', priority:'direct'},
    '03.2': {order:'centered', priority:'direct', decisionGap:16},
    '14.3': {order:'centered', priority:'direct', smallMerge:false},
    '14.4': {order:'aligned', priority:'guards'},
    '19.2': {order:'aligned', priority:'direct', smallMerge:false}
  },
  lanes: {
    '03.0': {order:'alternate', priority:'direct', laneOrder:['desktop','operator','s','single','assign','service','save']},
    '21.3': {order:'alternate', priority:'direct', laneOrder:['trade','quote','s']},
    '21.3-event': {order:'aligned', priority:'guards'},
    '21.3-quotes': {order:'aligned', priority:'guards'},
    '03.1-search': {order:'aligned', priority:'spread'},
    '08-screen': {order:'aligned', priority:'direct', wide:2},
    '08-reset': {order:'aligned', priority:'short', decisionGap:16},
    '11.1-create': {order:'aligned', priority:'direct', decisionGap:16},
    '14.3-edit': {order:'centered', priority:'direct', laneOrder:['delete','riskRefresh','m-edits']},
    '16.1-command': {order:'centered', priority:'direct', laneOrder:['initTimer','cmd','initAdmin','pick','act']},
    '00.1': {order:'aligned', priority:'direct', moveStart:true},
    '00.2': {order:'centered', priority:'direct', smallMerge:true},
    '02.3': {order:'centered', priority:'guards'},
    '11.1': {order:'aligned', priority:'direct', smallMerge:true, moveStart:true}
  }
};

function chooseLayout(model, responsibilities, compact) {
  const hint = reviewed[compact?'flow':'lanes'][model.id];
  if (hint) {
    const nodes = shapeRows(model,responsibilities,compact,hint.smallMerge);
    const arrows = activityRanks(nodes,model.edges);
    const scene = placeNodes(nodes,hint.wide || 0,compact,arrows,hint.order,hint);
    if (routeEdges(nodes,arrows,scene,compact,hint.priority) && reserveGuards(nodes,arrows,scene)) {
      return {nodes,arrows,scene};
    }
  }
  for (const wide of [0,1,2]) {
    const tried = new Set();
    let best;
    for (const strategy of ['aligned','centered','alternate']) {
      const nodes = shapeRows(model,responsibilities,compact);
      const arrows = activityRanks(nodes,model.edges);
      const scene = placeNodes(nodes,wide,compact,arrows,strategy);
      const key = nodes.map(n=>n.gx+':'+n.gy).join('/');
      if (tried.has(key)) continue;
      tried.add(key);
      // Reserving direct runs first helps when connectors weave through
      // several lanes. In dense decisions the labels may need priority.
      for (const priority of ['direct','short','guards','spread']) {
        if (priority === 'spread' && best?.crossings<3) continue;
        const trial = arrows.map(edge=>({...edge}));
        if (!routeEdges(nodes,trial,scene,compact,priority) || !reserveGuards(nodes,trial,scene)) continue;
        const {cost,crossings} = quality(trial,scene);
        // Prefer the catalogue order when two layouts are similarly clear.
        const score = cost + (strategy==='alternate' && compact ? 450 : 0);
        if (!best || score<best.cost) best = {nodes,arrows:trial,scene,cost:score,crossings};
        if (!best.crossings) return best;
      }
    }
    if (best) return best;
  }
  throw Error(model.id + ': failed to lay out all activity edges and guards');
}

// Preserve the same handoffs in the whole diagram and the editable file.
function alignHandoffs(id, box) {
  const nodes = Object.fromEntries(box.nodes.map(n => [n.id,n]));
  const link = from => box.edges.find(e => e.from === from);
  if (id === '03.0') {
    // The standalone worker enters the join on the left, the farm on the right.
    const {single,ready} = nodes;
    const x = single.x - 24, y = ready.y + ready.h/2;
    const port = single.x + single.w/2, bottom = single.y + single.h;
    link('single').points = [{x:port,y:bottom},{x:port,y:bottom+40},{x,y:bottom+40},{x,y},{x:ready.x,y}];
  } else if (id === '21.3') {
    // The summary and the trade travel in opposite directions, on separate rows.
    const {summary,show,trade,account,e} = nodes;
    show.y = summary.y;
    trade.y = account.y;
    e.y = show.y + show.h + 40;
    const top = show.y + show.h/2, bottom = trade.y + trade.h/2, x = show.x + show.w/2;
    link('summary').points = [{x:summary.x,y:top},{x:show.x+show.w,y:top}];
    link('show').points = [{x,y:show.y+show.h},{x,y:e.y}];
    link('trade').points = [{x:trade.x+trade.w,y:bottom},{x:account.x,y:bottom}];
    const input = box.edges.find(edge => edge.to === 'trade');
    const start = input.points[0];
    input.points = [start,{x:trade.x-24,y:start.y},{x:trade.x-24,y:bottom},{x:trade.x,y:bottom}];
  }
}

function layoutSwimlanes(model, responsibilities, compact = false) {
  const {nodes,arrows,scene} = chooseLayout(model,responsibilities,compact);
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
  const box = {
    width, height: frameHeight+MARGIN*GRID, compact,
    headerHeight: HEADER*GRID,
    lanes:scene.lanes.map(l=>({label:l.label,x:l.x*GRID,y:LANE_TOP*GRID,width:l.width*GRID,height:frameHeight-LANE_TOP*GRID})),
    nodes:nodes.map(n=>({id:n.id,type:n.type,label:n.label,role:n.role,x:(n.gx-n.w/2)*GRID,y:(n.gy-n.h/2)*GRID,w:n.w*GRID,h:n.h*GRID,lines:n.lines,actorLines:n.actorLines})),
    edges:arrows.map(e=>({from:e.from,to:e.to,guard:e.guard,back:e.back,points:e.points,guardLines:e.guardLines,labelRect:e.labelRect}))
  };
  if (!compact && (model.id === '03.0' || model.id === '21.3')) alignHandoffs(model.id, box);
  return box;
}

module.exports = layoutSwimlanes;
