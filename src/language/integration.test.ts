import { id, variable } from "../graph-model/graph";
import { query } from "../query/query";
import { typeRel, resultRel } from "./identifiers";
import { trueNode, falseNode } from "./booleans";
import { eqEdges, eqNode, arg1Rel, arg2Rel } from "./eq";
import { sumEdges, numberNode, valueOf } from "./numbers";
import { sumNode, argRel as numArgRel } from "./numbers/vocabulary";

// ---- Existential branching ----

describe("query — existential branching", () => {
  const myType = id("myType");
  const outputRel = id("output");

  // Rule: for each $call of myType with arg $arg, create an existential sum node
  // with args 1, 2, and $arg.  sumPrimitive fires for all (a,b) pairs.
  // When $arg = numberNode(3), results are 3, 4, 5.
  // Each distinct result becomes a separate output edge via $result branching.
  const [$call, call$] = variable();
  const [$arg] = variable();
  const [$sumNode] = variable();
  const [$result] = variable();

  const ruleEdges = [
    { source: $call, identifier: typeRel, target: myType },
    { source: $call, identifier: numArgRel, target: $arg },

    { source: $sumNode, identifier: typeRel, target: sumNode },
    { source: $sumNode, identifier: numArgRel, target: numberNode(1) },
    { source: $sumNode, identifier: numArgRel, target: numberNode(2) },
    { source: $sumNode, identifier: numArgRel, target: $arg },
    { source: $sumNode, identifier: resultRel, target: $result },

    { id: call$, source: $call, identifier: outputRel, target: $result },
  ];

  const call = id("call");
  const graph = {
    edges: [
      { source: call, identifier: typeRel, target: myType },
      { source: call, identifier: numArgRel, target: numberNode(3) },
      ...ruleEdges,
      ...sumEdges,
    ],
    primitives: [],
  };

  test("produces one output per distinct sum result", () => {
    const results = query(graph, { source: call, identifier: outputRel });
    const values = results.map(e => valueOf(e.target)).sort((a, b) => a - b);
    expect(values).toEqual([3, 4, 5]);
  });
});

// ---- Concrete result constraint in existential ----
// Regression: when an existential pattern has a concrete target for a produced
// identifier (e.g., resultRel→trueNode), it was asserted as a fact instead of
// verified against the derived result. This caused both branches of a conditional
// to fire regardless of the actual computation result.

describe("query — existential concrete result constraint", () => {
  const classifyType = id("classify");
  const yes = id("yes");
  const no = id("no");

  // Rule 1: classify(x) → "yes" when eq(x, 3) = true
  const [$c1, c1$] = variable();
  const [$x1] = variable();
  const [$eq1] = variable();

  const rule1 = [
    { source: $c1, identifier: typeRel, target: classifyType },
    { source: $c1, identifier: arg1Rel, target: $x1 },
    { source: $eq1, identifier: typeRel, target: eqNode },
    { source: $eq1, identifier: arg1Rel, target: $x1 },
    { source: $eq1, identifier: arg2Rel, target: numberNode(3) },
    { source: $eq1, identifier: resultRel, target: trueNode },
    { id: c1$, source: $c1, identifier: resultRel, target: yes },
  ];

  // Rule 2: classify(x) → "no" when eq(x, 3) = false
  const [$c2, c2$] = variable();
  const [$x2] = variable();
  const [$eq2] = variable();

  const rule2 = [
    { source: $c2, identifier: typeRel, target: classifyType },
    { source: $c2, identifier: arg1Rel, target: $x2 },
    { source: $eq2, identifier: typeRel, target: eqNode },
    { source: $eq2, identifier: arg1Rel, target: $x2 },
    { source: $eq2, identifier: arg2Rel, target: numberNode(3) },
    { source: $eq2, identifier: resultRel, target: falseNode },
    { id: c2$, source: $c2, identifier: resultRel, target: no },
  ];

  test("only the matching branch fires (eq = true)", () => {
    const call = id("call");
    const graph = {
      edges: [
        ...rule1,
        ...rule2,
        { source: call, identifier: typeRel, target: classifyType },
        { source: call, identifier: arg1Rel, target: numberNode(3) },
        ...eqEdges,
      ],
      primitives: [],
    };
    const results = query(graph, { source: call, identifier: resultRel });
    expect(results).toHaveLength(1);
    expect(results[0].target).toBe(yes);
  });

  test("only the matching branch fires (eq = false)", () => {
    const call = id("call");
    const graph = {
      edges: [
        ...rule1,
        ...rule2,
        { source: call, identifier: typeRel, target: classifyType },
        { source: call, identifier: arg1Rel, target: numberNode(5) },
        ...eqEdges,
      ],
      primitives: [],
    };
    const results = query(graph, { source: call, identifier: resultRel });
    expect(results).toHaveLength(1);
    expect(results[0].target).toBe(no);
  });
});
