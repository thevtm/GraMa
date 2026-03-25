import { query } from "../../graph-model";
import { NOT } from "./vocabulary";
import { constants, notEdges, trueNode, falseNode, notNode, argRel } from "./index";
import { typeRel, resultRel } from "../identifiers";

describe("not", () => {
  const notTrueInstance = { type: NOT, args: [true] };
  const notFalseInstance = { type: NOT, args: [false] };

  const instanceEdges = [
    { id: { type: Symbol() }, source: notTrueInstance, identifier: typeRel, target: notNode },
    { id: { type: Symbol() }, source: notTrueInstance, identifier: argRel, target: trueNode },
    { id: { type: Symbol() }, source: notFalseInstance, identifier: typeRel, target: notNode },
    { id: { type: Symbol() }, source: notFalseInstance, identifier: argRel, target: falseNode },
  ];

  const graph = { edges: [...constants, ...instanceEdges, ...notEdges], primitives: [] };

  test("not(true) = false", () => {
    const edges = query(graph, { source: notTrueInstance, identifier: resultRel });
    expect(edges).toContainEqual(
      expect.objectContaining({ source: notTrueInstance, identifier: resultRel, target: falseNode }),
    );
  });

  test("not(false) = true", () => {
    const edges = query(graph, { source: notFalseInstance, identifier: resultRel });
    expect(edges).toContainEqual(
      expect.objectContaining({ source: notFalseInstance, identifier: resultRel, target: trueNode }),
    );
  });

  test("does not produce results for non-not nodes", () => {
    const results = query(graph, { identifier: resultRel });
    expect(results.every(e => e.source.type === NOT)).toBe(true);
  });
});
