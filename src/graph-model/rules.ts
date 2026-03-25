// Shared types and utilities used by query (magic-sets + forward-chaining fixpoint).
import {
  Edge,
  FreshVariable,
  Id,
  Pattern,
  PrimitiveFunction,
  Variable,
  idEquals,
  isFreshVariable,
  isMissing,
  isVariable,
} from "./graph";
import { COMPUTE_FN, COMPUTE_REL, EMIT_REL, PRODUCES_REL } from "./identifiers";
import { Assignment } from "./match";

// ---- Internal rule representations ----

export interface PatternHead {
  id?: Id | Variable;
  source: Id | Variable;
  identifier: Id | Variable;
  target: Id | Variable;
}
export interface ExistentialGroup {
  variable: Variable;
  patterns: Pattern[];
}
export interface StructuralRule {
  body: Pattern[];
  existentials: ExistentialGroup[];
  heads: PatternHead[];
}
export interface PrimitiveRule {
  body: Pattern[];
  compute: (assignment: Assignment) => Edge | null;
  produces?: Id[];
  // Raw edges from the original primitive body (includes emit edges etc.)
  rawBody?: Edge[];
}

export type FreshCache = Map<symbol, WeakMap<Id, Id>>;

// ---- Fresh variable utilities ----

export function getFreshNode(fv: FreshVariable, matched: Id, cache: FreshCache): Id {
  let perFilter = cache.get(fv.filterId);
  if (!perFilter) {
    perFilter = new WeakMap();
    cache.set(fv.filterId, perFilter);
  }
  let fresh = perFilter.get(matched);
  if (!fresh) {
    fresh = { type: Symbol("fresh") };
    perFilter.set(matched, fresh);
  }
  return fresh;
}

export function findFilterValue(assignment: Assignment, filterId: symbol): Id | undefined {
  for (const [v, val] of assignment) {
    if (v.id === filterId) return val as Id;
  }
  return undefined;
}

// ---- Edge utilities ----

export function withId(edge: Edge): Edge {
  return edge.id !== undefined ? edge : { ...edge, id: { type: Symbol() } };
}

export function edgeEquals(a: Edge, b: Edge): boolean {
  return idEquals(a.source, b.source) && idEquals(a.identifier, b.identifier) && idEquals(a.target, b.target);
}

// ---- Pattern utilities ----

export function resolvePattern(pattern: Pattern, assignment: Assignment): Pattern {
  const resolveVal = (val: Id | Variable | undefined): Id | undefined => {
    if (val === undefined || !isVariable(val)) return val as Id | undefined;
    return assignment.get(val);
  };
  return {
    id: resolveVal(pattern.id),
    source: resolveVal(pattern.source),
    identifier: pattern.identifier,
    target: resolveVal(pattern.target),
  };
}

export function isAbsencePattern(pattern: Pattern): boolean {
  return [pattern.id, pattern.source, pattern.target].some(
    v => v !== undefined && !isVariable(v) && isMissing(v as Id),
  );
}

export function toPositivePattern(pattern: Pattern): Pattern {
  const strip = (v: Id | Variable | undefined) =>
    v !== undefined && !isVariable(v) && isMissing(v as Id) ? undefined : v;
  return {
    id: strip(pattern.id),
    source: strip(pattern.source),
    identifier: pattern.identifier,
    target: strip(pattern.target),
  };
}

// ---- Head instantiation ----

export function resolve(val: Id | Variable, assignment: Assignment, freshCache: FreshCache): Id {
  if (isFreshVariable(val)) {
    const matched = findFilterValue(assignment, (val as FreshVariable).filterId);
    if (matched === undefined) throw new Error("FreshVariable's filter not bound");
    return getFreshNode(val as FreshVariable, matched, freshCache);
  }
  if (isVariable(val)) {
    const resolved = assignment.get(val as Variable);
    if (resolved === undefined) throw new Error("Unbound variable in rule head");
    return resolved;
  }
  return val;
}

export function instantiateHead(
  head: PatternHead,
  assignment: Assignment,
  counter: { value: number },
  freshCache: FreshCache,
): Edge {
  return {
    id: head.id !== undefined ? resolve(head.id, assignment, freshCache) : { type: Symbol(`edge_${counter.value++}`) },
    source: resolve(head.source, assignment, freshCache),
    identifier: resolve(head.identifier, assignment, freshCache),
    target: resolve(head.target, assignment, freshCache),
  };
}

// ---- Rule decoding ----

export function decodeFreshRules(edges: Edge[]): StructuralRule[] {
  const freshVarsByFilterId = new Map<symbol, FreshVariable>();
  for (const edge of edges) {
    if (isFreshVariable(edge.source))
      freshVarsByFilterId.set((edge.source as FreshVariable).filterId, edge.source as FreshVariable);
    if (isFreshVariable(edge.target))
      freshVarsByFilterId.set((edge.target as FreshVariable).filterId, edge.target as FreshVariable);
    if (isFreshVariable(edge.id))
      freshVarsByFilterId.set((edge.id as FreshVariable).filterId, edge.id as FreshVariable);
  }

  return [...freshVarsByFilterId.entries()].map(([filterId, freshVar]) => {
    const reachableIds = new Set<symbol>([filterId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const edge of edges) {
        if (isFreshVariable(edge.source) || isFreshVariable(edge.target) || isFreshVariable(edge.id)) continue;
        const srcId = isVariable(edge.source) ? (edge.source as Variable).id : null;
        const tgtId = isVariable(edge.target) ? (edge.target as Variable).id : null;
        if (srcId !== null && reachableIds.has(srcId) && tgtId !== null && !reachableIds.has(tgtId)) {
          reachableIds.add(tgtId);
          changed = true;
        }
        if (tgtId !== null && reachableIds.has(tgtId) && srcId !== null && !reachableIds.has(srcId)) {
          reachableIds.add(srcId);
          changed = true;
        }
      }
    }

    const body: Pattern[] = edges
      .filter(
        e =>
          !isFreshVariable(e.source) &&
          !isFreshVariable(e.target) &&
          !isFreshVariable(e.id) &&
          ((isVariable(e.source) && reachableIds.has((e.source as Variable).id)) ||
            (isVariable(e.target) && reachableIds.has((e.target as Variable).id))),
      )
      .map(e => ({
        source: e.source as Id | Variable,
        identifier: e.identifier,
        target: e.target as Id | Variable,
        targetAsNode: isVariable(e.target) ? true : undefined,
      }));

    const heads: PatternHead[] = edges
      .filter(e => e.source === freshVar || e.target === freshVar || e.id === freshVar)
      .map(e => ({ id: e.id, source: e.source, identifier: e.identifier, target: e.target }));

    // ---- Extract existential variables from body ----
    // An existential is a source-only Variable (never appears as target) that isn't the
    // FreshVariable's paired variable.  Its patterns define an anonymous node rather than
    // search for an existing one.
    const targetVarIds = new Set<symbol>();
    for (const p of body) {
      if (isVariable(p.target)) targetVarIds.add((p.target as Variable).id);
    }
    const existentialIds = new Set<symbol>();
    for (const p of body) {
      if (!isVariable(p.source)) continue;
      const srcId = (p.source as Variable).id;
      if (srcId === filterId) continue; // paired variable — not existential
      if (!targetVarIds.has(srcId)) existentialIds.add(srcId);
    }

    let filteredBody = body;
    let existentials: ExistentialGroup[] = [];
    if (existentialIds.size > 0) {
      filteredBody = [];
      const groupMap = new Map<symbol, ExistentialGroup>();
      for (const p of body) {
        if (isVariable(p.source) && existentialIds.has((p.source as Variable).id)) {
          const v = p.source as Variable;
          if (!groupMap.has(v.id)) groupMap.set(v.id, { variable: v, patterns: [] });
          groupMap.get(v.id)!.patterns.push(p);
        } else {
          filteredBody.push(p);
        }
      }
      existentials = [...groupMap.values()];
    }

    return { body: filteredBody, existentials, heads };
  });
}

export function decodePrimitiveRule(p: PrimitiveFunction): PrimitiveRule {
  const body: Pattern[] = p.body
    .filter(e => e.identifier.type !== EMIT_REL)
    .map(e => ({
      source: e.source as Id | Variable,
      identifier: e.identifier,
      target: e.target as Id | Variable,
    }));
  return { body, compute: p.compute, produces: p.produces, rawBody: p.body };
}

// Metadata edge symbols to filter from pattern matching.
const META_RELS = new Set([EMIT_REL, COMPUTE_REL, PRODUCES_REL]);

function isMetaEdge(e: Edge): boolean {
  return META_RELS.has(e.identifier.type);
}

// Discover primitives from edges: find computeRel edges and collect their body patterns.
// Body patterns are variable-containing edges reachable from the same variable set as the
// typeRel edge pointing to the compute node's source.
export function decodePrimitiveEdges(edges: Edge[]): PrimitiveRule[] {
  // Index: type symbol → compute fn, produces, raw edges.
  const computeByType = new Map<symbol, (assignment: Assignment) => Edge | null>();
  const producesByType = new Map<symbol, Id[]>();

  for (const e of edges) {
    if (e.identifier.type === COMPUTE_REL && (e.target as any)?.type === COMPUTE_FN) {
      computeByType.set((e.source as Id).type, (e.target as any).fn);
    }
    if (e.identifier.type === PRODUCES_REL && !isVariable(e.source)) {
      const key = (e.source as Id).type;
      if (!producesByType.has(key)) producesByType.set(key, []);
      producesByType.get(key)!.push(e.target as Id);
    }
  }

  // Compute structural rule variable ids (variables reachable from FreshVariables).
  // These should be excluded when finding the primitive's call variable.
  const structuralVarIds = new Set<symbol>();
  for (const e of edges) {
    if (isFreshVariable(e.source)) structuralVarIds.add((e.source as FreshVariable).filterId);
    if (isFreshVariable(e.target)) structuralVarIds.add((e.target as FreshVariable).filterId);
    if (e.id !== undefined && isFreshVariable(e.id)) structuralVarIds.add((e.id as FreshVariable).filterId);
  }
  if (structuralVarIds.size > 0) {
    let changed = true;
    while (changed) {
      changed = false;
      for (const e of edges) {
        if (isFreshVariable(e.source) || isFreshVariable(e.target) || (e.id !== undefined && isFreshVariable(e.id))) continue;
        const srcId = isVariable(e.source) ? (e.source as Variable).id : null;
        const tgtId = isVariable(e.target) ? (e.target as Variable).id : null;
        if (srcId !== null && structuralVarIds.has(srcId) && tgtId !== null && !structuralVarIds.has(tgtId)) {
          structuralVarIds.add(tgtId); changed = true;
        }
        if (tgtId !== null && structuralVarIds.has(tgtId) && srcId !== null && !structuralVarIds.has(srcId)) {
          structuralVarIds.add(srcId); changed = true;
        }
      }
    }
  }

  const rules: PrimitiveRule[] = [];

  for (const [typeSymbol, compute] of computeByType) {
    // Find the call variable: source of an edge whose target is this type node.
    // Prefer variables that are NOT part of structural rules.
    let callVarId: symbol | null = null;
    let fallbackCallVarId: symbol | null = null;
    for (const e of edges) {
      if (isVariable(e.source) && !isFreshVariable(e.source) &&
          !isVariable(e.target) && (e.target as Id).type === typeSymbol &&
          !isMetaEdge(e)) {
        const varId = (e.source as Variable).id;
        if (!structuralVarIds.has(varId)) {
          callVarId = varId;
          break;
        } else if (fallbackCallVarId === null) {
          fallbackCallVarId = varId;
        }
      }
    }
    if (callVarId === null) callVarId = fallbackCallVarId;
    if (callVarId === null) continue;

    // Expand reachable variable ids from the call variable,
    // but do not cross into structural rule variables.
    const reachableIds = new Set<symbol>([callVarId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const e of edges) {
        if (isMetaEdge(e) || isFreshVariable(e.source) || isFreshVariable(e.target)) continue;
        const srcId = isVariable(e.source) ? (e.source as Variable).id : null;
        const tgtId = isVariable(e.target) ? (e.target as Variable).id : null;
        if (srcId && reachableIds.has(srcId) && tgtId && !reachableIds.has(tgtId) && !structuralVarIds.has(tgtId)) {
          reachableIds.add(tgtId); changed = true;
        }
        if (tgtId && reachableIds.has(tgtId) && srcId && !reachableIds.has(srcId) && !structuralVarIds.has(srcId)) {
          reachableIds.add(srcId); changed = true;
        }
      }
    }

    // Collect body edges (non-meta, non-fresh, reachable).
    const bodyEdges: Edge[] = [];
    const rawEdges: Edge[] = [];
    for (const e of edges) {
      if (isFreshVariable(e.source) || isFreshVariable(e.target)) continue;
      if (isMetaEdge(e)) {
        if (!isVariable(e.source) && (e.source as Id).type === typeSymbol) rawEdges.push(e);
        continue;
      }
      const srcId = isVariable(e.source) ? (e.source as Variable).id : null;
      const tgtId = isVariable(e.target) ? (e.target as Variable).id : null;
      if ((srcId && reachableIds.has(srcId)) || (tgtId && reachableIds.has(tgtId))) {
        bodyEdges.push(e);
        rawEdges.push(e);
      }
    }

    const body: Pattern[] = bodyEdges.map(e => ({
      source: e.source as Id | Variable,
      identifier: e.identifier,
      target: e.target as Id | Variable,
    }));

    rules.push({ body, compute, produces: producesByType.get(typeSymbol), rawBody: rawEdges });
  }

  return rules;
}
