import { query, id, variable, anchor, missingNode, elementRel, valueRel, type Edge } from "../src/graph-model";
import { sumEdges, numberNode, valueOf, numberEmitEdges } from "../src/language/numbers";
import { typeRel, nextRel, resultRel } from "../src/language/identifiers";
import { sumNode, argRel } from "../src/language/numbers/vocabulary";
import { collection } from "../src/language/collections";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — Reduce: sum all elements of a collection via fold-right —
//
// Base case: last element (no next) → result = its value
// Step case: element with next that has result → sum(value, next.result)

// Base case
const [$e1, e1$] = variable();
const [$v1] = variable();

const baseEdges: Edge[] = [
  { source: $e1, identifier: valueRel, target: $v1 },
  { source: $e1, identifier: nextRel, target: missingNode },
  { id: e1$, source: $e1, identifier: resultRel, target: $v1 },
];

// Step case
const [$e2, e2$] = variable();
const [$v2] = variable();
const [$next] = variable();
const [$nextResult] = variable();

const stepEdges: Edge[] = [
  { source: $e2, identifier: valueRel, target: $v2 },
  { source: $e2, identifier: nextRel, target: $next },
  { source: $next, identifier: resultRel, target: $nextResult },
  { id: e2$, source: $e2, identifier: typeRel, target: sumNode },
  { id: e2$, source: $e2, identifier: argRel, target: $v2 },
  { id: e2$, source: $e2, identifier: argRel, target: $nextResult },
];

// — Collection —

const numbers = id("numbers");
const [$result] = anchor("result");

const edges: Edge[] = [
  ...numberEmitEdges,
  ...collection(numbers, [1, 2, 3].map(numberNode)),
  ...baseEdges,
  ...stepEdges,
  ...sumEdges,
  { source: numbers, identifier: resultRel, target: $result as any },
];

const graph = { edges };

// — Query: find the first element (no incoming nextRel) and print its result —

const elements = query(graph, { source: numbers, identifier: elementRel });
for (const elem of elements) {
  const incoming = query(graph, { identifier: nextRel, target: elem.target });
  if (incoming.length === 0) {
    const [r] = query(graph, { source: elem.target, identifier: resultRel });
    if (r) console.log("sum:", valueOf(r.target));
  }
}

// — Compiler —

const js = emitProgram(buildProgram(edges, { root: null as any, nodes: [] }));
console.log("\nCompiled JS:\n" + js);
