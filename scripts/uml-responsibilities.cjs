'use strict';

const FLOW = 'Управление потоком';

// These models describe the responsible component in their process notes.
const processOwners = new Map([
  ['01.1', 'Приложение'],
  ['01.2', 'Приложение'],
  ['02.1', 'Оркестратор фермы'],
  ['02.2', 'Оркестратор фермы'],
  ['02.3', 'Оркестратор фермы'],
  ['03.1', 'Рабочий парсера'],
  ['03.2', 'Фоновый сканер'],
  ['03.3', 'Рабочий парсера'],
  ['03.4', 'Рабочий парсера'],
  ['04.1', 'Telegram-бот фермы'],
  ['04.2', 'Telegram-бот фермы'],
  ['05', 'Сборщик lite'],
  ['06', 'Импорт PokerCraft'],
  ['07', 'Сборщик стеков'],
  ['08', 'Служебные команды парсера'],
]);

// Decisions shared by independent participants use a control partition.
// The remaining entries mark handoffs that the source diagrams leave implicit.
const nodeOwners = new Map([
  ['00.1', { use: FLOW }],
  ['00.3', { d2: 'Сервер маркетов', repair: 'Сервер маркетов' }],
  ['04.1', { yes: 'Оператор' }],
  ['05', { cause: FLOW, export: 'systemd', rotate: 'systemd', rank: 'Оператор' }],
  ['19.1', { d1: 'Интерфейс запуска', d4: 'Интерфейс запуска' }],
  ['21.1', { event: FLOW }],
  ['21.2', { ready: 'Poly и ПК 8' }],
  ['21.3', { event: FLOW }],
  ['21.4', { fault: 'Владелец' }],
  ['21.5', { event: FLOW, provide: 'Админка' }],
]);

const ownerAliases = new Map([['ПК 8 · основной', 'ПК 8']]);
const controlNodes = new Set(['start', 'merge', 'end']);

function nearestOwners(id, adjacent, owners) {
  const seen = new Set([id]);
  let step = [id];
  while (step.length) {
    const next = new Set();
    const found = new Set();
    for (const node of step) {
      for (const neighbor of adjacent.get(node)) {
        if (seen.has(neighbor)) continue;
        seen.add(neighbor);
        if (owners.has(neighbor)) {
          found.add(owners.get(neighbor));
        } else {
          next.add(neighbor);
        }
      }
    }
    if (found.size) return found;
    step = [...next];
  }
  return new Set();
}

function controlOwner(preferred, alternate) {
  const adjacent = preferred.size ? preferred : alternate;
  if (adjacent.size === 1) return adjacent.values().next().value;
  const common = [...adjacent].filter((owner) => alternate.has(owner));
  return common.length === 1 ? common[0] : FLOW;
}

module.exports = function responsibilities(model) {
  const owners = new Map();
  const incoming = new Map(model.nodes.map(([id]) => [id, []]));
  const outgoing = new Map(model.nodes.map(([id]) => [id, []]));
  const overrides = nodeOwners.get(model.id);
  const processOwner = processOwners.get(model.id);

  for (const [from, to] of model.edges) {
    outgoing.get(from).push(to);
    incoming.get(to).push(from);
  }

  for (const [id, type, , explicitOwner] of model.nodes) {
    if (explicitOwner) {
      owners.set(id, ownerAliases.get(explicitOwner) || explicitOwner);
    } else if (!controlNodes.has(type)) {
      const owner = overrides?.[id] || processOwner;
      if (!owner) throw new Error(`Missing UML responsibility for ${model.id}/${id}`);
      owners.set(id, owner);
    }
  }

  // Place endpoints and joins next to their continuation or originating action.
  // Resolve each node from the same actor assignments, regardless of node order.
  return new Map(model.nodes.map(([id, type]) => {
    if (owners.has(id)) return [id, owners.get(id)];
    const before = nearestOwners(id, incoming, owners);
    const after = nearestOwners(id, outgoing, owners);
    return [id, type === 'end' ? controlOwner(before, after) : controlOwner(after, before)];
  }));
};
