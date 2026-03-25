import { Edge, variable } from "../../graph-model";
import { computeFn, computeRel, producesRel } from "../../graph-model/identifiers";
import { typeRel, resultRel, emitRel, emitFn } from "../identifiers";
import { numberNode, sumNode, valueOf, argRel } from "./vocabulary";

const SUM_INSTANCE = Symbol("sum_instance");

export function sumInstance(a: number, b: number) {
  const node = { type: SUM_INSTANCE, args: [a, b] };
  return {
    node,
    edges: [
      { source: node, identifier: typeRel, target: sumNode },
      { source: node, identifier: argRel, target: numberNode(a) },
      { source: node, identifier: argRel, target: numberNode(b) },
    ],
  };
}

const [$x] = variable();
const [$a] = variable();
const [$b] = variable();

export const sumEdges: Edge[] = [
  { source: $x as any, identifier: typeRel, target: sumNode },
  { source: $x as any, identifier: argRel, target: $a as any },
  { source: $x as any, identifier: argRel, target: $b as any },
  { source: sumNode, identifier: emitRel, target: emitFn((args) => `${args[0]} + ${args[1]}`) },
  { source: sumNode, identifier: producesRel, target: resultRel },
  { source: sumNode, identifier: computeRel, target: computeFn((assignment) => {
    const x = assignment.get($x)!;
    const a = assignment.get($a)!;
    const b = assignment.get($b)!;
    return { source: x, identifier: resultRel, target: numberNode(valueOf(a) + valueOf(b)) };
  }) },
];
