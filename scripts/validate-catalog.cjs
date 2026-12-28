'use strict';

const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { resolve, sep } = require('node:path');
const responsibilities = require('./uml-responsibilities.cjs');

global.window = {};
require('../dist/catalog.js');
require('../dist/registry.js');
require('../dist/parts.js');
require('../dist/part-view.js');

const atlas = window.ATLAS_DATA;
const plans = window.AtlasParts.byModel;
const fullCrossings = [];
const canonical = window.PROCESS_CATALOG;
const indexes = {};
const named = ['sections', 'models', 'processes', 'routes', 'relations', 'sectionRelations', 'routeTransitions'];
for (const name of named) {
  const entries = atlas[name];
  assert.ok(entries.length > 0, 'Нет объектов: ' + name);
  indexes[name] = new Map(entries.map(item => [item.id, item]));
  assert.equal(indexes[name].size, entries.length, 'Повторяющийся идентификатор: ' + name);
  assert.ok(entries.every(item => item.id), 'Объект без идентификатора: ' + name);
}

for (const section of atlas.sections) {
  const processes = atlas.processes.filter(item => item.sectionId === section.id);
  const models = atlas.models.filter(item => item.sectionId === section.id);
  assert.deepEqual(section.processIds, processes.map(item => item.id), section.id + ': процессы');
  assert.deepEqual(section.modelIds, models.map(item => item.id), section.id + ': модели');
}

for (const process of atlas.processes) {
  assert.ok(/^[a-z][a-z0-9-]+$/.test(process.id), process.id + ': идентификатор');
  assert.ok(indexes.sections.has(process.sectionId), process.id + ': раздел');
  assert.equal(new Set(process.modelIds).size, process.modelIds.length, process.id + ': модели');
  assert.ok(process.primaryModelIds.length, process.id + ': основные модели');
  for (const id of process.primaryModelIds) {
    assert.ok(process.modelIds.includes(id), process.id + ': основная модель ' + id);
    const model = indexes.models.get(id);
    assert.equal(model.sectionId, process.sectionId, process.id + ': раздел модели ' + id);
    assert.equal(model.coverage, 'process', process.id + ': тип модели ' + id);
  }
  for (const id of process.modelIds) {
    assert.ok(indexes.models.get(id)?.processIds.includes(process.id), process.id + ': модель ' + id);
  }
  if (process.scope === 'current') {
    const roles = process.primaryModelIds.flatMap(id => indexes.models.get(id).nodes)
      .filter(node => ['action', 'call', 'decision'].includes(node[1]))
      .map(node => node[3]).filter(role => role !== 'Управление потоком');
    assert.deepEqual(process.participants, [...new Set(roles)], process.id + ': исполнители процесса');
  }
}

assert.deepEqual(atlas.models.map(item => item.id), canonical.models.map(item => item.id), 'Инвентаризация UML-моделей');
const diagramDirectory = resolve(__dirname, '../dist/diagrams');
const diagrams = new Set(readdirSync(diagramDirectory, {recursive: true}).filter(file => file.endsWith('.svg'))
  .map(file => 'diagrams/' + file.split(sep).join('/')));
for (const original of canonical.models) assert.ok(diagrams.has(original.diagram), original.id + ': доступность исходной версии SVG');
const version = JSON.parse(readFileSync(resolve(__dirname, '../dist/version.json'), 'utf8'));
assert.equal(atlas.version.id, version.id, 'Версия атласа');
assert.equal(atlas.version.date, version.date, 'Дата версии атласа');
const currentRevision = 'diagrams/review-' + version.id + '/';
const reviewedDiagrams = new Set([...diagrams].filter(path => path.startsWith(currentRevision)));
assert.deepEqual(reviewedDiagrams,
  new Set(atlas.models.map(model => model.diagram).filter(path => path.startsWith(currentRevision))),
  'Комплект обновлённых диаграмм текущей версии');
const xmlEscapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const escapeXml = text => String(text).replace(/[&<>"']/g, char => xmlEscapes[char]);

function verifyTransitions(model, xml, indices = null, portals = new Map()) {
  // A subprocess retains the edge numbers of its parent for history and
  // branch selection. Its indices can be non-consecutive.
  const ordinal = i => indices ? indices[i] : i;
  const transitions = [...xml.matchAll(/data-edge="(\d+)" data-from="([^"]+)" data-to="([^"]+)"[^>]*><title>([^<]*)<\/title>/g)]
    .map(match => match.slice(1));
  if (!indices) transitions.sort((a, b) => Number(a[0]) - Number(b[0]));
  assert.deepEqual(transitions, model.edges.map(([from, to, guard], i) =>
    [String(ordinal(i)), escapeXml(from), escapeXml(to), escapeXml(guard || (from + ' → ' + to))]),
  model.id + ': переходы и условия на SVG-схеме');
  // The generated orthogonal paths start with M and finish with L. Endpoints
  // must be distinct, with enough space for each 12px arrowhead.
  const ports = new Set(), tips = [], segments = [], crossings = new Set();
  for (const [,i,d] of xml.matchAll(/<path data-edge="(\d+)"[^>]* d="([^"]+)"/g)) {
    const coords = d.match(/^M([\d.]+ [\d.]+).*L([\d.]+ [\d.]+)$/);
    assert.ok(coords, model.id + ': геометрия перехода ' + i);
    for (const p of coords.slice(1)) {
      assert.ok(!ports.has(p), model.id + ': общая точка крепления ' + p);
      ports.add(p);
    }
    const [x,y] = coords[2].split(' ').map(Number);
    assert.ok(tips.every(p=>Math.hypot(p.x-x,p.y-y)>=14), model.id + ': наложение наконечников у перехода ' + i);
    tips.push({x,y});
    if (indices || model.notation === 'BPMN') {
      // Q control points are the original corners before the SVG renderer
      // rounds the bends. Check the orthogonal runs, including their ends.
      const points = [coords[1], ...Array.from(d.matchAll(/Q([\d.]+ [\d.]+)/g), m=>m[1]), coords[2]]
        .map(pair=>pair.split(' ').map(Number));
      for (let j=1; j<points.length; j++) {
        const [ax,ay]=points[j-1], [bx,by]=points[j];
        const left=Math.min(ax,bx), top=Math.min(ay,by), right=Math.max(ax,bx), bottom=Math.max(ay,by);
        assert.ok(ax===bx || ay===by, model.id + ': диагональ перехода ' + i);
        for (const s of segments) {
          if (i===s.i || right<s.left || bottom<s.top || left>s.right || top>s.bottom) continue;
          // A crossing is only allowed in the optional whole-process drawing.
          // A shared corner can touch two segments of the same connector.
          assert.ok(!indices && plans[model.id], model.id + ': пересечение переходов ' + i + ' и ' + s.i);
          crossings.add([i,s.i,Math.max(left,s.left),Math.max(top,s.top)].join('/'));
        }
        segments.push({i,left,top,right,bottom});
      }
    }
  }
  assert.equal(tips.length, model.edges.length, model.id + ': количество стрелок');
  if (crossings.size) {
    fullCrossings.push({
      id:model.id, view:xml.includes('data-lane=') ? 'lanes' : 'compact', count:crossings.size
    });
  }
  // Compare visible labels too. A complete <title> alone is not sufficient
  // if a diagram dropped part of the wording when breaking lines.
  const normalize = value => value.replace(/\s+/gu, '');
  const visible = group => normalize([...group.matchAll(/<text class="(?!actor)[^"]*"[^>]*>([^<]*)<\/text>/g)]
    .map(match => match[1]).join(''));
  const guards = [...xml.matchAll(/<g data-guard="(\d+)">([\s\S]*?)<\/g>/g)];
  assert.deepEqual(guards.map(m => [Number(m[1]), visible(m[2])]),
    model.edges.flatMap(([, , guard], i) => guard ? [[ordinal(i), normalize(escapeXml(guard))]] : []),
    model.id + ': полные подписи условий');
  const captions = [...xml.matchAll(/<g data-node="([^"]+)"([^>]*)>([\s\S]*?)<\/g>/g)];
  assert.equal(captions.length, model.nodes.length + portals.size, model.id + ': число блоков и переходов к другим частям');
  const labels = new Map();
  const seen = new Set();
  const exits = new Set();
  for (const [,id,attrs,content] of captions) {
    assert.ok(!seen.has(id), model.id + ': повторяющийся блок ' + id);
    seen.add(id);
    const target = portals.get(id);
    assert.equal(attrs.match(/data-portal="([^"]*)"/)?.[1], target?.key, model.id + ': ссылка из блока ' + id);
    if (target) {
      const caption = visible(content);
      assert.ok(caption && caption.includes(normalize(escapeXml(target.label))), model.id + ': подпись ссылки ' + id);
      const exit = target.key + '/' + caption.toLowerCase();
      assert.ok(!exits.has(exit), model.id + ': неразличимые выходы в ' + target.key);
      exits.add(exit);
    } else labels.set(id, visible(content));
  }
  assert.deepEqual(labels,
    new Map(model.nodes.map(([id,,name]) => [escapeXml(id), normalize(escapeXml(name || ''))])),
    model.id + ': подписи блоков');
}

for (const [index, model] of atlas.models.entries()) {
  const original = canonical.models[index];
  const defaultPath = model.kind === 'activity' && original.diagram === 'diagrams/' + model.id + '.svg' ?
    'diagrams/swimlanes-2.5/' + model.id + '.svg' : original.diagram;
  const versionedPath = original.reviewedDiagram || (original.diagram.startsWith('diagrams/review-') ? original.diagram : null);
  if (versionedPath) {
    const [directory, revision, filename, ...extra] = versionedPath.split('/');
    assert.ok(directory === 'diagrams' && /^review-\d+\.\d+$/.test(revision) &&
      filename === model.id + '.svg' && extra.length === 0, model.id + ': путь обновлённой диаграммы');
  }
  const expectedPath = original.reviewedDiagram || defaultPath;
  assert.equal(model.sourceDiagram, expectedPath, model.id + ': исходная модель');
  assert.ok(diagrams.has(model.sourceDiagram), model.id + ': отсутствует исходная диаграмма');
  assert.equal(model.diagram, 'bpmn/' + model.id + '.svg', model.id + ': BPMN с дорожками');
  assert.equal(model.bpmn, 'bpmn/' + model.id + '.bpmn', model.id + ': файл BPMN');
  const xml = readFileSync(resolve(__dirname, '../dist', model.diagram), 'utf8');
  assert.match(xml, /<svg [^>]+viewBox=/, model.id + ': масштабируемая схема');
  assert.ok(!/<script|<iframe|<foreignObject/i.test(xml), model.id + ': только ресурсы схемы');
  const nodes = new Map(model.nodes.map(node => [node[0], node]));
  assert.equal(nodes.size, model.nodes.length, model.id + ': узлы');
  for (const [from, to] of model.edges) {
    assert.ok(nodes.has(from) && nodes.has(to), model.id + ': переход ' + from + ' → ' + to);
  }
  assert.match(xml, /data-notation="BPMN"/);
  if (model.kind !== 'state') {
    assert.deepEqual(model.edges, original.edges, model.id + ': исходные переходы');
    assert.deepEqual(model.nodes, original.nodes, model.id + ': исходные действия');
  } else {
    assert.equal(model.sourcePaths.length, original.edges.length);
    for (const [i, [from, to, guard]] of original.edges.entries()) {
      const path = model.sourcePaths[i].map(index => model.edges[index]);
      let at = from;
      for (const [a, b] of path) {
        assert.equal(a, at, model.id + ': цепочка ' + i);
        at = b;
      }
      assert.equal(at, to, model.id + ': выход ' + i);
      assert.deepEqual(path.map(e => e[2]).filter(Boolean), guard ? [guard] : [], model.id + ': условие ' + i);
    }
    verifyTransitions(original, readFileSync(resolve(__dirname, '../dist', model.sourceDiagram), 'utf8'));
  }
  {
    const assigned = responsibilities(model);
    if (model.scope === 'current') {
      for (const [id, type, , role] of model.nodes) {
        if (!['action', 'call', 'decision'].includes(type)) continue;
        assert.ok(role?.trim() && role === assigned.get(id), model.id + '/' + id + ': явная роль на дорожке');
        assert.ok(type === 'decision' || role !== 'Управление потоком', model.id + '/' + id + ': исполнитель действия');
      }
    }
    const swimlanes = [...xml.matchAll(/data-lane="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(new Set(swimlanes), new Set([...assigned.values()].map(escapeXml)), model.id + ': дорожки ответственности');
    assert.equal(swimlanes.length, new Set(swimlanes).size, model.id + ': повторяющиеся дорожки');
    const rendered = [...xml.matchAll(/data-node="([^"]+)" data-responsibility="([^"]+)"/g)];
    assert.equal(rendered.length, model.nodes.length, model.id + ': количество элементов на дорожках');
    assert.deepEqual(new Map(rendered.map(match => [match[1], match[2]])),
      new Map(model.nodes.map(([id]) => [escapeXml(id), escapeXml(assigned.get(id))])),
      model.id + ': распределение элементов по дорожкам');
    verifyTransitions(model, xml);
    assert.equal(model.flowDiagram, 'diagrams/flow/' + model.id + '.svg');
    const flow = readFileSync(resolve(__dirname, '../dist', model.flowDiagram), 'utf8');
    assert.match(flow, /data-notation="BPMN"/);
    assert.match(flow, /<svg [^>]+viewBox=/);
    assert.doesNotMatch(flow, /<script|<iframe|<foreignObject|data-lane=/i);
    const compactNodes = [...flow.matchAll(/data-node="([^"]+)" data-responsibility="([^"]+)"/g)];
    assert.deepEqual(compactNodes.map(match => match.slice(1)), rendered.map(match => match.slice(1)),
      model.id + ': одинаковые блоки и исполнители в обоих видах');
    verifyTransitions(model, flow);
  }
  const owners = atlas.processes.filter(process => process.modelIds.includes(model.id));
  assert.deepEqual(model.processIds, owners.map(process => process.id), model.id + ': реестр процессов');
}

// A transition lives in the part containing its source, even for returns
// and jumps to a merge in another part. Derive the expected set from the
// full model independently of the SVG generator.
const partFiles = new Set();
function verifyOverview(model, parts, owners) {
  const {id} = model;
  const plan = window.AtlasBreakdown.blueprints[id];
  assert.ok(plan && plan.positions.length === parts.length && parts.every(p => p.hint && window.AtlasBreakdown.symbols[p.icon]),
    id + ': комплект карточек обзора');
  const links = new Set();
  for (const [from,to] of model.edges) {
    const a = parts.indexOf(owners.get(from)), b = parts.indexOf(owners.get(to));
    if (!parts[a].visible.includes(to)) links.add('' + a + b);
  }
  assert.deepEqual(new Set(Object.keys(plan.paths)), links, id + ': связи на обзоре');
  // Coordinates use the same 1000-unit canvas and 266 × 148 cards as parts.css.
  const boxes = plan.positions.map(([x,y])=>[x-133,y-74,x+133,y+74]);
  const segments = [];
  for (const [key,points] of Object.entries(plan.paths)) {
    const name = id + ' / ' + key;
    assert.ok(points.length >= 4 && points.length % 2 === 0 && points.every(Number.isFinite), name);
    for (const [index, [x,y]] of [[key[0],points], [key[1],points.slice(-2)]]) {
      const [l,t,r,b] = boxes[index];
      assert.ok(l<=x && x<=r && t<=y && y<=b && (x===l || x===r || y===t || y===b),
        name + ': линия должна начинаться и заканчиваться на границах карточек');
    }
    for (let i=0; i<points.length-2; i+=2) {
      const [x,y,u,v] = points.slice(i,i+4);
      assert.notEqual(x===u, y===v, name + ': ожидается вертикаль или горизонталь');
      const l=Math.min(x,u), t=Math.min(y,v), r=Math.max(x,u), b=Math.max(y,v);
      assert.ok(boxes.every(([x,y,u,v])=>r<=x || b<=y || l>=u || t>=v), name + ': линия внутри карточки');
      for (const [other,x,y,u,v] of segments) {
        assert.ok(key===other || r<x || b<y || l>u || t>v, name + ': пересечение со связью ' + other);
      }
      segments.push([key,l,t,r,b]);
    }
  }
}
assert.deepEqual(new Set(Object.keys(plans)), new Set(Object.keys(window.AtlasBreakdown.blueprints)),
  'Комплект обзоров и подпроцессов');
for (const [id, {parts, portals: captions = {}}] of Object.entries(plans)) {
  const model = indexes.models.get(id);
  assert.ok(model?.notation === 'BPMN' && parts.length > 1, id + ': разбиение процесса BPMN');
  if (model.kind === 'state') {
    const source = canonical.models.find(item => item.id === id);
    const states = source.nodes.filter(([,type]) => type === 'state');
    for (const part of parts) {
      const local = states.filter(([key]) => part.ids.includes(key));
      assert.equal(part.statuses.length, local.length, id + ': статусы ' + part.key);
      for (const [i, [, , label]] of local.entries()) {
        assert.ok(label.includes(part.statuses[i]), id + ': статус ' + label);
      }
    }
    const origins = plans[id].origins;
    for (const part of parts) {
      const exits = model.edges.filter(([a,b]) => part.ids.includes(a) && !part.visible.includes(b));
      for (const target of new Set(exits.map(([,to])=>to))) {
        const from = new Set(exits.filter(([,to])=>to===target).map(([a])=>a));
        if (from.size < 2) continue;
        const names = new Set([...from].map(key=>origins?.[key]?.trim()).filter(Boolean));
        assert.equal(names.size,from.size,id + ': отличимые варианты перехода в ' + target);
      }
    }
  }
  const owners = new Map();
  for (const part of parts) {
    assert.match(part.key, /^[a-z][a-z0-9-]*$/, id + ': ключ части');
    const name = id + '/' + part.key;
    assert.ok(part.title?.trim() && part.summary?.trim(), name + ': заголовок и описание');
    assert.ok(part.ids.includes(part.entry) && model.nodes.some(([key, type]) =>
      key === part.entry && ['action','call','decision'].includes(type)), name + ': точка входа');
    for (const node of part.ids) {
      assert.ok(!owners.has(node), name + ': повторный блок ' + node);
      owners.set(node, part);
    }
  }
  assert.deepEqual(new Set(owners.keys()), new Set(model.nodes.map(([key]) => key)), id + ': полнота разбиения');
  assert.equal(owners.get(model.nodes.find(([,type])=>type==='start')[0]), parts[0], id + ': начало в первой части');
  const exits = model.edges.filter(([a,b])=>!owners.get(a).visible.includes(b));
  assert.deepEqual(new Set(Object.keys(captions)), new Set(exits.map(([,to])=>to)), id + ': подписи выходов');
  verifyOverview(model,parts,owners);
  const assigned = responsibilities(model);
  for (const part of parts) {
    const nodes = model.nodes.filter(([key]) => part.visible.includes(key));
    for (const [key,type] of nodes) {
      if (owners.get(key) === part) continue;
      const out = model.edges.filter(([a])=>a===key);
      assert.ok(type==='end' || (type==='merge' && out.length===1 && !out[0][2] &&
        nodes.some(([id,t])=>id===out[0][1] && t==='end')), id + ': повторяется только общее завершение');
      assert.ok(model.edges.some(([a,b])=>b===key && part.visible.includes(a)), id + ': недостижимый общий финал');
    }
    const roles = new Map(nodes.map(([key]) => [escapeXml(key), escapeXml(assigned.get(key))]));
    const indices = model.edges.flatMap(([from], i) => part.visible.includes(from) ? [i] : []);
    const edges = indices.map(i => model.edges[i]);
    const portals = new Map();
    for (const [,to] of edges) {
      const target = owners.get(to);
      if (!part.visible.includes(to)) {
        assert.ok(captions[to]?.trim(), id + ': нет подписи выхода к ' + to);
        portals.set(escapeXml(to), {key:target.key, label:captions[to]});
      }
    }
    for (const lanes of [false, true]) {
      const file = 'diagrams/parts/' + id + '-' + part.key + (lanes ? '-lanes' : '') + '.svg';
      assert.ok(!partFiles.has(file), file + ': совпадение имён');
      partFiles.add(file);
      assert.ok(diagrams.has(file), file + ': отсутствует схема');
      const xml = readFileSync(resolve(__dirname, '../dist', file), 'utf8');
      assert.match(xml, /<svg [^>]+viewBox=/, file);
      assert.match(xml, /data-notation="BPMN"/, file);
      assert.doesNotMatch(xml, /<script|<iframe|<foreignObject/i, file);
      verifyTransitions({id:file, nodes, edges}, xml, indices, portals);
      const rendered = [...xml.matchAll(/data-node="([^"]+)" data-responsibility="([^"]+)"/g)];
      assert.deepEqual(new Map(rendered.map(m => [m[1], m[2]])), roles, file + ': исполнители');
      const labels = [...xml.matchAll(/data-lane="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(new Set(labels), new Set(lanes ? roles.values() : []), file + ': дорожки');
      assert.equal(labels.length, new Set(labels).size, file + ': повторы дорожек');
    }
  }
}
assert.deepEqual(new Set([...diagrams].filter(path => path.startsWith('diagrams/parts/'))),
  partFiles, 'Комплект схем подпроцессов');

function validateRelations(relations, objects) {
  for (const edge of relations) {
    assert.ok(objects.has(edge.from) && objects.has(edge.to), edge.id + ': связь');
    assert.ok(['call', 'data', 'sequence', 'dependency'].includes(edge.type), edge.id + ': тип связи');
    assert.equal(edge.source, indexes.models.get(edge.modelId)?.source, edge.id + ': источник связи');
    assert.ok(edge.source && edge.label, edge.id + ': подтверждение связи');
  }
}
validateRelations(atlas.relations, indexes.processes);
validateRelations(atlas.sectionRelations, indexes.sections);

const globalSteps = new Set();
let uniqueRouteTransitions = 0;
for (const route of atlas.routes) {
  const steps = new Map(route.steps.map(step => [step.id, step]));
  assert.equal(steps.size, route.steps.length, route.id + ': идентификаторы шагов');
  assert.ok(steps.has(route.initialStepId), route.id + ': начало сценария');
  assert.ok(route.goal && route.start && route.outcome, route.id + ': описание сценария');
  for (const id of route.referenceModelIds) assert.ok(indexes.models.has(id), route.id + ': справочная модель');
  for (const step of route.steps) {
    assert.ok(!globalSteps.has(step.id), step.id + ': глобальный идентификатор шага');
    globalSteps.add(step.id);
    const model = indexes.models.get(step.modelId);
    assert.ok(step.diagramNodes?.[step.modelId], step.id + ': точка входа в схему');
    for (const [id, node] of Object.entries(step.diagramNodes)) {
      assert.ok(id === step.modelId || route.referenceModelIds.includes(id), step.id + ': модель шага ' + id);
      assert.ok(indexes.models.get(id).nodes.some(([key]) => key === node), step.id + ': блок ' + id + '/' + node);
    }
    if (step.processId === null) {
      assert.ok(step.id === route.initialStepId && model?.coverage === 'overview' && !step.isFinal,
        step.id + ': вводный шаг сквозного сценария');
    } else {
      assert.ok(model?.processIds.includes(step.processId), step.id + ': связанный процесс');
    }
    assert.equal(step.next.length === 0, step.isFinal, step.id + ': окончание');
    for (const next of step.next) {
      assert.ok(steps.has(next.stepId), step.id + ': следующий шаг ' + next.stepId);
      assert.ok(['sequence', 'alternative', 'parallel', 'review'].includes(next.type), step.id + ': тип перехода');
      if (next.type !== 'sequence') assert.ok(next.label, step.id + ': подпись перехода');
      const target = steps.get(next.stepId);
      const shown = indexes.routeTransitions.get(route.id + '/' + step.id + '/' + target.id);
      if (next.type === 'review' || step.processId === null || target.processId === null || step.processId === target.processId) {
        assert.ok(!shown, step.id + ': переход только в пошаговом сценарии');
        continue;
      }
      uniqueRouteTransitions += 1;
      assert.equal(shown?.from, step.processId, step.id + ': исходный процесс на карте');
      assert.equal(shown?.to, target.processId, target.id + ': целевой процесс на карте');
      assert.equal(shown.fromSection, indexes.processes.get(shown.from).sectionId);
      assert.equal(shown.toSection, indexes.processes.get(shown.to).sectionId);
      assert.equal(shown.source, step.source);
    }
  }

  const reachable = new Set();
  const pending = [route.initialStepId];
  while (pending.length) {
    const id = pending.pop();
    if (reachable.has(id)) continue;
    reachable.add(id);
    pending.push(...steps.get(id).next.map(next => next.stepId));
  }
  assert.equal(reachable.size, steps.size, route.id + ': достижимость шагов');
  assert.ok([...reachable].some(id => steps.get(id).isFinal), route.id + ': есть достижимое завершение');
}
assert.equal(atlas.routeTransitions.length, uniqueRouteTransitions);
for (const section of atlas.sections) {
  const localRoutes = atlas.sectionRoutes[section.id];
  const members = new Set(section.processIds);
  const expected = atlas.routes.filter(route => route.steps.some(step => members.has(step.processId)));
  assert.deepEqual(localRoutes.map(route => route.id), expected.map(route => route.id), section.id + ': сценарии на карте');
  for (const route of localRoutes) {
    const steps = indexes.routes.get(route.id).steps.filter(step => members.has(step.processId));
    assert.deepEqual(route.steps.map(step => step.id), steps.map(step => step.id));
    assert.deepEqual(route.related.map(edge => edge.to), [...new Set(steps.map(step => step.processId))]);
    for (const edge of route.related) {
      assert.equal(edge.from, route.id);
      assert.equal(edge.type, 'membership');
      assert.deepEqual(edge.stepIds, steps.filter(step => step.processId === edge.to).map(step => step.id));
    }
  }
}

// Validate the editable XML together with the reader's version on every deployment.
require('./validate-bpmn.cjs');
if (process.argv.includes('--crossings')) {
  console.table(fullCrossings);
  console.log(JSON.stringify({
    overviews:Object.keys(plans).length, partViews:partFiles.size,
    unsplitViews:2*(atlas.models.length-Object.keys(plans).length),
    modelsWithFullViewCrossings:new Set(fullCrossings.map(row=>row.id)).size
  }));
}
console.log(JSON.stringify({
  version: atlas.version.id, sections: atlas.sections.length, processes: atlas.processes.length,
  models: atlas.models.length, routes: atlas.routes.length, steps: globalSteps.size, relations: atlas.relations.length,
  routeTransitions: atlas.routeTransitions.length, parts: partFiles.size / 2
}));
