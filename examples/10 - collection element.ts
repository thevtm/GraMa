import { query, id, anchor, elementRel, valueRel } from "../src/graph-model";
import { numberNode, valueOf, numberEmitEdges } from "../src/language/numbers";
import { collection } from "../src/language/collections";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — A collection of three numbers —

const numbers = id("numbers");

const [$result] = anchor("result");

const edges = [
  ...numberEmitEdges,
  ...collection(numbers, [1, 2, 3].map(numberNode)),
  { source: numbers, identifier: elementRel, target: $result as any },
];

// — Query engine —

const graph = { edges, primitives: [] };

const elements = query(graph, { source: numbers, identifier: elementRel });
const values = elements.map(e => {
  const [v] = query(graph, { source: e.target, identifier: valueRel });
  return valueOf(v.target);
});

console.log("numbers =", values); // [1, 2, 3]

// — Compiler —

const js = emitProgram(buildProgram(edges, { root: null as any, nodes: [] }));
console.log("\nCompiled JS:\n" + js);
