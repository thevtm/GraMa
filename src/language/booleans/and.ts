import { Edge, variable } from "../../graph-model";
import { typeRel, resultRel } from "../identifiers";
import { andNode, trueNode, falseNode, arg1Rel, arg2Rel } from "./vocabulary";

// and(true,  true)  → true
const [$callTT, callTT$] = variable();
const andTrueTrueEdges: Edge[] = [
  { source: $callTT, identifier: typeRel, target: andNode },
  { source: $callTT, identifier: arg1Rel, target: trueNode },
  { source: $callTT, identifier: arg2Rel, target: trueNode },
  { id: callTT$, source: $callTT, identifier: resultRel, target: trueNode },
];

// and(false, _) → false
const [$callF1, callF1$] = variable();
const andFalse1Edges: Edge[] = [
  { source: $callF1, identifier: typeRel, target: andNode },
  { source: $callF1, identifier: arg1Rel, target: falseNode },
  { id: callF1$, source: $callF1, identifier: resultRel, target: falseNode },
];

// and(_, false) → false
const [$callF2, callF2$] = variable();
const andFalse2Edges: Edge[] = [
  { source: $callF2, identifier: typeRel, target: andNode },
  { source: $callF2, identifier: arg2Rel, target: falseNode },
  { id: callF2$, source: $callF2, identifier: resultRel, target: falseNode },
];

export const andRuleEdges: Edge[] = [...andTrueTrueEdges, ...andFalse1Edges, ...andFalse2Edges];
