import { Edge } from "../../graph-model";
import { typeRel } from "../identifiers";
import { numberNode, numberTypeNode } from "./vocabulary";

export function number(value: number): { node: ReturnType<typeof numberNode>; edges: Edge[] } {
  const node = numberNode(value);
  return {
    node,
    edges: [{ source: node, identifier: typeRel, target: numberTypeNode }],
  };
}
