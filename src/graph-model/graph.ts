export type Id = { type: symbol; [key: string]: any };

export const VARIABLE = Symbol("variable");
export type Variable = { type: typeof VARIABLE; id: symbol };

export const FRESH = Symbol("fresh");
export type FreshVariable = { type: typeof FRESH; filterId: symbol };

export const MISSING = Symbol("missing");
export const missingNode: Id = { type: MISSING };
export function isMissing(x: Id): boolean {
  return x.type === MISSING;
}

export const ALL_EDGES = Symbol("all_edges");
export const ALL_EDGES_ELEMENT = Symbol("all_edges_element");
export const allEdgesNode: Id = { type: ALL_EDGES };

export function id(label?: string): Id {
  return { type: Symbol(label) };
}

export function variable(): [Variable, FreshVariable] {
  const sym = Symbol();
  return [
    { type: VARIABLE, id: sym },
    { type: FRESH, filterId: sym },
  ];
}

export const ANCHOR = Symbol("anchor");
export type Anchor = Variable & { anchor: typeof ANCHOR; name: string };

export function anchor(name: string): [Anchor, FreshVariable] {
  const sym = Symbol(name);
  return [
    { type: VARIABLE, id: sym, anchor: ANCHOR, name },
    { type: FRESH, filterId: sym },
  ];
}

export function isAnchor(x: unknown): x is Anchor {
  return isVariable(x) && (x as any).anchor === ANCHOR;
}

export function isVariable(x: unknown): x is Variable {
  return (x as Id)?.type === VARIABLE;
}

export function isFreshVariable(x: unknown): x is FreshVariable {
  return (x as Id)?.type === FRESH;
}

export function idEquals(a: Id, b: Id): boolean {
  if (a.type !== b.type) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    const aVal = a[key];
    const bVal = b[key];
    if (Array.isArray(aVal) && Array.isArray(bVal)) {
      if (aVal.length !== bVal.length) return false;
      for (let i = 0; i < aVal.length; i++) {
        if (aVal[i] !== bVal[i]) return false;
      }
    } else if (aVal !== bVal) {
      return false;
    }
  }
  return true;
}

export interface Edge {
  id?: Id;
  source: Id;
  identifier: Id;
  target: Id;
}

export interface Pattern {
  id?: Id | Variable;
  source?: Id | Variable;
  identifier?: Id | Variable;
  target?: Id | Variable;
  // When true, match target as-is even if it is an unbound variable (for capturing result slots).
  targetAsNode?: boolean;
}

export interface PrimitiveFunction {
  body: Edge[];
  compute: (assignment: Map<Variable, Id>) => Edge | null;
  // Identifiers this primitive can produce. When set, the query engine uses this to
  // skip the primitive if its output cannot contribute to the current query pattern.
  // Omit to always include (safe but less lazy).
  produces?: Id[];
}

export interface Graph {
  edges: Edge[];
  primitives?: PrimitiveFunction[];
}
