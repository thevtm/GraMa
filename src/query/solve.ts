// Backward-chaining solver.
//
// solve() drives fixpoint derivation: for a given pattern, it repeatedly
// fires structural and primitive rules until no new edges are produced.
// solveBody() resolves rule bodies against the pool.
// processExistentials() materializes existential nodes and sub-queries.

import { Edge, Id, Variable, idEquals, isVariable } from "../graph-model/graph";
import { identityRel } from "../graph-model/identifiers";
import { Assignment, matchPattern } from "../graph-model/match";
import {
  ExistentialGroup,
  instantiateHead,
  isAbsencePattern,
  resolvePattern,
  toPositivePattern,
  withId,
} from "../graph-model/rules";
import { ConcretePattern, idKey, patternKey, toConcrete } from "./pattern-key";
import { QueryContext, addDerived, edgeKey, poolMatching, unifyHead } from "./context";

// ---- Backward-chaining solve ----

export function solve(pattern: ConcretePattern, ctx: QueryContext): Edge[] {
  const key = patternKey(pattern);

  if (ctx.inProgress.has(key)) {
    // Recursive call — return what the pool has so far.
    return poolMatching(pattern, ctx);
  }

  ctx.inProgress.add(key);

  // Fixpoint: keep deriving until no new edges are produced.
  let changed = true;
  while (changed) {
    changed = deriveForPattern(pattern, ctx);
  }

  ctx.inProgress.delete(key);
  return poolMatching(pattern, ctx);
}

function deriveForPattern(pattern: ConcretePattern, ctx: QueryContext): boolean {
  let changed = false;

  // Structural rules: find rules whose heads could produce edges matching the pattern.
  for (const rule of ctx.structuralRules) {
    for (const head of rule.heads) {
      const headAssignment = unifyHead(head, pattern, new Map());
      if (headAssignment === null) continue;

      const bodyAssignments = solveBody(rule.body, headAssignment, ctx);
      for (const bodyAssignment of bodyAssignments) {
        const extendedList = processExistentials(rule.existentials, bodyAssignment, ctx);
        for (const assignment of extendedList) {
          const edge = instantiateHead(head, assignment, ctx.counter, ctx.freshCache);
          if (addDerived(edge, ctx)) changed = true;
        }
      }
    }
  }

  // Primitive rules: check if the primitive could produce edges matching the pattern.
  for (const rule of ctx.primitiveRules) {
    if (
      rule.produces &&
      !rule.produces.some(id => pattern.identifier === undefined || idEquals(pattern.identifier, id))
    )
      continue;

    const bodyAssignments = solveBody(rule.body, new Map(), ctx);
    for (const assignment of bodyAssignments) {
      const edge = rule.compute(assignment);
      if (edge !== null && addDerived(edge, ctx)) changed = true;
    }
  }

  return changed;
}

// ---- Body solving ----

function solveBody(patterns: (Edge | any)[], initialAssignment: Assignment, ctx: QueryContext): Assignment[] {
  type State = { assignment: Assignment; consumed: Set<Edge> };
  let states: State[] = [{ assignment: initialAssignment, consumed: new Set() }];

  for (const pattern of patterns) {
    if (isAbsencePattern(pattern)) {
      states = states.filter(({ assignment }) => {
        const resolved = resolvePattern(pattern, assignment);
        const positive = toPositivePattern(resolved);
        const concreteP = toConcrete(positive);
        const candidates = solve(concreteP, ctx);
        return !candidates.some(edge => matchPattern(edge, positive) !== null);
      });
    } else {
      const next: State[] = [];
      for (const { assignment, consumed } of states) {
        const resolved = resolvePattern(pattern, assignment);
        const concreteP = toConcrete(resolved);
        const candidates = solve(concreteP, ctx);

        for (const edge of candidates) {
          if (consumed.has(edge)) continue;
          const result = matchPattern(edge, pattern, assignment);
          if (result !== null) {
            const newConsumed = new Set(consumed);
            newConsumed.add(edge);
            next.push({ assignment: result, consumed: newConsumed });
          }
        }
      }
      states = next;
    }
  }

  return states.map(s => s.assignment);
}

// ---- Existential processing ----

const objNums = new WeakMap<object, number>();
let objNumCounter = 0;
function objNum(o: object): number {
  if (!objNums.has(o)) objNums.set(o, objNumCounter++);
  return objNums.get(o)!;
}

function processExistentials(
  groups: ExistentialGroup[],
  assignment: Assignment,
  ctx: QueryContext,
): Assignment[] {
  if (groups.length === 0) return [assignment];

  let assignments: Assignment[] = [assignment];

  for (const group of groups) {
    const nextAssignments: Assignment[] = [];

    for (const currentAssignment of assignments) {
      const specParts: { identifier: Id; target: Id }[] = [];
      const queryParts: { identifier: Id; targetVar: Variable }[] = [];
      // Constraints: concrete targets that must be verified (not asserted).
      // e.g., { source: $eq, identifier: resultRel, target: trueNode } —
      // the result must actually be trueNode, not just assumed.
      const constraintParts: { identifier: Id; target: Id }[] = [];

      for (const p of group.patterns) {
        if (isAbsencePattern(p)) continue; // handled after sub-queries
        const ident = p.identifier as Id;
        if (isVariable(p.target)) {
          const bound = currentAssignment.get(p.target as Variable);
          if (bound !== undefined) {
            specParts.push({ identifier: ident, target: bound });
          } else {
            queryParts.push({ identifier: ident, targetVar: p.target as Variable });
          }
        } else if (ctx.producedIdentifiers.has(ident.type)) {
          // Concrete target for a produced identifier (e.g., resultRel→trueNode)
          // is a constraint — verify the derived result matches, don't assert it.
          constraintParts.push({ identifier: ident, target: p.target as Id });
        } else {
          // Other concrete targets are inputs (e.g., argRel→numberNode(1)).
          specParts.push({ identifier: ident, target: p.target as Id });
        }
      }

      // Content-addressed key: same group + same spec → same node.
      const groupKey = `${objNum(group.variable.id as unknown as object)}:`;
      const key =
        groupKey +
        specParts
          .map(s => `${idKey(s.identifier)}→${idKey(s.target)}`)
          .sort()
          .join(";");

      let node = ctx.existentialCache.get(key);
      if (!node) {
        node = { type: Symbol("existential") };
        ctx.existentialCache.set(key, node);

        // Add spec edges to the base pool so solve can find them.
        for (const s of specParts) {
          const e = withId({ source: node, identifier: s.identifier, target: s.target });
          const k = edgeKey(e);
          if (!ctx.edgeKeys.has(k)) {
            ctx.edgeKeys.add(k);
            ctx.baseEdges.push(e);
          }
        }
      }

      // Resolve query patterns (unbound targets) by sub-querying.
      let subAssignments: Assignment[] = [new Map(currentAssignment)];
      for (const q of queryParts) {
        const nextSub: Assignment[] = [];
        for (const sub of subAssignments) {
          const bound = sub.get(q.targetVar);
          if (bound !== undefined) {
            const candidates = solve({ source: node!, identifier: q.identifier, target: bound }, ctx);
            if (candidates.length > 0) nextSub.push(sub);
          } else {
            const candidates = solve({ source: node!, identifier: q.identifier }, ctx);
            for (const edge of candidates) {
              if (idEquals(edge.identifier, identityRel)) continue;
              const extended = new Map(sub);
              extended.set(q.targetVar, edge.target);
              nextSub.push(extended);
            }
          }
        }
        subAssignments = nextSub;
      }

      // Verify constraint parts: concrete targets that must match derived results.
      if (constraintParts.length > 0) {
        const verified: Assignment[] = [];
        for (const sub of subAssignments) {
          const allSatisfied = constraintParts.every(c => {
            const candidates = solve({ source: node!, identifier: c.identifier, target: c.target }, ctx);
            return candidates.length > 0;
          });
          if (allSatisfied) verified.push(sub);
        }
        subAssignments = verified;
      }

      // Check absence patterns against the materialized node.
      const absencePatterns = group.patterns.filter(isAbsencePattern);
      for (const sub of subAssignments) {
        if (absencePatterns.length > 0) {
          const tempAssignment = new Map(sub);
          tempAssignment.set(group.variable, node!);
          const blocked = absencePatterns.some(absPattern => {
            const resolved = resolvePattern(absPattern, tempAssignment);
            const positive = toPositivePattern(resolved);
            const concreteP = toConcrete(positive);
            const candidates = solve(concreteP, ctx);
            return candidates.some(edge => matchPattern(edge, positive) !== null);
          });
          if (!blocked) nextAssignments.push(sub);
        } else {
          nextAssignments.push(sub);
        }
      }
    }

    assignments = nextAssignments;
  }

  return assignments;
}
