'use strict';

const assert = require('node:assert/strict');
const {xml, round} = require('./uml-svg.cjs');
const {element, laneName} = require('./bpmn-types.cjs');
const editorLabels = require('./bpmn-labels.cjs');

// Keep the catalogue IDs, including dots and hyphens, under XML-safe prefixes.
// The diagram is descriptive. Conditions are Russian text, not engine code.
function toBpmn(model, box) {
  const {nodes, edges, lanes} = box;
  assert.ok(!box.compact && lanes.length, model.id + ': нужны дорожки BPMN');
  assert.equal(nodes.length, model.nodes.length);
  assert.equal(edges.length, model.edges.length);
  const id = model.id;
  const name = xml(id + ' · ' + model.title);
  const root = 'https://uroborostale.github.io/atlas/bpmn/';
  const nodeId = key => 'Node_' + id + '_' + key;
  const laneId = index => 'Lane_' + id + '_' + index;
  const flowId = index => 'Flow_' + id + '_' + index;
  const process = 'Process_' + id;
  const collaboration = 'Collaboration_' + id;
  const pool = 'Participant_' + id;
  const flowNodes = new Map(nodes.map(node => [node.id, {incoming:[], outgoing:[]}]));
  const members = new Map(lanes.map(lane => [lane.label, []]));
  for (const node of nodes) {
    assert.ok(members.has(node.role), id + ': неизвестная роль ' + node.role);
    members.get(node.role).push(node.id);
  }
  edges.forEach(({from,to,guard},i) => {
    const [a,b,condition] = model.edges[i];
    assert.ok(a===from && b===to && (condition||'')===(guard||''), id + ': переход ' + i);
    flowNodes.get(from).outgoing.push(flowId(i));
    flowNodes.get(to).incoming.push(flowId(i));
  });

  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"',
    '  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"',
    '  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"',
    '  xmlns:di="http://www.omg.org/spec/DD/20100524/DI"',
    '  id="Definitions_' + id + '" targetNamespace="' + root + id + '" exporter="Atlas">',
    '  <bpmn:collaboration id="' + collaboration + '">',
    '    <bpmn:participant id="' + pool + '" name="' + name + '" processRef="' + process + '"/>',
    '  </bpmn:collaboration>',
    '  <bpmn:process id="' + process + '" name="' + name + '" isExecutable="false">'
  ];
  const notes = [model.trigger,model.inputs,model.outputs,model.lifecycleNote,...(model.notes||[])].filter(Boolean);
  if (notes.length) out.push('    <bpmn:documentation>' + xml(notes.join('\n\n')) + '</bpmn:documentation>');
  out.push('    <bpmn:laneSet id="LaneSet_' + id + '">');
  lanes.forEach(({label},i) => {
    out.push('      <bpmn:lane id="' + laneId(i) + '" name="' + xml(laneName(label)) + '">');
    for (const key of members.get(label)) out.push('        <bpmn:flowNodeRef>' + nodeId(key) + '</bpmn:flowNodeRef>');
    out.push('      </bpmn:lane>');
  });
  out.push('    </bpmn:laneSet>');
  for (const node of nodes) {
    const tag = element(node);
    assert.notEqual(tag, 'link', 'Переход между листами не является задачей BPMN');
    const {incoming,outgoing} = flowNodes.get(node.id);
    let attrs = node.label ? ' name="' + xml(node.label) + '"' : '';
    if (tag==='exclusiveGateway') {
      const direction = outgoing.length>1 ? (incoming.length>1 ? 'Mixed' : 'Diverging') :
        incoming.length>1 ? 'Converging' : 'Unspecified';
      attrs += ' gatewayDirection="' + direction + '"';
    }
    // Not all calls resolve to a single process. Keep the descriptive name
    // without synthesizing references to absent external definitions.
    out.push('    <bpmn:' + tag + ' id="' + nodeId(node.id) + '"' + attrs + '>');
    for (const ref of incoming) out.push('      <bpmn:incoming>' + ref + '</bpmn:incoming>');
    for (const ref of outgoing) out.push('      <bpmn:outgoing>' + ref + '</bpmn:outgoing>');
    out.push('    </bpmn:' + tag + '>');
  }
  edges.forEach(({from,to,guard},i) => {
    const flow = '    <bpmn:sequenceFlow id="' + flowId(i) + '" sourceRef="' + nodeId(from) +
      '" targetRef="' + nodeId(to) + '"';
    if (!guard) return out.push(flow + '/>');
    out.push(flow + ' name="' + xml(guard) + '">',
      '      <bpmn:conditionExpression>' + xml(guard) + '</bpmn:conditionExpression>',
      '    </bpmn:sequenceFlow>');
  });
  out.push('  </bpmn:process>',
    '  <bpmndi:BPMNDiagram id="Diagram_' + id + '" name="' + name + '">',
    '    <bpmndi:BPMNPlane id="Plane_' + id + '" bpmnElement="' + collaboration + '">');

  // The participant needs its own 30px header above the vertical lanes.
  // Translate nodes, routing waypoints and label boxes by the same amount.
  const header = 30;
  const bounds = ({x,y,w,h}) => '<dc:Bounds x="' + round(x) + '" y="' + round(y+header) +
    '" width="' + round(w) + '" height="' + round(h) + '"/>';
  const label = rect => '        <bpmndi:BPMNLabel>' + bounds(rect) + '</bpmndi:BPMNLabel>';
  function shape(ref,rect,attrs='',caption) {
    out.push('      <bpmndi:BPMNShape id="DI_' + ref + '" bpmnElement="' + ref + '"' + attrs + '>',
      '        ' + bounds(rect));
    if (caption) out.push(label(caption));
    out.push('      </bpmndi:BPMNShape>');
  }
  const x = Math.min(...lanes.map(l=>l.x));
  const y = Math.min(...lanes.map(l=>l.y));
  const right = Math.max(...lanes.map(l=>l.x+l.width));
  const bottom = Math.max(...lanes.map(l=>l.y+l.height));
  shape(pool,{x,y:y-header,w:right-x,h:bottom-y+header},' isHorizontal="false"');
  lanes.forEach(laneShape);
  function laneShape(lane,i) {
    shape(laneId(i),{x:lane.x,y:lane.y,w:lane.width,h:lane.height},' isHorizontal="false"');
  }
  for (const node of nodes) {
    const gateway = element(node)==='exclusiveGateway';
    // An unmarked exclusive gateway reserves the centre for the question.
    // Modelers otherwise draw a large X directly over this embedded label.
    const caption = gateway && node.label ? {
      x:node.x+node.w*.18, y:node.y+node.h/2-node.lines.length*8, w:node.w*.64, h:node.lines.length*16
    } : null;
    shape(nodeId(node.id),node,gateway?' isMarkerVisible="false"':'',caption);
  }
  const labels = editorLabels(box);
  edges.forEach(({points,labelRect},i) => {
    const ref = flowId(i);
    out.push('      <bpmndi:BPMNEdge id="DI_' + ref + '" bpmnElement="' + ref + '">');
    for (const point of points) {
      out.push('        <di:waypoint x="' + round(point.x) + '" y="' + round(point.y+header) + '"/>');
    }
    if (labelRect) out.push(label(labels[i]));
    out.push('      </bpmndi:BPMNEdge>');
  });
  out.push('    </bpmndi:BPMNPlane>', '  </bpmndi:BPMNDiagram>', '</bpmn:definitions>', '');
  return out.join('\n');
}

module.exports = {toBpmn};
