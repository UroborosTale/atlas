'use strict';

// Check the generated Atlas XML dialect without an editor or npm dependencies.
// The XSD and modeler import tests remain independent interoperability checks.
const assert = require('node:assert/strict');
const {readFileSync, readdirSync} = require('node:fs');
const {resolve} = require('node:path');
const {element, laneName} = require('./bpmn-types.cjs');
const {xml} = require('./uml-svg.cjs');

global.window ??= {};
require('../dist/catalog.js');
require('../dist/registry.js');
const {models} = window.ATLAS_DATA;
const dist = resolve(__dirname, '../dist');
const folder = resolve(dist, 'bpmn');
const files = readdirSync(folder).filter(name=>name.endsWith('.bpmn'));
assert.deepEqual(new Set(files), new Set(models.map(m=>m.id+'.bpmn')), 'Комплект выгрузок BPMN');

const totals = {models:0,lanes:0,nodes:0,flows:0,conditions:0};
const refs = (value,tag) => [...value.matchAll(new RegExp('<bpmn:'+tag+'>([^<]+)</bpmn:'+tag+'>','g'))].map(m=>m[1]);
for (const model of models) {
  const {id, nodes, edges, roles} = model;
  assert.equal(model.bpmn,'bpmn/'+id+'.bpmn');
  const data = readFileSync(resolve(dist,model.bpmn),'utf8').replace(/\r/g,'');
  assert.doesNotMatch(data, /<!DOCTYPE|<!ENTITY|<bpmn:script\b/i, id);
  assert.ok(data.includes('<bpmn:process id="Process_'+id+'" name="'+xml(id+' · '+model.title)+'" isExecutable="false">'), id);
  assert.ok(data.includes('processRef="Process_'+id+'"'), id);
  assert.ok(data.includes('bpmnElement="Collaboration_'+id+'"'), id);
  const allIds = [...data.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(allIds).size,allIds.length,id+': дубликат XML ID');
  assert.ok(allIds.every(key=>/^[A-Za-z_][\w.-]*$/.test(key)),id+': некорректный XML ID');

  const nodeId = key=>'Node_'+id+'_'+key;
  const flowId = index=>'Flow_'+id+'_'+index;
  const laneNames = new Set();
  const laneOf = new Map();
  const lanes = [...data.matchAll(/<bpmn:lane id="([^"]+)" name="([^"]+)">([\s\S]*?)<\/bpmn:lane>/g)];
  for (const [,lane,role,body] of lanes) {
    assert.ok(!laneNames.has(role),id+': повторная дорожка '+role);
    laneNames.add(role);
    assert.ok(data.includes('bpmnElement="'+lane+'" isHorizontal="false"'),id+': геометрия дорожки '+role);
    for (const key of refs(body,'flowNodeRef')) {
      assert.ok(!laneOf.has(key),id+': блок на двух дорожках '+key);
      laneOf.set(key,role);
    }
  }
  assert.deepEqual(laneNames,new Set([...roles.values()].map(role=>xml(laneName(role)))),id+': набор ролей');
  assert.equal(laneOf.size,nodes.length,id+': число блоков на дорожках');

  const rendered = [...data.matchAll(/<bpmn:(\w+) id="(Node_[^"]+)"([^>]*)>([\s\S]*?)<\/bpmn:\1>/g)];
  const nodeMap = new Map(rendered.map(([,tag,key,attrs,body])=>[key,{tag,attrs,body}]));
  assert.equal(nodeMap.size,nodes.length,id+': число блоков');
  for (const [key,type,name] of nodes) {
    const ref = nodeId(key), node = nodeMap.get(ref), role = roles.get(key);
    assert.ok(node, ref);
    assert.equal(node.tag,element({id:key,type,role,label:name}), ref);
    assert.equal(node.attrs.match(/ name="([^"]*)"/)?.[1]||'',xml(name), ref);
    assert.equal(laneOf.get(ref),xml(laneName(role)),ref+': роль');
    assert.deepEqual(refs(node.body,'incoming'),edges.flatMap(([,b],i)=>b===key?[flowId(i)]:[]),ref+': входы');
    assert.deepEqual(refs(node.body,'outgoing'),edges.flatMap(([a],i)=>a===key?[flowId(i)]:[]),ref+': выходы');
  }

  const flows = [...data.matchAll(/<bpmn:sequenceFlow id="([^"]+)" sourceRef="([^"]+)" targetRef="([^"]+)"(?: name="([^"]+)">\s*<bpmn:conditionExpression>([^<]+)<\/bpmn:conditionExpression>\s*<\/bpmn:sequenceFlow>|\/>)/g)];
  assert.equal(flows.length,edges.length,id+': последовательности');
  for (const [i,[from,to,guard]] of edges.entries()) {
    assert.deepEqual(flows[i].slice(1),[flowId(i),nodeId(from),nodeId(to),guard&&xml(guard),guard&&xml(guard)],id+': переход '+i);
  }
  const shapes = [...data.matchAll(/<bpmndi:BPMNShape [^>]*bpmnElement="([^"]+)"[^>]*>\s*<dc:Bounds x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"\/>/g)];
  assert.deepEqual(new Set(shapes.map(m=>m[1])),new Set(['Participant_'+id,...lanes.map(m=>m[1]),...nodeMap.keys()]),id+': геометрия блоков');
  assert.ok(shapes.every(m=>Number(m[4])>0 && Number(m[5])>0),id+': размеры блоков');
  const paths = [...data.matchAll(/<bpmndi:BPMNEdge [^>]*bpmnElement="([^"]+)"[^>]*>([\s\S]*?)<\/bpmndi:BPMNEdge>/g)];
  assert.equal(paths.length,edges.length,id+': число линий BPMN DI');
  paths.forEach(([,ref,body],i)=>{
    assert.equal(ref,flowId(i), id);
    assert.ok([...body.matchAll(/<di:waypoint x="[\d.]+" y="[\d.]+"\/>/g)].length>=2,ref+': точки маршрута');
    assert.equal(body.includes('<bpmndi:BPMNLabel>'),!!edges[i][2],ref+': подпись перехода');
  });
  totals.models++;
  totals.lanes += lanes.length;
  totals.nodes += nodes.length;
  totals.flows += edges.length;
  totals.conditions += edges.filter(e=>e[2]).length;
}
console.log(JSON.stringify(totals));
