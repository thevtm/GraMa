import { Edge, variable } from "../../graph-model";
import { computeFn, computeRel, producesRel } from "../../graph-model/identifiers";
import { typeRel, resultRel, emitRel, emitFn } from "../identifiers";
import { falseNode, trueNode } from "../booleans";
import { valueOf } from "../numbers";
import { gtNode, gtArg1Rel, gtArg2Rel } from "./vocabulary";

const [$call] = variable();
const [$a] = variable();
const [$b] = variable();

export const gtEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: gtNode },
  { source: $call, identifier: gtArg1Rel, target: $a },
  { source: $call, identifier: gtArg2Rel, target: $b },
  { source: gtNode, identifier: emitRel, target: emitFn((args) => `${args[0]} > ${args[1]}`) },
  { source: gtNode, identifier: producesRel, target: resultRel },
  { source: gtNode, identifier: computeRel, target: computeFn((assignment) => {
    const a = assignment.get($a)!;
    const b = assignment.get($b)!;
    return {
      source: assignment.get($call)!,
      identifier: resultRel,
      target: valueOf(a) > valueOf(b) ? trueNode : falseNode,
    };
  }) },
];
