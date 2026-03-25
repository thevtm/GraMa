import { Edge, variable } from "../../graph-model";
import { typeRel, resultRel } from "../identifiers";
import { notNode, argRel } from "../booleans/vocabulary";
import { eqNode, arg1Rel, arg2Rel, neqNode } from "./vocabulary";

// neq(a, b) = not(eq(a, b))

const [$call, call$] = variable();
const [$a] = variable();
const [$b] = variable();
const [$eqCall] = variable();
const [$eqResult] = variable();
const [$notCall] = variable();
const [$neqResult] = variable();

export const neqRuleEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: neqNode },
  { source: $call, identifier: arg1Rel, target: $a },
  { source: $call, identifier: arg2Rel, target: $b },

  { source: $eqCall, identifier: typeRel, target: eqNode },
  { source: $eqCall, identifier: arg1Rel, target: $a },
  { source: $eqCall, identifier: arg2Rel, target: $b },
  { source: $eqCall, identifier: resultRel, target: $eqResult },

  { source: $notCall, identifier: typeRel, target: notNode },
  { source: $notCall, identifier: argRel, target: $eqResult },
  { source: $notCall, identifier: resultRel, target: $neqResult },

  { id: call$, source: $call, identifier: resultRel, target: $neqResult },
];
