// Orphan variable grounding.
//
// Variables in edges fall into three categories:
//   1. Rule variables — connected to FreshVariables (structural rules) or
//      primitive body patterns (computeRel edges). These define rules.
//   2. Anchor variables — user-named output bindings.
//   3. Orphan variables — anonymous nodes that should be grounded to
//      unique concrete Ids before query execution.
//
// This module identifies orphans and replaces them with fresh concrete Ids.

import { Edge, FreshVariable, Id, Pattern, Variable, isAnchor, isFreshVariable, isVariable } from "../graph-model/graph";
import { COMPUTE_REL, EMIT_REL, PRODUCES_REL } from "../graph-model/identifiers";

function findRuleVariableIds(edges: Edge[]): Set<symbol> {
  const ruleVarIds = new Set<symbol>();
  // Seed from FreshVariable-connected edges (structural rules).
  for (const edge of edges) {
    if (isFreshVariable(edge.source)) ruleVarIds.add((edge.source as FreshVariable).filterId);
    if (isFreshVariable(edge.target)) ruleVarIds.add((edge.target as FreshVariable).filterId);
    if (edge.id !== undefined && isFreshVariable(edge.id)) ruleVarIds.add((edge.id as FreshVariable).filterId);
  }

  // Also seed from primitive edge patterns.
  const primitiveVarIds = findPrimitiveVariableIds(edges);
  for (const id of primitiveVarIds) ruleVarIds.add(id);

  if (ruleVarIds.size === 0) return ruleVarIds;

  let changed = true;
  while (changed) {
    changed = false;
    for (const edge of edges) {
      if (isFreshVariable(edge.source) || isFreshVariable(edge.target) || (edge.id !== undefined && isFreshVariable(edge.id)))
        continue;
      const srcId = isVariable(edge.source) ? (edge.source as Variable).id : null;
      const tgtId = isVariable(edge.target) ? (edge.target as Variable).id : null;
      if (srcId !== null && ruleVarIds.has(srcId) && tgtId !== null && !ruleVarIds.has(tgtId)) {
        ruleVarIds.add(tgtId);
        changed = true;
      }
      if (tgtId !== null && ruleVarIds.has(tgtId) && srcId !== null && !ruleVarIds.has(srcId)) {
        ruleVarIds.add(srcId);
        changed = true;
      }
    }
  }
  return ruleVarIds;
}

// Find variable ids that belong to primitive edge definitions.
// Uses the same scoping logic as decodePrimitiveEdges to avoid mixing
// primitive variables with structural rule variables or orphan variables.
function findPrimitiveVariableIds(edges: Edge[]): Set<symbol> {
  const result = new Set<symbol>();

  // Find type symbols that have computeRel edges.
  const computeTypes = new Set<symbol>();
  for (const e of edges) {
    if (e.identifier.type === COMPUTE_REL && !isVariable(e.source)) {
      computeTypes.add((e.source as Id).type);
    }
  }
  if (computeTypes.size === 0) return result;

  // Compute structural var ids to exclude.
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

  const META_RELS = new Set([EMIT_REL, COMPUTE_REL, PRODUCES_REL]);

  // Build a set of variable ids that have at least one edge with another
  // non-structural, non-fresh, non-anchor variable as target. These are more likely to be
  // primitive definition variables (which connect to other primitive variables
  // like arg slots) rather than user orphan variables (which connect to concrete values
  // or anchors).
  const hasVarTargetIds = new Set<symbol>();
  for (const e of edges) {
    if (isVariable(e.source) && !isFreshVariable(e.source) && !isAnchor(e.source) &&
        isVariable(e.target) && !isFreshVariable(e.target) && !isAnchor(e.target) &&
        !structuralVarIds.has((e.source as Variable).id) &&
        !structuralVarIds.has((e.target as Variable).id)) {
      hasVarTargetIds.add((e.source as Variable).id);
    }
  }

  for (const typeSymbol of computeTypes) {
    // Find the primitive's call variable (not a structural variable).
    // Prefer variables that have variable-to-variable connections (primitive body pattern)
    // over variables that only connect to concrete nodes (user orphans).
    let callVarId: symbol | null = null;
    let fallbackVarId: symbol | null = null;
    for (const e of edges) {
      if (isVariable(e.source) && !isFreshVariable(e.source) &&
          !isVariable(e.target) && (e.target as Id).type === typeSymbol &&
          !META_RELS.has(e.identifier.type) &&
          !structuralVarIds.has((e.source as Variable).id)) {
        const varId = (e.source as Variable).id;
        if (hasVarTargetIds.has(varId)) {
          callVarId = varId;
          break;
        } else if (fallbackVarId === null) {
          fallbackVarId = varId;
        }
      }
    }
    if (callVarId === null) callVarId = fallbackVarId;
    if (callVarId === null) continue;

    // Expand reachable from call variable, excluding structural vars.
    const reachable = new Set<symbol>([callVarId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const e of edges) {
        if (META_RELS.has(e.identifier.type) || isFreshVariable(e.source) || isFreshVariable(e.target)) continue;
        const srcId = isVariable(e.source) ? (e.source as Variable).id : null;
        const tgtId = isVariable(e.target) ? (e.target as Variable).id : null;
        if (srcId && reachable.has(srcId) && tgtId && !reachable.has(tgtId) && !structuralVarIds.has(tgtId)) {
          reachable.add(tgtId); changed = true;
        }
        if (tgtId && reachable.has(tgtId) && srcId && !reachable.has(srcId) && !structuralVarIds.has(srcId)) {
          reachable.add(srcId); changed = true;
        }
      }
    }

    for (const id of reachable) result.add(id);
  }

  return result;
}

export function groundOrphanVariables(edges: Edge[], pattern: Pattern): { edges: Edge[]; pattern: Pattern } {
  const ruleVarIds = findRuleVariableIds(edges);

  const orphanMap = new Map<symbol, Id>();
  const collect = (val: unknown) => {
    if (isVariable(val) && !isFreshVariable(val) && !isAnchor(val)) {
      const v = val as Variable;
      if (!ruleVarIds.has(v.id) && !orphanMap.has(v.id)) {
        orphanMap.set(v.id, { type: Symbol("anon") });
      }
    }
  };
  for (const edge of edges) {
    collect(edge.source);
    collect(edge.target);
    if (edge.id !== undefined) collect(edge.id);
  }
  collect(pattern.source);
  collect(pattern.target);
  if (pattern.id !== undefined) collect(pattern.id);

  if (orphanMap.size === 0) return { edges, pattern };

  const sub = (val: any): any => {
    if (isVariable(val) && !isFreshVariable(val)) {
      const concrete = orphanMap.get((val as Variable).id);
      if (concrete !== undefined) return concrete;
    }
    return val;
  };

  return {
    edges: edges.map(e => ({
      ...e,
      source: sub(e.source),
      target: sub(e.target),
      ...(e.id !== undefined ? { id: sub(e.id) } : {}),
    })),
    pattern: {
      ...pattern,
      source: sub(pattern.source),
      target: sub(pattern.target),
      ...(pattern.id !== undefined ? { id: sub(pattern.id) } : {}),
    },
  };
}
