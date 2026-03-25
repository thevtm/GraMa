import { query, id, variable, anchor, elementRel, valueRel } from "../src/graph-model";
import { sumEdges, numberNode, valueOf, numberEmitEdges } from "../src/language/numbers";
import { typeRel, resultRel } from "../src/language/identifiers";
import { sumNode, argRel } from "../src/language/numbers/vocabulary";
import { collection } from "../src/language/collections";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — Input collection node —

const numbers = id("numbers");

// — Map rule: for each element in numbers, compute element + 10 —
//
// Rule: add sum structure directly onto each element node.
// sumPrimitive then fires on the element and produces element --resultRel--> result.

const [$numElem, numElem$] = variable();
const [$numVal] = variable();

const mapEdges = [
  { source: numbers, identifier: elementRel, target: $numElem },
  { source: $numElem, identifier: valueRel, target: $numVal },
  { id: numElem$, source: $numElem, identifier: typeRel, target: sumNode },
  { id: numElem$, source: $numElem, identifier: argRel, target: $numVal },
  { id: numElem$, source: $numElem, identifier: argRel, target: numberNode(10) },
];

const [$result] = anchor("result");

const edges = [
  ...numberEmitEdges,
  ...collection(numbers, [1, 2, 3, 4, 5].map(numberNode)),
  ...mapEdges,
  ...sumEdges,
  { source: numbers, identifier: elementRel, target: $result as any },
];

// — Query engine —

const graph = { edges };

const elements = query(graph, { source: numbers, identifier: elementRel });
for (const elem of elements) {
  const [resultEdge] = query(graph, { source: elem.target, identifier: resultRel });
  if (resultEdge) console.log(valueOf(resultEdge.target)); // 11, 12, 13, 14, 15
}

// — Compiler —

const js = emitProgram(buildProgram(edges, { root: null as any, nodes: [] }));
console.log("\nCompiled JS:\n" + js);
