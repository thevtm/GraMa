// Pattern key generation and concrete pattern matching.
//
// Provides content-addressable keys for patterns and edges,
// used for deduplication, caching, and cycle detection.

import { Edge, Id, Pattern, Variable, idEquals, isFreshVariable, isVariable } from "../graph-model/graph";

export type ConcretePattern = { source?: Id; identifier?: Id; target?: Id };

const objNums = new WeakMap<object, number>();
let objNumCounter = 0;
function objNum(o: object): number {
  if (!objNums.has(o)) objNums.set(o, objNumCounter++);
  return objNums.get(o)!;
}

export function idKey(id: Id | undefined): string {
  if (id === undefined) return "_";
  const typeKey = `t${objNum(id.type as unknown as object)}`;
  const extras = Object.keys(id)
    .filter(k => k !== "type")
    .sort()
    .map(k => {
      const v = id[k];
      return `${k}:${typeof v === "symbol" ? `s${objNum(v as unknown as object)}` : v}`;
    })
    .join(",");
  return extras ? `${typeKey}[${extras}]` : typeKey;
}

export function patternKey(p: ConcretePattern): string {
  return `${idKey(p.source)}|${idKey(p.identifier)}|${idKey(p.target)}`;
}

export function toConcrete(pattern: Pattern): ConcretePattern {
  const concrete = (v: Id | Variable | undefined): Id | undefined =>
    v === undefined || isVariable(v) || isFreshVariable(v) ? undefined : (v as Id);
  return {
    source: concrete(pattern.source),
    identifier: concrete(pattern.identifier),
    target: concrete(pattern.target),
  };
}

export function matchesConcrete(edge: Edge, p: ConcretePattern): boolean {
  if (p.source !== undefined && !idEquals(edge.source, p.source)) return false;
  if (p.identifier !== undefined && !idEquals(edge.identifier, p.identifier)) return false;
  if (p.target !== undefined && !idEquals(edge.target, p.target)) return false;
  return true;
}
