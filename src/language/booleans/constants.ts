import { Edge } from "../../graph-model";
import { typeRel } from "../identifiers";
import { trueNode, falseNode, booleanNode } from "./vocabulary";

export const constants: Edge[] = [
  { source: trueNode, identifier: typeRel, target: booleanNode },
  { source: falseNode, identifier: typeRel, target: booleanNode },
];
