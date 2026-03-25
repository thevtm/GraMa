import { Anchor, Edge, Id, Variable, idEquals, isAnchor, isFreshVariable, isVariable } from "../graph-model/graph";
import { decodeFreshRules, decodePrimitiveEdges, StructuralRule, ExistentialGroup } from "../graph-model/rules";
import { elementRel, valueRel, emitRel, VALUE_EMIT_FN } from "../graph-model/identifiers";
import { typeRel, resultRel, nextRel } from "../language/identifiers";
import { COLLECTION, COLLECTION_ELEMENT } from "../language/collections/vocabulary";
import { CompGraph, CostFunction, defaultCost } from "./ir";
import { analyze } from "./analyze";
import { CollectionInfo, MapOp, FilterOp, ReduceOp, CollectionOp, CallSite, Program } from "./program";

// ---- Helpers ----

// Find the type of an existential group.
function findExistentialType(group: ExistentialGroup): Id | undefined {
  for (const p of group.patterns) {
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) {
      if (p.target && !isVariable(p.target)) return p.target as Id;
    }
  }
  return undefined;
}

// ---- Collection detection ----

export function extractCollections(edges: Edge[]): CollectionInfo[] {
  // Find collection sources: nodes with typeRel→collectionNode.
  const collectionSources: Id[] = [];
  for (const e of edges) {
    if (!isVariable(e.source) && idEquals(e.identifier, typeRel) && !isVariable(e.target) && (e.target as Id).type === COLLECTION) {
      collectionSources.push(e.source as Id);
    }
  }

  const collections: CollectionInfo[] = [];
  for (const source of collectionSources) {
    // Find element nodes: source→elementRel→elem.
    const elements: Id[] = [];
    const anchors: Anchor[] = [];
    for (const e of edges) {
      if (e.source === source && idEquals(e.identifier, elementRel)) {
        if (isAnchor(e.target)) {
          anchors.push(e.target as Anchor);
        } else if (!isVariable(e.target)) {
          elements.push(e.target as Id);
        }
      }
    }

    // Order elements by nextRel chain.
    const nextMap = new Map<Id, Id>();
    for (const e of edges) {
      if (!isVariable(e.source) && !isVariable(e.target) && idEquals(e.identifier, nextRel)) {
        if (elements.includes(e.source as Id)) {
          nextMap.set(e.source as Id, e.target as Id);
        }
      }
    }

    // Find the first element (not a target of any nextRel within elements).
    const hasIncoming = new Set(nextMap.values());
    const first = elements.find(el => !hasIncoming.has(el));
    const ordered: Id[] = [];
    if (first) {
      let cur: Id | undefined = first;
      while (cur) {
        ordered.push(cur);
        cur = nextMap.get(cur);
      }
    }

    // Extract values: elem→valueRel→value.
    const values: Id[] = [];
    for (const elem of ordered) {
      for (const e of edges) {
        if (e.source === elem && idEquals(e.identifier, valueRel) && !isVariable(e.target)) {
          values.push(e.target as Id);
        }
      }
    }

    const name = source.type.description ?? `col${collections.length}`;
    collections.push({ source, name, values, anchors });
  }

  return collections;
}

// ---- Map operation detection ----

function extractMapOperations(edges: Edge[], collections: CollectionInfo[]): MapOp[] {
  const rules = decodeFreshRules(edges);
  const ops: MapOp[] = [];

  for (const rule of rules) {
    // A map rule has a body pattern: collection --elementRel--> $elem
    // and a head pattern: $elem --typeRel--> computationType
    let collectionSource: Id | undefined;
    let elemVar: Variable | undefined;
    let valueVar: Variable | undefined;

    for (const p of rule.body) {
      if (p.identifier && idEquals(p.identifier as Id, elementRel)) {
        if (p.source && !isVariable(p.source)) {
          collectionSource = p.source as Id;
          if (p.target && isVariable(p.target)) elemVar = p.target as Variable;
        }
      }
    }
    if (!collectionSource || !elemVar) continue;

    // Find valueRel on the element variable.
    for (const p of rule.body) {
      if (p.identifier && idEquals(p.identifier as Id, valueRel)) {
        if (p.source && isVariable(p.source) && (p.source as Variable).id === elemVar.id) {
          if (p.target && isVariable(p.target)) valueVar = p.target as Variable;
        }
      }
    }

    // Find typeRel in the head (what computation is applied to each element).
    let computationType: Id | undefined;
    for (const head of rule.heads) {
      if (idEquals(head.identifier as Id, typeRel)) {
        if (!isVariable(head.target)) computationType = head.target as Id;
      }
    }
    if (!computationType) continue;

    // Match to a known collection.
    const col = collections.find(c => c.source === collectionSource);
    if (!col) continue;

    // Extract args from head patterns (excluding typeRel).
    const args: (true | Id)[] = [];
    for (const head of rule.heads) {
      if (idEquals(head.identifier as Id, typeRel)) continue;
      if (isVariable(head.target)) {
        // If the target is the value variable, it's the element's value.
        if (valueVar && (head.target as Variable).id === valueVar.id) {
          args.push(true);
        }
        // Other variables could be mapped too but skip for now.
      } else {
        args.push(head.target as Id);
      }
    }

    // Find anchor on elementRel for this collection.
    const anchor = col.anchors[0];

    ops.push({ kind: "map", collection: col, fnType: computationType, args, anchor });
  }

  return ops;
}

// ---- Filter operation detection ----

function extractFilterOperations(edges: Edge[], collections: CollectionInfo[]): FilterOp[] {
  const rules = decodeFreshRules(edges);
  const ops: FilterOp[] = [];

  for (const rule of rules) {
    // Body must have: collection --elementRel--> $elem, $elem --valueRel--> $val
    let collectionSource: Id | undefined;
    let elemVar: Variable | undefined;
    let valueVar: Variable | undefined;

    for (const p of rule.body) {
      if (p.identifier && idEquals(p.identifier as Id, elementRel)) {
        if (p.source && !isVariable(p.source)) {
          collectionSource = p.source as Id;
          if (p.target && isVariable(p.target)) elemVar = p.target as Variable;
        }
      }
    }
    if (!collectionSource || !elemVar) continue;

    for (const p of rule.body) {
      if (p.identifier && idEquals(p.identifier as Id, valueRel)) {
        if (p.source && isVariable(p.source) && (p.source as Variable).id === elemVar.id) {
          if (p.target && isVariable(p.target)) valueVar = p.target as Variable;
        }
      }
    }
    if (!valueVar) continue;

    // Must have an existential with typeRel and a concrete resultRel target.
    if (rule.existentials.length !== 1) continue;
    const group = rule.existentials[0];

    const predicateType = findExistentialType(group);
    if (!predicateType) continue;

    // Check for concrete resultRel (the gate condition).
    let hasConcreteResult = false;
    for (const p of group.patterns) {
      if (p.identifier && idEquals(p.identifier as Id, resultRel) && p.target && !isVariable(p.target)) {
        hasConcreteResult = true;
      }
    }
    if (!hasConcreteResult) continue;

    // Head should NOT have typeRel (that would be a map operation).
    const hasTypeInHead = rule.heads.some(h => idEquals(h.identifier as Id, typeRel));
    if (hasTypeInHead) continue;

    // Match to a known collection.
    const col = collections.find(c => c.source === collectionSource);
    if (!col) continue;

    // Extract constant args from the existential (excluding typeRel, resultRel, and the value var).
    const constArgs: Id[] = [];
    for (const p of group.patterns) {
      if (!p.identifier) continue;
      if (idEquals(p.identifier as Id, typeRel)) continue;
      if (idEquals(p.identifier as Id, resultRel)) continue;
      if (p.target && isVariable(p.target) && (p.target as Variable).id === valueVar!.id) continue;
      if (p.target && !isVariable(p.target)) constArgs.push(p.target as Id);
    }

    // Find the head identifier and anchor.
    const head = rule.heads[0];
    const headIdentifier = head.identifier as Id;

    // Find anchor on this identifier for the collection.
    let anchor: Anchor | undefined;
    for (const e of edges) {
      if (e.source === collectionSource && idEquals(e.identifier, headIdentifier) && isAnchor(e.target)) {
        anchor = e.target as Anchor;
      }
    }

    ops.push({ kind: "filter", collection: col, fnType: predicateType, constArgs, anchor, headIdentifier });
  }

  return ops;
}

// ---- Reduce operation detection ----

function extractReduceOperations(edges: Edge[]): ReduceOp[] {
  const rules = decodeFreshRules(edges);
  const ops: ReduceOp[] = [];

  // Find step case rules: body has nextRel → $next and $next --resultRel--> $acc,
  // head has typeRel → computationType.
  for (const rule of rules) {
    let hasNextChain = false;
    let computationType: Id | undefined;

    // Check body for nextRel → variable (not missing) and resultRel on that next variable.
    let nextVar: Variable | undefined;
    for (const p of rule.body) {
      if (p.identifier && idEquals(p.identifier as Id, nextRel)) {
        if (p.target && isVariable(p.target) && !(p.target as any).missing) {
          nextVar = p.target as Variable;
        }
      }
    }
    if (nextVar) {
      for (const p of rule.body) {
        if (p.source && isVariable(p.source) && (p.source as Variable).id === nextVar.id) {
          if (p.identifier && idEquals(p.identifier as Id, resultRel)) {
            hasNextChain = true;
          }
        }
      }
    }
    if (!hasNextChain) continue;

    // Find typeRel in the head.
    for (const head of rule.heads) {
      if (idEquals(head.identifier as Id, typeRel)) {
        if (!isVariable(head.target)) computationType = head.target as Id;
      }
    }
    if (!computationType) continue;

    ops.push({ kind: "reduce", fnType: computationType, stepRule: rule });
  }

  return ops;
}

// ---- Call site detection ----

function findRuleVarIds(edges: Edge[]): Set<symbol> {
  // Find all variable ids reachable from FreshVariables (these belong to rules).
  const ruleVarIds = new Set<symbol>();
  for (const e of edges) {
    if (e.id !== undefined && isFreshVariable(e.id)) {
      // The FreshVariable's filterId is the paired Variable's id.
      ruleVarIds.add((e.id as any).filterId);
    }
  }
  // Also seed from primitive body variables (variables in edges that define primitives).
  const primRules = decodePrimitiveEdges(edges);
  for (const rule of primRules) {
    for (const p of rule.body) {
      if (p.source && isVariable(p.source)) ruleVarIds.add((p.source as Variable).id);
      if (p.target && isVariable(p.target)) ruleVarIds.add((p.target as Variable).id);
    }
  }
  // Expand: any variable that shares an edge with a known rule variable is also a rule variable.
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of edges) {
      const srcId = isVariable(e.source) ? (e.source as Variable).id : null;
      const tgtId = isVariable(e.target) ? (e.target as Variable).id : null;
      if (srcId && ruleVarIds.has(srcId) && tgtId && !ruleVarIds.has(tgtId)) {
        ruleVarIds.add(tgtId);
        changed = true;
      }
      if (tgtId && ruleVarIds.has(tgtId) && srcId && !ruleVarIds.has(srcId)) {
        ruleVarIds.add(srcId);
        changed = true;
      }
    }
  }
  return ruleVarIds;
}

export function extractCallSites(edges: Edge[]): CallSite[] {
  const ruleVarIds = findRuleVarIds(edges);

  // Group edges by source identity.
  const bySource = new Map<Id | Variable, Edge[]>();
  for (const e of edges) {
    if (!bySource.has(e.source)) bySource.set(e.source, []);
    bySource.get(e.source)!.push(e);
  }

  const sites: CallSite[] = [];
  for (const [source, group] of bySource) {
    // Skip rule variables — they define rules, not concrete call sites.
    if (isVariable(source) && ruleVarIds.has((source as Variable).id)) continue;

    // A call site must have a typeRel edge.
    const typeEdge = group.find(e => idEquals(e.identifier, typeRel));
    if (!typeEdge || isVariable(typeEdge.target)) continue;

    // Skip collection infrastructure nodes — they're data, not function calls.
    const typeSymbol = (typeEdge.target as Id).type;
    if (typeSymbol === COLLECTION || typeSymbol === COLLECTION_ELEMENT) continue;

    const args: CallSite["args"] = [];
    let result: Variable | undefined;

    for (const e of group) {
      if (idEquals(e.identifier, typeRel)) continue;
      if (idEquals(e.identifier, resultRel)) {
        if (isVariable(e.target)) result = e.target as Variable;
        continue;
      }
      args.push({ identifier: e.identifier, target: e.target as Id | Variable });
    }

    sites.push({ source, type: typeEdge.target, args, result });
  }

  return sites;
}

// Topologically sort call sites so dependencies come first.
export function topoSort(sites: CallSite[]): CallSite[] {
  // Map: variable id → call site that produces it (via result).
  const producerOf = new Map<symbol, CallSite>();
  for (const site of sites) {
    if (site.result && isVariable(site.result)) {
      producerOf.set(site.result.id, site);
    }
  }

  const sorted: CallSite[] = [];
  const visited = new Set<CallSite>();

  function visit(site: CallSite) {
    if (visited.has(site)) return;
    visited.add(site);

    // Visit dependencies first.
    for (const arg of site.args) {
      if (isVariable(arg.target)) {
        const dep = producerOf.get((arg.target as Variable).id);
        if (dep) visit(dep);
      }
    }

    sorted.push(site);
  }

  for (const site of sites) visit(site);
  return sorted;
}

// ---- Value emit map ----

export function buildValueEmitMap(edges: Edge[]): Map<symbol, (node: Id) => string> {
  const map = new Map<symbol, (node: Id) => string>();
  for (const e of edges) {
    if (idEquals(e.identifier, emitRel) && !isVariable(e.source) && (e.target as any)?.type === VALUE_EMIT_FN) {
      map.set((e.source as Id).type, (e.target as any).fn);
    }
  }
  return map;
}

// ---- Program builder ----

export function buildProgram(
  edges: Edge[],
  compGraph: CompGraph,
  costFn: CostFunction = defaultCost,
): Program {
  // Detect collections and operations.
  const collections = extractCollections(edges);
  const mapOps = extractMapOperations(edges, collections);
  const reduceOps = extractReduceOperations(edges);
  const filterOps = extractFilterOperations(edges, collections);

  const operations: CollectionOp[] = [...mapOps, ...filterOps, ...reduceOps];

  // Auto-discover computation types needed.
  const mergedGraph: CompGraph = { root: compGraph.root, nodes: [...compGraph.nodes] };

  const neededTypes: Id[] = operations.map(op => op.fnType);

  // Also discover types from call sites that have anchor results.
  const allCallSites = extractCallSites(edges);
  for (const site of allCallSites) {
    if (site.result && isAnchor(site.result)) {
      neededTypes.push(site.type);
    }
  }

  // Decode rules once, then analyze each needed type.
  if (neededTypes.length > 0) {
    const primitiveRules = decodePrimitiveEdges(edges);
    const structuralRules = decodeFreshRules(edges);
    for (const type of neededTypes) {
      if (mergedGraph.nodes.some(n => n.type && idEquals(n.type, type))) continue;
      const subGraph = analyze(structuralRules, primitiveRules, type);
      for (const node of subGraph.nodes) {
        if (!mergedGraph.nodes.some(n => n.type && node.type && idEquals(n.type, node.type))) {
          mergedGraph.nodes.push(node);
        }
      }
    }
  }

  // Build value emit map and entry points.
  const valueEmitMap = buildValueEmitMap(edges);
  const entryPoints: Id[] = [
    ...operations.map(op => op.fnType),
    ...allCallSites.filter(s => s.result && isAnchor(s.result)).map(s => s.type),
  ];

  return {
    graph: mergedGraph,
    edges,
    entryPoints,
    valueEmitMap,
    costFn,
    collections,
    operations,
    callSites: allCallSites,
  };
}
