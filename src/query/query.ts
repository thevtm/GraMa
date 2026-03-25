// Backward-chaining query engine.
//
// Start from the query pattern, find rules whose heads match, recursively
// solve body patterns via sub-queries.  A shared derived-edge pool and
// in-progress cycle detection handle recursive rules (fixpoint within
// each solve call).
//
// Existential nodes are materialized on demand with content-addressed caching.
// Absence patterns are evaluated inline — the recursive solve naturally
// ensures positive edges are derived before absence is checked.

import { Edge, Graph, Pattern, isFreshVariable, isVariable, idEquals } from "../graph-model/graph";
import { identityRel, COMPUTE_REL, EMIT_REL, PRODUCES_REL } from "../graph-model/identifiers";
import { decodeFreshRules, decodePrimitiveRule, decodePrimitiveEdges, withId } from "../graph-model/rules";
import { toConcrete } from "./pattern-key";
import { QueryContext, edgeKey } from "./context";
import { groundOrphanVariables } from "./grounding";
import { solve } from "./solve";

export function query(graph: Graph, pattern: Pattern): Edge[] {
  // Ground orphan Variables (anonymous nodes) before rule decoding.
  const { edges: groundedEdges, pattern: groundedPattern } = groundOrphanVariables(graph.edges, pattern);

  const allStructural = decodeFreshRules(groundedEdges);
  // Discover primitives from both legacy graph.primitives and from edges (computeRel).
  const legacyPrimitives = (graph.primitives ?? []).map(decodePrimitiveRule);
  const edgePrimitives = decodePrimitiveEdges(groundedEdges);
  const allPrimitive = [...legacyPrimitives, ...edgePrimitives];
  const rootPattern = toConcrete(groundedPattern);

  // Meta-edge symbols to exclude from base edges.
  const metaRels = new Set([COMPUTE_REL, EMIT_REL, PRODUCES_REL]);

  // Base edges: only concrete (no Variables/FreshVariables in source/target/id), no meta edges.
  const baseEdges: Edge[] = groundedEdges
    .filter(
      e =>
        !metaRels.has(e.identifier.type) &&
        !isVariable(e.source) &&
        !isFreshVariable(e.source) &&
        !isVariable(e.target) &&
        !isFreshVariable(e.target) &&
        !(e.id !== undefined && (isVariable(e.id) || isFreshVariable(e.id))),
    )
    .map(withId);

  // Collect all identifiers that primitives can produce.
  const producedIdentifiers = new Set<symbol>();
  for (const p of allPrimitive) {
    if (p.produces) {
      for (const id of p.produces) producedIdentifiers.add(id.type);
    }
  }

  const ctx: QueryContext = {
    baseEdges,
    derivedEdges: [],
    edgeKeys: new Set(baseEdges.map(edgeKey)),
    structuralRules: allStructural,
    primitiveRules: allPrimitive,
    freshCache: new Map(),
    counter: { value: 0 },
    existentialCache: new Map(),
    inProgress: new Set(),
    identityCache: new Map(),
    producedIdentifiers,
  };

  const results = solve(rootPattern, ctx);
  return results.filter(e => !idEquals(e.identifier, identityRel));
}
