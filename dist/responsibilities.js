(function assignRoles() {
  'use strict';

  const FLOW = 'Управление потоком';

  // The target Poly specification assigns these handoffs at process level.
  const specificationOwners = new Map([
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

  function responsibilities(model) {
    const owners = new Map();
    const incoming = new Map(model.nodes.map(([id]) => [id, []]));
    const outgoing = new Map(model.nodes.map(([id]) => [id, []]));
    const overrides = specificationOwners.get(model.id);

    for (const [from, to] of model.edges) {
      outgoing.get(from).push(to);
      incoming.get(to).push(from);
    }

    for (const [id, type, , explicitOwner] of model.nodes) {
      if (explicitOwner) {
        owners.set(id, ownerAliases.get(explicitOwner) || explicitOwner);
      } else if (!controlNodes.has(type)) {
        const owner = overrides?.[id];
        if (!owner) throw new Error(`Missing responsibility for ${model.id}/${id}`);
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
  }
  if (typeof module!=='undefined' && module.exports) module.exports=responsibilities;
  else window.AtlasResponsibilities=responsibilities;
})();
