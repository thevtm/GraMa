// Query context — runtime state for the backward-chaining solver.
//
// Manages the edge pool (base + derived), identity self-loops,
// head unification, and deduplication.

import { Edge, Id, Variable, idEquals, isFreshVariable, isVariable } from "../graph-model/graph";
import { identityRel } from "../graph-model/identifiers";
import { Assignment } from "../graph-model/match";
import { FreshCache, PatternHead, PrimitiveRule, StructuralRule, withId } from "../graph-model/rules";
import { ConcretePattern, idKey, matchesConcrete, patternKey, toConcrete } from "./pattern-key";

// ---- Types ----

export type ExistentialCache = Map<string, Id>;

export interface QueryContext {
  baseEdges: Edge[];
  derivedEdges: Edge[];
  edgeKeys: Set<string>;
  structuralRules: StructuralRule[];
  primitiveRules: PrimitiveRule[];
  freshCache: FreshCache;
  counter: { value: number };
  existentialCache: ExistentialCache;
  inProgress: Set<string>;
  identityCache: Map<string, Edge>;
  // Identifiers that primitives can produce (used to distinguish
  // constraints from specs in existential groups).
  producedIdentifiers: Set<symbol>;
}

// ---- Head unification ----

export function unifyHead(head: PatternHead, pattern: ConcretePattern, initial: Assignment): Assignment | null {
  const assignment = new Map(initial);

  function unifyField(headField: Id | Variable, patternField: Id | undefined): boolean {
    if (patternField === undefined) return true;
    if (isFreshVariable(headField)) return false;
    if (isVariable(headField)) {
      const v = headField as Variable;
      const bound = assignment.get(v);
      if (bound !== undefined) return idEquals(bound, patternField);
      assignment.set(v, patternField);
      return true;
    }
    return idEquals(headField as Id, patternField);
  }

  if (!unifyField(head.source, pattern.source)) return null;
  if (!unifyField(head.identifier, pattern.identifier)) return null;
  if (!unifyField(head.target, pattern.target)) return null;
  return assignment;
}

// ---- Edge pool ----

export function* allEdges(ctx: QueryContext): Iterable<Edge> {
  yield* ctx.baseEdges;
  yield* ctx.derivedEdges;
}

export function edgeKey(e: Edge): string {
  return patternKey(toConcrete(e));
}

export function addDerived(edge: Edge, ctx: QueryContext): boolean {
  const e = withId(edge);
  const key = edgeKey(e);
  if (ctx.edgeKeys.has(key)) return false;
  ctx.edgeKeys.add(key);
  ctx.derivedEdges.push(e);
  return true;
}

// ---- Identity self-loops ----

function getIdentityEdge(node: Id, ctx: QueryContext): Edge {
  const key = idKey(node);
  let edge = ctx.identityCache.get(key);
  if (!edge) {
    edge = withId({ source: node, identifier: identityRel, target: node });
    ctx.identityCache.set(key, edge);
  }
  return edge;
}

function identityEdges(pattern: ConcretePattern, ctx: QueryContext): Edge[] {
  if (pattern.identifier !== undefined && !idEquals(pattern.identifier, identityRel)) return [];

  if (pattern.source !== undefined && pattern.target !== undefined) {
    if (idEquals(pattern.source, pattern.target)) {
      return [getIdentityEdge(pattern.source, ctx)];
    }
    return [];
  }
  if (pattern.source !== undefined) return [getIdentityEdge(pattern.source, ctx)];
  if (pattern.target !== undefined) return [getIdentityEdge(pattern.target, ctx)];

  // Wildcard — identity for all known nodes.
  const results: Edge[] = [];
  const seen = new Set<string>();
  for (const edge of allEdges(ctx)) {
    for (const node of [edge.source, edge.target]) {
      const k = idKey(node);
      if (!seen.has(k)) {
        seen.add(k);
        results.push(getIdentityEdge(node, ctx));
      }
    }
  }
  return results;
}

// ---- Pool matching ----

export function poolMatching(pattern: ConcretePattern, ctx: QueryContext): Edge[] {
  const results: Edge[] = [];
  for (const e of allEdges(ctx)) {
    if (matchesConcrete(e, pattern)) results.push(e);
  }
  for (const e of identityEdges(pattern, ctx)) {
    results.push(e);
  }
  return results;
}
