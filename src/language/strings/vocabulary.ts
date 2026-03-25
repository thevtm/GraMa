import { Id } from "../../graph-model";
import { Edge } from "../../graph-model/graph";
import { emitRel, valueEmitFn } from "../../graph-model/identifiers";

export const STRING = Symbol("string");

export const stringTypeNode: Id = { type: STRING };

export function stringNode(value: string): Id {
  return { type: STRING, args: [value] };
}

export function valueOf(node: Id): string {
  return (node.args as [string])[0];
}

export const stringEmitEdges: Edge[] = [
  { source: stringTypeNode, identifier: emitRel, target: valueEmitFn((node) => JSON.stringify(node.args![0])) },
];
