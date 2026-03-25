import { Edge, variable } from "../../graph-model";
import { typeRel, resultRel } from "../identifiers";
import { xorNode, trueNode, falseNode, arg1Rel, arg2Rel } from "./vocabulary";

// xor(true, false) → true
const [$callTF, callTF$] = variable();
const xorTrueFalseEdges: Edge[] = [
  { source: $callTF, identifier: typeRel, target: xorNode },
  { source: $callTF, identifier: arg1Rel, target: trueNode },
  { source: $callTF, identifier: arg2Rel, target: falseNode },
  { id: callTF$, source: $callTF, identifier: resultRel, target: trueNode },
];

// xor(false, true) → true
const [$callFT, callFT$] = variable();
const xorFalseTrueEdges: Edge[] = [
  { source: $callFT, identifier: typeRel, target: xorNode },
  { source: $callFT, identifier: arg1Rel, target: falseNode },
  { source: $callFT, identifier: arg2Rel, target: trueNode },
  { id: callFT$, source: $callFT, identifier: resultRel, target: trueNode },
];

// xor(true, true) → false
const [$callTT, callTT$] = variable();
const xorTrueTrueEdges: Edge[] = [
  { source: $callTT, identifier: typeRel, target: xorNode },
  { source: $callTT, identifier: arg1Rel, target: trueNode },
  { source: $callTT, identifier: arg2Rel, target: trueNode },
  { id: callTT$, source: $callTT, identifier: resultRel, target: falseNode },
];

// xor(false, false) → false
const [$callFF, callFF$] = variable();
const xorFalseFalseEdges: Edge[] = [
  { source: $callFF, identifier: typeRel, target: xorNode },
  { source: $callFF, identifier: arg1Rel, target: falseNode },
  { source: $callFF, identifier: arg2Rel, target: falseNode },
  { id: callFF$, source: $callFF, identifier: resultRel, target: falseNode },
];

export const xorRuleEdges: Edge[] = [
  ...xorTrueFalseEdges,
  ...xorFalseTrueEdges,
  ...xorTrueTrueEdges,
  ...xorFalseFalseEdges,
];
