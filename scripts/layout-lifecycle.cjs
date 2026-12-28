'use strict';

const layout = require('./layout-uml-swimlanes.cjs');

// The lifecycle graphs revisit the same state through several independent
// commands. Keep the labels and sizes chosen by the common text engine.
module.exports = function layoutLifecycle(model, roles, compact = false) {
  const box = layout(model, roles, compact);
  const links = new Map(box.edges.map(e=>[e.from+'>'+e.to,e]));
  function route(key, points, caption) {
    const edge = links.get(key);
    edge.points = points.map(([x,y])=>({x,y}));
    if (caption) {
      const r = edge.labelRect;
      r.x = caption[0]-r.w/2;
      r.y = caption[1]-r.h/2;
    }
  }

  if (model.id==='14.S2') {
    // The full fill branch goes around the book update, not through its loop.
    if (compact) {
      route('remaining>filled',[[356,1048],[28,1048],[28,1728],[420,1728],[420,1704]],[204,1048]);
      route('rejected>f',[[324,760],[324,932],[6,932],[6,1776],[460,1776]]);
    }
    return box;
  }
  if (model.id!=='14.S1') return box;

  const nodes = Object.fromEntries(box.nodes.map(n=>[n.id,n]));
  function place(id, cx, cy) {
    const n = nodes[id];
    n.x = cx - n.w/2;
    n.y = cy - n.h/2;
  }
  const top = id=>nodes[id].y;
  const bottom = id=>nodes[id].y+nodes[id].h;
  const left = id=>nodes[id].x;
  const right = id=>nodes[id].x+nodes[id].w;
  // A second output on a sloping gateway edge.
  const side = (id, x, sign=1)=>{
    const n = nodes[id];
    return n.y+n.h/2+sign*n.h/2*(1-Math.abs(x-n.x-n.w/2)*2/n.w);
  };
  place('i',300,210);
  place('draft',300,330);
  place('void',300,470);
  place('f',300,572);
  place('delete',300,660);
  place('draftEvent',790,660);
  place('open',300,948);
  place('quotes',compact?300:-112,1100);
  place('openEvent',790,1260);
  place('paused',300,1510);
  place('pauseEvent',790,1680);
  place('closed',300,1960);
  place('closeEvent',790,2130);
  place('resolve',300,2420);
  place('pending',790,2540);
  place('windowEvent',790,2760);
  place('extend',300,2650);
  place('paid',300,2930);
  place('paidEvent',790,3130);
  place('rollback',300,3300);
  place('finishPaid',790,3330);

  route('i>draft',[[300,226],[300,top('draft')]]);
  route('draft>draftEvent',[[428,330],[790,330],[790,top('draftEvent')]]);
  route('draftEvent>delete',[[left('draftEvent'),660],[428,660]],[550,660]);
  route('delete>f',[[300,top('delete')],[300,588]]);
  route('void>f',[[300,bottom('void')],[300,556]]);
  route('draftEvent>void',[[712,side('draftEvent',712,-1)],[712,470],[428,470]],[568,470]);
  const outer = compact ? 56 : -268;
  route('draftEvent>closed',[[712,side('draftEvent',712)],[712,744],[outer,744],[outer,1960],[172,1960]],[540,744]);
  route('draftEvent>paused',[[756,side('draftEvent',756)],[756,804],[outer+24,804],[outer+24,1510],[172,1510]],[540,804]);
  route('draftEvent>open',[[790,bottom('draftEvent')],[790,864],[300,864],[300,top('open')]],[540,864]);
  if (compact) {
    route('open>quotes',[[300,bottom('open')],[300,top('quotes')]]);
    route('quotes>openEvent',[[428,1100],[790,1100],[790,top('openEvent')]]);
  } else {
    route('open>quotes',[[172,948],[-112,948],[-112,top('quotes')]]);
    route('quotes>openEvent',[[16,1100],[790,1100],[790,top('openEvent')]]);
  }
  route('openEvent>closed',[[left('openEvent'),1260],[132,1260],[132,1940],[172,1940]],[310,1260]);
  route('openEvent>paused',[[790,bottom('openEvent')],[790,1410],[300,1410],[300,top('paused')]],[308,1410]);
  route('paused>pauseEvent',[[428,1510],[790,1510],[790,top('pauseEvent')]]);
  route('pauseEvent>open',[[left('pauseEvent'),1680],[108,1680],[108,1024],[204,1024],[204,bottom('open')]],[464,1680]);
  route('pauseEvent>closed',[[790,bottom('pauseEvent')],[790,1830],[300,1830],[300,top('closed')]],[365,1830]);
  route('closed>closeEvent',[[428,1960],[790,1960],[790,top('closeEvent')]]);
  route('closeEvent>paused',[[left('closeEvent'),2130],[612,2130],[612,1604],[396,1604],[396,bottom('paused')]],[612,2010]);
  route('closeEvent>open',[[720,side('closeEvent',720)],[720,2250],[outer-24,2250],[outer-24,886],[196,886],[196,top('open')]],[500,2250]);

  // Keep the four cancellation branches in a nested outer channel. Settlement
  // branches run downwards in the opposite direction towards a single task.
  for (const [i,id] of ['openEvent','pauseEvent','closeEvent'].entries()) {
    const cy = nodes[id].y+nodes[id].h/2;
    const x = 1224 + 20*i, y = 152 - 24*i, entry = 144 - 24*i;
    route(id+'>void',[[866,side(id,866,-1)],[866,cy-104],[x,cy-104],[x,y],[entry,y],[entry,450+20*i],[172,450+20*i]],[1048,cy-104]);
    const channel = 1200 - 20*i, row = 2444 - 24*i;
    route(id+'>resolve',[[right(id),cy],[channel,cy],[channel,row],[428,row]],[1054,cy]);
  }
  route('resolve>pending',[[300,bottom('resolve')],[300,2540],[662,2540]]);
  route('pending>windowEvent',[[790,bottom('pending')],[790,top('windowEvent')]]);
  route('windowEvent>extend',[[left('windowEvent'),2760],[300,2760],[300,bottom('extend')]],[504,2760]);
  route('extend>pending',[[428,2650],[688,2650],[688,bottom('pending')]]);
  route('windowEvent>paid',[[790,bottom('windowEvent')],[790,2930],[428,2930]],[599,2930]);
  route('paid>paidEvent',[[300,bottom('paid')],[300,3018],[790,3018],[790,top('paidEvent')]]);
  route('windowEvent>rollback',[[right('windowEvent'),2760],[1080,2760],[1080,3420],[300,3420],[300,bottom('rollback')]],[1080,2930]);
  route('paidEvent>rollback',[[left('paidEvent'),3130],[300,3130],[300,top('rollback')]],[500,3130]);
  route('paidEvent>finishPaid',[[790,bottom('paidEvent')],[790,3314]],[790,3260]);
  route('rollback>closed',[[172,3300],[outer-48,3300],[outer-48,1980],[172,1980]]);

  const shift = compact?32:356;
  box.width = 1316 + shift;
  box.height = 3480;
  if (!compact) {
    box.lanes = [['quotes',-324,356],['open',32,558],['openEvent',590,694]]
      .map(([id,x,width])=>({label:nodes[id].role,x:x+shift,y:16,width,height:3432}));
  }
  for (const node of box.nodes) node.x += shift;
  for (const e of box.edges) {
    for (const p of e.points) p.x += shift;
    if (e.labelRect) e.labelRect.x += shift;
  }
  return box;
};
