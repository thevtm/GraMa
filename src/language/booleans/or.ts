import { Edge, variable } from "../../graph-model";
import { typeRel, resultRel } from "../identifiers";
import { orNode, trueNode, falseNode, arg1Rel, arg2Rel } from "./vocabulary";

// or(true, _) → true  (for or(true, true), both this rule and orTrue2 fire; the duplicate result edge is deduped by the fixpoint)
const [$callT1, callT1$] = variable();
const orTrue1Edges: Edge[] = [
  { source: $callT1, identifier: typeRel, target: orNode },
  { source: $callT1, identifier: arg1Rel, target: trueNode },
  { id: callT1$, source: $callT1, identifier: resultRel, target: trueNode },
];

// or(_, true) → true
const [$callT2, callT2$] = variable();
const orTrue2Edges: Edge[] = [
  { source: $callT2, identifier: typeRel, target: orNode },
  { source: $callT2, identifier: arg2Rel, target: trueNode },
  { id: callT2$, source: $callT2, identifier: resultRel, target: trueNode },
];

// or(false, false) → false
const [$callFF, callFF$] = variable();
const orFalseFalseEdges: Edge[] = [
  { source: $callFF, identifier: typeRel, target: orNode },
  { source: $callFF, identifier: arg1Rel, target: falseNode },
  { source: $callFF, identifier: arg2Rel, target: falseNode },
  { id: callFF$, source: $callFF, identifier: resultRel, target: falseNode },
];

export const orRuleEdges: Edge[] = [...orTrue1Edges, ...orTrue2Edges, ...orFalseFalseEdges];
