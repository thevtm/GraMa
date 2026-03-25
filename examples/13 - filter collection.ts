import { query, id, variable, anchor, elementRel, valueRel, type Edge } from "../src/graph-model";
import { numberNode, valueOf, numberEmitEdges } from "../src/language/numbers";
import { trueNode } from "../src/language/booleans";
import { gtEdges, gtNode, gtArg1Rel, gtArg2Rel } from "../src/language/gt";
import { typeRel, resultRel } from "../src/language/identifiers";
import { collection } from "../src/language/collections";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — Filter: keep elements where gt(x, 3) = true —
//
// Given [1, 2, 3, 4, 5], keep only elements greater than 3 → [4, 5]

const numbers = id("numbers");
const filteredRel = id("filtered");

// Rule: for each element, check gt(value, 3) = true → emit filtered edge
const [$elem, elem$] = variable();
const [$val] = variable();
const [$gt] = variable();

const [$filtered] = anchor("filtered");

const filterEdges: Edge[] = [
  { source: numbers, identifier: elementRel, target: $elem },
  { source: $elem, identifier: valueRel, target: $val },

  // Existential: gt(val, 3) must equal true
  { source: $gt, identifier: typeRel, target: gtNode },
  { source: $gt, identifier: gtArg1Rel, target: $val },
  { source: $gt, identifier: gtArg2Rel, target: numberNode(3) },
  { source: $gt, identifier: resultRel, target: trueNode },

  { id: elem$, source: numbers, identifier: filteredRel, target: $val },
];

const edges: Edge[] = [
  ...numberEmitEdges,
  ...collection(numbers, [1, 2, 3, 4, 5].map(numberNode)),
  ...filterEdges,
  ...gtEdges,
  { source: numbers, identifier: filteredRel, target: $filtered as any },
];

// — Query engine —

const graph = { edges };

const results = query(graph, { source: numbers, identifier: filteredRel });
const values = results.map(e => valueOf(e.target)).sort((a, b) => a - b);
console.log("filtered:", values);

// — Compiler —

const js = emitProgram(buildProgram(edges, { root: null as any, nodes: [] }));
console.log("\nCompiled JS:\n" + js);
