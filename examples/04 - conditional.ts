import { query, id, variable, anchor } from "../src/graph-model";
import { eqEdges, eqNode, arg1Rel, arg2Rel } from "../src/language/eq";
import { trueNode, falseNode, booleanEmitEdges } from "../src/language/booleans";
import { numberNode, numberEmitEdges } from "../src/language/numbers";
import { stringNode, stringEmitEdges } from "../src/language/strings";
import { typeRel, resultRel } from "../src/language/identifiers";
import { decodeFreshRules, decodePrimitiveEdges } from "../src/graph-model/rules";
import { analyze } from "../src/compiler/analyze";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — classify(x): if x == 3 → "its 3", else → "not 3" —

const classifyNode = id("classify");
const its3 = stringNode("its 3");
const not3 = stringNode("not 3");

// Rule 1: eq(x, 3) = true → "its 3"
const [$c1, c1$] = variable();
const [$x1] = variable();
const [$eq1] = variable();

const rule1 = [
  { source: $c1, identifier: typeRel, target: classifyNode },
  { source: $c1, identifier: arg1Rel, target: $x1 },
  { source: $eq1, identifier: typeRel, target: eqNode },
  { source: $eq1, identifier: arg1Rel, target: $x1 },
  { source: $eq1, identifier: arg2Rel, target: numberNode(3) },
  { source: $eq1, identifier: resultRel, target: trueNode },
  { id: c1$, source: $c1, identifier: resultRel, target: its3 },
];

// Rule 2: eq(x, 3) = false → "not 3"
const [$c2, c2$] = variable();
const [$x2] = variable();
const [$eq2] = variable();

const rule2 = [
  { source: $c2, identifier: typeRel, target: classifyNode },
  { source: $c2, identifier: arg1Rel, target: $x2 },
  { source: $eq2, identifier: typeRel, target: eqNode },
  { source: $eq2, identifier: arg1Rel, target: $x2 },
  { source: $eq2, identifier: arg2Rel, target: numberNode(3) },
  { source: $eq2, identifier: resultRel, target: falseNode },
  { id: c2$, source: $c2, identifier: resultRel, target: not3 },
];

// — Calls —

const [$call1] = variable();
const [$call2] = variable();
const [$r1] = anchor("r1");
const [$r2] = anchor("r2");

const edges = [
  ...numberEmitEdges,
  ...booleanEmitEdges,
  ...stringEmitEdges,
  ...rule1,
  ...rule2,
  { source: $call1, identifier: typeRel, target: classifyNode },
  { source: $call1, identifier: arg1Rel, target: numberNode(3) },
  { source: $call1, identifier: resultRel, target: $r1 as any },

  { source: $call2, identifier: typeRel, target: classifyNode },
  { source: $call2, identifier: arg1Rel, target: numberNode(5) },
  { source: $call2, identifier: resultRel, target: $r2 as any },
];

// — Query engine —

const graph = { edges: [...edges, ...eqEdges], primitives: [] };

const r1 = query(graph, { source: $call1, identifier: resultRel });
const r2 = query(graph, { source: $call2, identifier: resultRel });

const label = (r: any) => r?.target === its3 ? '"its 3"' : r?.target === not3 ? '"not 3"' : "unknown";

console.log("classify(3) =", label(r1[0]), `(${r1.length} result(s))`);
console.log("classify(5) =", label(r2[0]), `(${r2.length} result(s))`);

// — Compiler —

const ruleEdges = [...rule1, ...rule2];
const structuralRules = decodeFreshRules(ruleEdges);
const primitiveRules = decodePrimitiveEdges(eqEdges);
const compGraph = analyze(structuralRules, primitiveRules, classifyNode);

const js = emitProgram(buildProgram(edges, compGraph));
console.log("\nCompiled JS:\n" + js);
