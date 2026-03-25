import { id, variable } from "../graph-model/graph";
import { query } from "./query";

// ---- Shared variable across body sub-patterns ----
// Regression: when a body pattern has a Variable as its target (targetAsNode: true),
// and that same variable is already bound earlier in the same rule body, matchPattern
// was comparing the bound concrete value against the raw Variable object — always false.
// Fix: resolve the pool edge's Variable target through the current assignment first.

describe("query — shared variable across body sub-patterns", () => {
  const typeA = id("typeA");
  const typeRel = id("type");
  const resultRel = id("result");
  const relA = id("relA");
  const relB = id("relB");
  const okResult = id("ok");
  const concreteZ = id("concreteZ");

  const [$call, call$] = variable();
  const [$arg] = variable();

  const ruleEdges = [
    { source: $call, identifier: typeRel, target: typeA },
    { source: $call, identifier: relA, target: $arg },
    { source: concreteZ, identifier: relB, target: $arg },
    { id: call$, source: $call, identifier: resultRel, target: okResult },
  ];

  const call1 = id("call1");
  const someValue = id("someValue");

  const graph = {
    edges: [
      { source: call1, identifier: typeRel, target: typeA },
      { source: call1, identifier: relA, target: someValue },
      { source: concreteZ, identifier: relB, target: someValue },
      ...ruleEdges,
    ],
    primitives: [],
  };

  test("rule fires when shared variable connects two body sub-patterns", () => {
    const results = query(graph, { source: call1, identifier: resultRel });
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ source: call1, identifier: resultRel, target: okResult });
  });
});
