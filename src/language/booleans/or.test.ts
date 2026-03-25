import { query } from "../../graph-model";
import { OR } from "./vocabulary";
import { constants, orRuleEdges, trueNode, falseNode, orNode, arg1Rel, arg2Rel } from "./index";
import { typeRel, resultRel } from "../identifiers";

describe("or", () => {
  const tt = { type: OR, args: [true, true] };
  const tf = { type: OR, args: [true, false] };
  const ft = { type: OR, args: [false, true] };
  const ff = { type: OR, args: [false, false] };

  const instanceEdges = [
    { id: { type: Symbol() }, source: tt, identifier: typeRel, target: orNode },
    { id: { type: Symbol() }, source: tt, identifier: arg1Rel, target: trueNode },
    { id: { type: Symbol() }, source: tt, identifier: arg2Rel, target: trueNode },

    { id: { type: Symbol() }, source: tf, identifier: typeRel, target: orNode },
    { id: { type: Symbol() }, source: tf, identifier: arg1Rel, target: trueNode },
    { id: { type: Symbol() }, source: tf, identifier: arg2Rel, target: falseNode },

    { id: { type: Symbol() }, source: ft, identifier: typeRel, target: orNode },
    { id: { type: Symbol() }, source: ft, identifier: arg1Rel, target: falseNode },
    { id: { type: Symbol() }, source: ft, identifier: arg2Rel, target: trueNode },

    { id: { type: Symbol() }, source: ff, identifier: typeRel, target: orNode },
    { id: { type: Symbol() }, source: ff, identifier: arg1Rel, target: falseNode },
    { id: { type: Symbol() }, source: ff, identifier: arg2Rel, target: falseNode },
  ];

  const graph = { edges: [...constants, ...orRuleEdges, ...instanceEdges], primitives: [] };

  test("true or true = true", () => {
    expect(query(graph, { source: tt, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: tt, identifier: resultRel, target: trueNode }),
    );
  });
  test("true or false = true", () => {
    expect(query(graph, { source: tf, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: tf, identifier: resultRel, target: trueNode }),
    );
  });
  test("false or true = true", () => {
    expect(query(graph, { source: ft, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: ft, identifier: resultRel, target: trueNode }),
    );
  });
  test("false or false = false", () => {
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

  test("does not produce results for non-or nodes", () => {
    const results = query(graph, { identifier: resultRel });
    expect(results.every(e => e.source.type === OR)).toBe(true);
  });
});
