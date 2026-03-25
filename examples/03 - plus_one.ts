import { query, id, variable, anchor } from "../src/graph-model";
import { sumEdges, numberNode, valueOf, numberEmitEdges } from "../src/language/numbers";
import { typeRel, resultRel } from "../src/language/identifiers";
import { sumNode, argRel } from "../src/language/numbers/vocabulary";
import { decodeFreshRules, decodePrimitiveEdges } from "../src/graph-model/rules";
import { analyze } from "../src/compiler/analyze";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — Define plus_one as plain edges —

const plusOneNode = id("plus_one");

// Rule 1: for each plus_one call, create a fresh sum node with arg+1.
const [$call, call$] = variable(); // call$ = fresh sum node per call
const [$arg] = variable();
const [$sumCall] = variable();
const [$sumCallResult] = variable();

const plusOneEdges = [
  { source: $call, identifier: typeRel, target: plusOneNode },
  { source: $call, identifier: argRel, target: $arg },

  { source: $sumCall, identifier: typeRel, target: sumNode },
  { source: $sumCall, identifier: argRel, target: numberNode(1) },
  { source: $sumCall, identifier: argRel, target: $arg },
  { source: $sumCall, identifier: resultRel, target: $sumCallResult },

  { id: call$, source: $call, identifier: resultRel, target: $sumCallResult },
];

// — Two calls —

const [$call1] = variable();
const [$call2] = variable();
const [$r1] = anchor("r1");
const [$r2] = anchor("r2");

const edges = [
  ...numberEmitEdges,
  { source: $call1, identifier: typeRel, target: plusOneNode },
  { source: $call1, identifier: argRel, target: numberNode(5) },
  { source: $call1, identifier: resultRel, target: $r1 as any },

  { source: $call2, identifier: typeRel, target: plusOneNode },
  { source: $call2, identifier: argRel, target: numberNode(10) },
  { source: $call2, identifier: resultRel, target: $r2 as any },

  ...plusOneEdges,
];

// — Query engine —

const graph = { edges: [...edges, ...sumEdges], primitives: [] };

const [r1] = query(graph, { source: $call1, identifier: resultRel });
const [r2] = query(graph, { source: $call2, identifier: resultRel });

console.log("plus_one(5)  =", valueOf(r1.target)); // 6
console.log("plus_one(10) =", valueOf(r2.target)); // 11

// — Compiler —

const structuralRules = decodeFreshRules(plusOneEdges);
const primitiveRules = decodePrimitiveEdges(sumEdges);
const compGraph = analyze(structuralRules, primitiveRules, plusOneNode);

const js = emitProgram(buildProgram(edges, compGraph));
console.log("\nCompiled JS:\n" + js);
