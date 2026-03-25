import { Edge } from "../../graph-model";
import { typeRel } from "../identifiers";
import { stringNode, stringTypeNode } from "./vocabulary";

export function string(value: string): { node: ReturnType<typeof stringNode>; edges: Edge[] } {
  const node = stringNode(value);
  return {
    node,
    edges: [{ source: node, identifier: typeRel, target: stringTypeNode }],
  };
}
