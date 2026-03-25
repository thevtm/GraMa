import { id, query, variable } from "../src/graph-model";
import { trueNode } from "../src/language/booleans";
import { arg1Rel, arg2Rel } from "../src/language/eq/vocabulary";
import { reachNode, edgeRel, reachRuleEdges } from "../src/language/graph";
import { typeRel, resultRel } from "../src/language/identifiers";

// ---- Graph: a -> b -> c -> d ----

const a = id("a");
const b = id("b");
const c = id("c");
const d = id("d");

function testReach(from: any, to: any, label: string) {
  const [$call] = variable();
  const graph = {
    edges: [
      ...reachRuleEdges,
      { source: a, identifier: edgeRel, target: b },
      { source: b, identifier: edgeRel, target: c },
      { source: c, identifier: edgeRel, target: d },
      { source: $call, identifier: typeRel, target: reachNode },
      { source: $call, identifier: arg1Rel, target: from },
      { source: $call, identifier: arg2Rel, target: to },
    ],
    primitives: [],
  };
  const results = query(graph, { source: $call, identifier: resultRel });
  const reached = results.length === 1 && results[0].target === trueNode;
  console.log(`reach(${label}) =`, reached ? "true" : "no result");
}

testReach(a, b, "a, b"); // direct: true
testReach(a, c, "a, c"); // via b: true
testReach(a, d, "a, d"); // via b, c: true
testReach(d, a, "d, a"); // no path: no result
