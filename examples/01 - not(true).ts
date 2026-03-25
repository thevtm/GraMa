import { query, variable, anchor } from "../src/graph-model";
import { constants, notEdges, trueNode, falseNode, notNode, booleanEmitEdges } from "../src/language/booleans";
import { argRel } from "../src/language/booleans/vocabulary";
import { typeRel, resultRel } from "../src/language/identifiers";
import { decodePrimitiveEdges } from "../src/graph-model/rules";
import { analyze } from "../src/compiler/analyze";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

const [$call] = variable();
const [$result] = anchor("result");

const edges = [
  ...constants,
  ...booleanEmitEdges,
  { source: $call, identifier: typeRel, target: notNode },
  { source: $call, identifier: argRel, target: trueNode },
  { source: $call, identifier: resultRel, target: $result as any },
];

// — Query engine —

const graph = { edges: [...edges, ...notEdges], primitives: [] };
const [resultEdge] = query(graph, { source: $call, identifier: resultRel });

console.log("not(true) =", resultEdge?.target === falseNode ? "false" : "unknown");

// — Compiler —

const primitiveRules = decodePrimitiveEdges(notEdges);
const compGraph = analyze([], primitiveRules, notNode);

const js = emitProgram(buildProgram(edges, compGraph));
console.log("\nCompiled JS:\n" + js);
