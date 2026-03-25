import { Edge, elementRel, missingNode, valueRel, variable } from "../../graph-model";
import { typeRel, nextRel, resultRel } from "../identifiers";
import { lastNode, colArgRel } from "./vocabulary";

// last: the element with no outgoing nextRel is the tail of the collection
//   call site: { typeRel: lastNode, colArgRel: col }
//   result:    call --resultRel--> value

const [$call, call$] = variable();
const [$col] = variable();
const [$elem] = variable();
const [$val] = variable();

export const lastRuleEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: lastNode },
  { source: $call, identifier: colArgRel, target: $col },
  { source: $col, identifier: elementRel, target: $elem },
  { source: $elem, identifier: nextRel, target: missingNode }, // absence: no next = last element
  { source: $elem, identifier: valueRel, target: $val },
  { id: call$, source: $call, identifier: resultRel, target: $val },
];
