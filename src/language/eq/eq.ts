import { Edge, idEquals, variable } from "../../graph-model";
import { computeFn, computeRel, producesRel } from "../../graph-model/identifiers";
import { typeRel, resultRel, emitRel, emitFn } from "../identifiers";
import { falseNode, trueNode } from "../booleans";
import { eqNode, arg1Rel, arg2Rel } from "./vocabulary";

const [$call] = variable();
const [$a] = variable();
const [$b] = variable();

export const eqEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: eqNode },
  { source: $call, identifier: arg1Rel, target: $a },
  { source: $call, identifier: arg2Rel, target: $b },
  { source: eqNode, identifier: emitRel, target: emitFn((args) => `${args[0]} === ${args[1]}`) },
  { source: eqNode, identifier: producesRel, target: resultRel },
  { source: eqNode, identifier: computeRel, target: computeFn((assignment) => {
    const a = assignment.get($a)!;
    const b = assignment.get($b)!;
    return {
      source: assignment.get($call)!,
      identifier: resultRel,
      target: idEquals(a, b) ? trueNode : falseNode,
    };
  }) },
];
