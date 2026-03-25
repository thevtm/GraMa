import { Edge, Id, Pattern, Variable, idEquals, isFreshVariable, isVariable } from "./graph";

export type Assignment = Map<Variable, Id>;

function matchValue(patternVal: Id | Variable | undefined, edgeVal: Id, assignment: Assignment): Assignment | null {
  if (patternVal === undefined) return assignment;
  if (isVariable(patternVal)) {
    if (isFreshVariable(edgeVal)) return null; // fresh nodes are not matchable data
    if ((edgeVal as unknown) === patternVal) return null; // prevent self-binding (a Variable should not match itself)
    const existing = assignment.get(patternVal);
    if (existing !== undefined) {
      return idEquals(existing, edgeVal) ? assignment : null;
    }
    const next = new Map(assignment);
    next.set(patternVal, edgeVal);
    return next;
  }
  return idEquals(patternVal, edgeVal) ? assignment : null;
}

export function matchPattern(edge: Edge, pattern: Pattern, assignment: Assignment = new Map()): Assignment | null {
  let current: Assignment | null = assignment;
  if (edge.id !== undefined) {
    current = matchValue(pattern.id, edge.id, current);
    if (current === null) return null;
  } else if (pattern.id !== undefined && !isVariable(pattern.id)) {
    return null;
  }
  current = matchValue(pattern.source, edge.source, current);
  if (current === null) return null;
  current = matchValue(pattern.identifier, edge.identifier, current);
  if (current === null) return null;
  current = matchValue(pattern.target, edge.target, current);
  return current;
}

export function findAssignments(edges: Edge[], pattern: Pattern, assignment: Assignment = new Map()): Assignment[] {
  const results: Assignment[] = [];
  for (const edge of edges) {
    const result = matchPattern(edge, pattern, assignment);
    if (result !== null) results.push(result);
  }
  return results;
}
