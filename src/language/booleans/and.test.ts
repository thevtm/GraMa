import { query } from "../../graph-model";
import { AND } from "./vocabulary";
import { constants, andRuleEdges, trueNode, falseNode, andNode, arg1Rel, arg2Rel } from "./index";
import { typeRel, resultRel } from "../identifiers";

describe("and", () => {
  const tt = { type: AND, args: [true, true] };
  const tf = { type: AND, args: [true, false] };
  const ft = { type: AND, args: [false, true] };
  const ff = { type: AND, args: [false, false] };

  const instanceEdges = [
    { id: { type: Symbol() }, source: tt, identifier: typeRel, target: andNode },
    { id: { type: Symbol() }, source: tt, identifier: arg1Rel, target: trueNode },
    { id: { type: Symbol() }, source: tt, identifier: arg2Rel, target: trueNode },

    { id: { type: Symbol() }, source: tf, identifier: typeRel, target: andNode },
    { id: { type: Symbol() }, source: tf, identifier: arg1Rel, target: trueNode },
    { id: { type: Symbol() }, source: tf, identifier: arg2Rel, target: falseNode },

    { id: { type: Symbol() }, source: ft, identifier: typeRel, target: andNode },
    { id: { type: Symbol() }, source: ft, identifier: arg1Rel, target: falseNode },
    { id: { type: Symbol() }, source: ft, identifier: arg2Rel, target: trueNode },

    { id: { type: Symbol() }, source: ff, identifier: typeRel, target: andNode },
    { id: { type: Symbol() }, source: ff, identifier: arg1Rel, target: falseNode },
    { id: { type: Symbol() }, source: ff, identifier: arg2Rel, target: falseNode },
  ];

  const graph = { edges: [...constants, ...andRuleEdges, ...instanceEdges], primitives: [] };

  test("true and true = true", () => {
    expect(query(graph, { source: tt, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: tt, identifier: resultRel, target: trueNode }),
    );
  });
  test("true and false = false", () => {
    expect(query(graph, { source: tf, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: tf, identifier: resultRel, target: falseNode }),
    );
  });
  test("false and true = false", () => {
    expect(query(graph, { source: ft, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: ft, identifier: resultRel, target: falseNode }),
    );
  });
  test("false and false = false", () => {
    expect(query(graph, { source: ff, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: ff, identifier: resultRel, target: falseNode }),
    );
  });

  test("each call produces exactly one result", () => {
    for (const call of [tt, tf, ft, ff]) {
      const results = query(graph, { source: call, identifier: resultRel });
      expect(results).toHaveLength(1);
    }
  });

  test("does not produce results for non-and nodes", () => {
    const results = query(graph, { identifier: resultRel });
    expect(results.every(e => e.source.type === AND)).toBe(true);
  });
});
