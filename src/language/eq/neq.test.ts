import { query, id } from "../../graph-model";
import { eqEdges, arg1Rel, arg2Rel } from "./index";
import { neqRuleEdges } from "./neq";
import { neqNode } from "./vocabulary";
import { typeRel, resultRel } from "../identifiers";
import { constants, falseNode, notEdges, trueNode } from "../booleans";

describe("neq", () => {
  const a = id("A");
  const b = id("B");

  function neqGraph(arg1: any, arg2: any) {
    const call = id("call");
    return {
      call,
      graph: {
        edges: [
          ...constants,
          ...neqRuleEdges,
          { source: call, identifier: typeRel, target: neqNode },
          { source: call, identifier: arg1Rel, target: arg1 },
          { source: call, identifier: arg2Rel, target: arg2 },
          ...eqEdges,
          ...notEdges,
        ],
        primitives: [],
      },
    };
  }

  test("neq(A, B) = true when A ≠ B", () => {
    const { call, graph } = neqGraph(a, b);
    const results = query(graph, { source: call, identifier: resultRel });
    expect(results).toHaveLength(1);
    expect(results[0].target).toBe(trueNode);
  });

  test("neq(A, A) = false", () => {
    const { call, graph } = neqGraph(a, a);
    const results = query(graph, { source: call, identifier: resultRel });
    expect(results).toHaveLength(1);
    expect(results[0].target).toBe(falseNode);
  });
});
