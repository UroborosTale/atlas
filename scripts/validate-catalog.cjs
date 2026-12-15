'use strict';

const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { resolve, sep } = require('node:path');
const responsibilities = require('./uml-responsibilities.cjs');

global.window = {};
require('../dist/catalog.js');
require('../dist/registry.js');

const atlas = window.ATLAS_DATA;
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

function verifyTransitions(model, xml) {
  const transitions = [...xml.matchAll(/data-edge="(\d+)" data-from="([^"]+)" data-to="([^"]+)"[^>]*><title>([^<]*)<\/title>/g)]
    .map(match => match.slice(1)).sort((a, b) => Number(a[0]) - Number(b[0]));
  assert.deepEqual(transitions, model.edges.map(([from, to, guard], ordinal) =>
    [String(ordinal), escapeXml(from), escapeXml(to), escapeXml(guard || (from + ' → ' + to))]),
  model.id + ': переходы и условия на SVG-схеме');
  // The generated orthogonal paths start with M and finish with L. Endpoints
  // must be distinct, with enough space for each 12px arrowhead.
  const ports = new Set(), tips = [];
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
  }
  assert.equal(tips.length, model.edges.length, model.id + ': количество стрелок');
  // Compare visible labels too. A complete <title> alone is not sufficient
  // if a diagram dropped part of the wording when breaking lines.
  const normalize = value => value.replace(/\s+/gu, '');
  const visible = group => normalize([...group.matchAll(/<text class="(?!actor)[^"]*"[^>]*>([^<]*)<\/text>/g)]
    .map(match => match[1]).join(''));
  const guards = [...xml.matchAll(/<g data-guard="(\d+)">([\s\S]*?)<\/g>/g)];
  assert.deepEqual(guards.map(m => [Number(m[1]), visible(m[2])]),
    model.edges.flatMap(([, , guard], i) => guard ? [[i, normalize(escapeXml(guard))]] : []),
    model.id + ': полные подписи условий');
  const captions = [...xml.matchAll(/<g data-node="([^"]+)"[^>]*>([\s\S]*?)<\/g>/g)];
  assert.deepEqual(new Map(captions.map(m => [m[1], visible(m[2])])),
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
  assert.equal(model.diagram, expectedPath, model.id + ': локальный путь модели');
  assert.ok(diagrams.has(model.diagram), model.id + ': отсутствующая диаграмма');
  const xml = readFileSync(resolve(__dirname, '../dist', model.diagram), 'utf8');
  assert.match(xml, /<svg [^>]+viewBox=/, model.id + ': масштабируемая схема');
  assert.ok(!/<script|<iframe|<foreignObject/i.test(xml), model.id + ': только ресурсы схемы');
  const nodes = new Map(model.nodes.map(node => [node[0], node]));
  assert.equal(nodes.size, model.nodes.length, model.id + ': узлы');
  for (const [from, to] of model.edges) {
    assert.ok(nodes.has(from) && nodes.has(to), model.id + ': переход ' + from + ' → ' + to);
  }
  assert.deepEqual(model.edges, original.edges, model.id + ': исходные переходы');
  assert.deepEqual(model.nodes, original.nodes, model.id + ': исходные действия');
  if (model.kind !== 'state') {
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
    assert.match(flow, /<svg [^>]+viewBox=/);
    assert.doesNotMatch(flow, /<script|<iframe|<foreignObject|data-lane=/i);
    const compactNodes = [...flow.matchAll(/data-node="([^"]+)" data-responsibility="([^"]+)"/g)];
    assert.deepEqual(compactNodes.map(match => match.slice(1)), rendered.map(match => match.slice(1)),
      model.id + ': одинаковые блоки и исполнители в обоих видах');
    verifyTransitions(model, flow);
  } else {
    assert.ok(!xml.includes('data-lane='), model.id + ': диаграмма состояний');
    if (original.reviewedDiagram) {
      assert.deepEqual(new Set([...xml.matchAll(/data-node="([^"]+)"/g)].map(match => match[1])),
        new Set(model.nodes.map(([id]) => escapeXml(id))), model.id + ': состояния на SVG-схеме');
      verifyTransitions(model, xml);
    }
  }
  const owners = atlas.processes.filter(process => process.modelIds.includes(model.id));
  assert.deepEqual(model.processIds, owners.map(process => process.id), model.id + ': реестр процессов');
}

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

console.log(JSON.stringify({
  version: atlas.version.id, sections: atlas.sections.length, processes: atlas.processes.length,
  models: atlas.models.length, routes: atlas.routes.length, steps: globalSteps.size, relations: atlas.relations.length,
  routeTransitions: atlas.routeTransitions.length
}));
