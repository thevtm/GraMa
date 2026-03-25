import { Edge, variable } from "../../graph-model";
import { typeRel, resultRel } from "../identifiers";
import { trueNode } from "../booleans";
import { arg1Rel, arg2Rel } from "../eq/vocabulary";
import { reachNode, edgeRel } from "./vocabulary";

// Base: reach(a, b) when a --edgeRel--> b
const [$callBase, callBase$] = variable();
const [$aBase] = variable();
const [$bBase] = variable();

// Recursive: reach(a, b) when a --edgeRel--> c and reach(c, b)
const [$callRec, callRec$] = variable();
const [$aRec] = variable();
const [$bRec] = variable();
const [$c] = variable();
const [$reachCall] = variable();

export const reachRuleEdges: Edge[] = [
  // Base
  { source: $callBase, identifier: typeRel, target: reachNode },
  { source: $callBase, identifier: arg1Rel, target: $aBase },
  { source: $callBase, identifier: arg2Rel, target: $bBase },
  { source: $aBase, identifier: edgeRel, target: $bBase },
  { id: callBase$, source: $callBase, identifier: resultRel, target: trueNode },

  // Recursive
  { source: $callRec, identifier: typeRel, target: reachNode },
  { source: $callRec, identifier: arg1Rel, target: $aRec },
  { source: $callRec, identifier: arg2Rel, target: $bRec },
  { source: $aRec, identifier: edgeRel, target: $c },
  { source: $reachCall, identifier: typeRel, target: reachNode },
  { source: $reachCall, identifier: arg1Rel, target: $c },
  { source: $reachCall, identifier: arg2Rel, target: $bRec },
  { source: $reachCall, identifier: resultRel, target: trueNode },
  { id: callRec$, source: $callRec, identifier: resultRel, target: trueNode },
];
