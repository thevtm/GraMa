import { Edge, missingNode, variable } from "../../graph-model";
import { computeFn, computeRel, producesRel } from "../../graph-model/identifiers";
import { nextRel, typeRel, indexRel } from "../identifiers";
import { collectionElementNode, indexNode } from "./vocabulary";

// Base case: the first element (no incoming nextRel) gets index 0.
const [$elemBase, elemBase$] = variable();
export const indexBaseEdges: Edge[] = [
  { source: $elemBase, identifier: typeRel, target: collectionElementNode },
  { source: missingNode, identifier: nextRel, target: $elemBase }, // absence: nothing points here via next
  { id: elemBase$, source: $elemBase, identifier: indexRel, target: indexNode(0) },
];

// Inductive case: if an element has index N and points to a next element, that next gets N+1.
const [$elem] = variable();
const [$next] = variable();
const [$n] = variable();

export const indexNextEdges: Edge[] = [
  { source: $elem as any, identifier: typeRel, target: collectionElementNode },
  { source: $elem as any, identifier: indexRel, target: $n as any },
  { source: $elem as any, identifier: nextRel, target: $next as any },
  { source: collectionElementNode, identifier: producesRel, target: indexRel },
  { source: collectionElementNode, identifier: computeRel, target: computeFn((assignment) => {
    const next = assignment.get($next)!;
    const n = assignment.get($n)!;
    return { source: next, identifier: indexRel, target: indexNode((n as any).index + 1) };
  }) },
];
