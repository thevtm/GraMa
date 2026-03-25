import { query, id } from "../../graph-model";
import { collection, lastRuleEdges, lastNode, colArgRel } from "./index";
import { typeRel, resultRel } from "../identifiers";

describe("last", () => {
  const a = id("A");
  const b = id("B");
  const c = id("C");
  const letters = id("letters");
  const call1 = id("call1");

  const graph = {
    edges: [
      ...collection(letters, [a, b, c]),
      ...lastRuleEdges,
      { source: call1, identifier: typeRel, target: lastNode },
      { source: call1, identifier: colArgRel, target: letters },
    ],
    primitives: [],
  };

  test("returns the last element's value", () => {
    const edges = query(graph, { source: call1, identifier: resultRel });
    expect(edges).toContainEqual(expect.objectContaining({ source: call1, identifier: resultRel, target: c }));
  });

  test("does not return other elements", () => {
    const results = query(graph, { source: call1, identifier: resultRel });
    expect(results).toHaveLength(1);
    expect(results[0].target).not.toBe(a);
    expect(results[0].target).not.toBe(b);
  });

  test("works on a single-element collection", () => {
    const only = id("only");
    const col = id("col");
    const call = id("call");
    const edges = query(
      {
        edges: [
          ...collection(col, [only]),
          ...lastRuleEdges,
          { source: call, identifier: typeRel, target: lastNode },
          { source: call, identifier: colArgRel, target: col },
        ],
        primitives: [],
      },
      { source: call, identifier: resultRel },
    );
    expect(edges).toContainEqual(expect.objectContaining({ source: call, identifier: resultRel, target: only }));
  });

  test("does not fire on unrelated nodes", () => {
    const results = query(graph, { identifier: resultRel });
    expect(results.every(e => e.source === call1)).toBe(true);
  });
});
