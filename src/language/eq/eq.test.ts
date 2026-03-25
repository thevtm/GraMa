import { query, id } from "../../graph-model";
import { eqEdges, eqNode, arg1Rel, arg2Rel } from "./index";
import { typeRel, resultRel } from "../identifiers";
import { falseNode, trueNode } from "../booleans";

describe("eq", () => {
  const a = id("A");
  const b = id("B");

  test("eq(A, A) = true", () => {
    const call = id("call");
    const results = query(
      {
        edges: [
          { source: call, identifier: typeRel, target: eqNode },
          { source: call, identifier: arg1Rel, target: a },
          { source: call, identifier: arg2Rel, target: a },
          ...eqEdges,
        ],
        primitives: [],
      },
      { source: call, identifier: resultRel },
    );
    expect(results).toContainEqual(expect.objectContaining({ source: call, identifier: resultRel, target: trueNode }));
  });

  test("eq(A, B) = false when A ≠ B", () => {
    const call = id("call");
    const results = query(
      {
        edges: [
          { source: call, identifier: typeRel, target: eqNode },
          { source: call, identifier: arg1Rel, target: a },
          { source: call, identifier: arg2Rel, target: b },
          ...eqEdges,
        ],
        primitives: [],
      },
      { source: call, identifier: resultRel },
    );
    expect(results).toContainEqual(expect.objectContaining({ source: call, identifier: resultRel, target: falseNode }));
  });

  test("identity self-loops are not included in query output", () => {
    const { IDENTITY_REL } = require("../../graph-model");
    const results = query({ edges: [], primitives: [] }, {});
    expect(results.some(e => e.identifier.type === IDENTITY_REL)).toBe(false);
  });

  test("multiple eq calls are independent", () => {
    const call1 = id("call1");
    const call2 = id("call2");
    const graph = {
      edges: [
        { source: call1, identifier: typeRel, target: eqNode },
        { source: call1, identifier: arg1Rel, target: a },
        { source: call1, identifier: arg2Rel, target: a },
        { source: call2, identifier: typeRel, target: eqNode },
        { source: call2, identifier: arg1Rel, target: a },
        { source: call2, identifier: arg2Rel, target: b },
        ...eqEdges,
      ],
      primitives: [],
    };
    expect(query(graph, { source: call1, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: call1, identifier: resultRel, target: trueNode }),
    );
    expect(query(graph, { source: call2, identifier: resultRel })).toContainEqual(
      expect.objectContaining({ source: call2, identifier: resultRel, target: falseNode }),
    );
  });
});

