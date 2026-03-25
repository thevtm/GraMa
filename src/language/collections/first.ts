import { Edge, elementRel, missingNode, valueRel, variable } from "../../graph-model";
import { typeRel, nextRel, resultRel } from "../identifiers";
import { firstNode, colArgRel } from "./vocabulary";

// first: the element with no incoming nextRel is the head of the collection
//   call site: { typeRel: firstNode, colArgRel: col }
//   result:    call --resultRel--> value

const [$call, call$] = variable();
const [$col] = variable();
const [$elem] = variable();
const [$val] = variable();

export const firstRuleEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: firstNode },
  { source: $call, identifier: colArgRel, target: $col },
  { source: $col, identifier: elementRel, target: $elem },
  { source: missingNode, identifier: nextRel, target: $elem }, // absence: nothing points here via next = first element
  { source: $elem, identifier: valueRel, target: $val },
  { id: call$, source: $call, identifier: resultRel, target: $val },
];
