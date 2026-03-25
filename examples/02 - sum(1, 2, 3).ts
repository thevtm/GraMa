import { query, variable, anchor, Graph } from "../src/graph-model";
import { sumEdges, numberNode, valueOf, numberEmitEdges } from "../src/language/numbers";
import { typeRel, resultRel } from "../src/language/identifiers";
import { sumNode, argRel } from "../src/language/numbers/vocabulary";
import { decodePrimitiveEdges } from "../src/graph-model/rules";
import { analyze } from "../src/compiler/analyze";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

const [$call1] = variable();
const [$call2] = variable();

const [$res1] = variable();
const [$res2] = anchor("result");

const edges = [
  ...numberEmitEdges,
  { source: $call1, identifier: typeRel, target: sumNode },
  { source: $call1, identifier: argRel, target: numberNode(1) },
  { source: $call1, identifier: argRel, target: numberNode(2) },
  { source: $call1, identifier: resultRel, target: $res1 as any },

  { source: $call2, identifier: typeRel, target: sumNode },
  { source: $call2, identifier: argRel, target: $res1 as any },
  { source: $call2, identifier: argRel, target: numberNode(3) },
  { source: $call2, identifier: resultRel, target: $res2 as any },
];

// — Query engine —

const graph1: Graph = {
  edges: [
    { source: $call1, identifier: typeRel, target: sumNode },
    { source: $call1, identifier: argRel, target: numberNode(1) },
    { source: $call1, identifier: argRel, target: numberNode(2) },
    ...sumEdges,
  ],
  primitives: [],
};

const [r1] = query(graph1, { source: $call1, identifier: resultRel });
console.log("1 + 2 =", valueOf(r1.target));

const graph2: Graph = {
  edges: [
    ...graph1.edges,
    { source: $call2, identifier: typeRel, target: sumNode },
    { source: $call2, identifier: argRel, target: r1.target },
    { source: $call2, identifier: argRel, target: numberNode(3) },
  ],
  primitives: [],
};

const [r2] = query(graph2, { source: $call2, identifier: resultRel });
console.log("(1 + 2) + 3 =", valueOf(r2.target));

// — Compiler —

const primitiveRules = decodePrimitiveEdges(sumEdges);
const compGraph = analyze([], primitiveRules, sumNode);

const js = emitProgram(buildProgram(edges, compGraph));
console.log("\nCompiled JS:\n" + js);
