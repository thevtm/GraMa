import { Edge, idEquals, variable } from "../../graph-model";
import { computeFn, computeRel, producesRel } from "../../graph-model/identifiers";
import { typeRel, resultRel, emitRel, emitFn } from "../identifiers";
import { notNode, trueNode, falseNode, argRel } from "./vocabulary";

const [$call] = variable();
const [$arg] = variable();

export const notEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: notNode },
  { source: $call, identifier: argRel, target: $arg },
  { source: notNode, identifier: emitRel, target: emitFn((args) => `!${args[0]}`) },
  { source: notNode, identifier: producesRel, target: resultRel },
  { source: notNode, identifier: computeRel, target: computeFn((assignment) => {
    const arg = assignment.get($arg)!;
    return {
      source: assignment.get($call)!,
      identifier: resultRel,
      target: idEquals(arg, trueNode) ? falseNode : trueNode,
    };
  }) },
];
