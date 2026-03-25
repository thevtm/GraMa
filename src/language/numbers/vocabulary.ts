import { Id } from "../../graph-model";
import { Edge } from "../../graph-model/graph";
import { emitRel, valueEmitFn } from "../../graph-model/identifiers";

export const NUMBER = Symbol("number");
export const SUM = Symbol("sum");
export const ARG_REL = Symbol("arg");

export const numberTypeNode: Id = { type: NUMBER };
export const sumNode: Id = { type: SUM };
export const argRel: Id = { type: ARG_REL };

export function numberNode(value: number): Id {
  return { type: NUMBER, args: [value] };
}

export function valueOf(node: Id): number {
  return (node.args as [number])[0];
}

export const numberEmitEdges: Edge[] = [
  { source: numberTypeNode, identifier: emitRel, target: valueEmitFn((node) => String(node.args![0])) },
];
