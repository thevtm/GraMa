import { query } from "../../graph-model";
import { constants, trueNode, falseNode, booleanNode } from "./index";
import { typeRel } from "../identifiers";

describe("booleans", () => {
  const graph = { edges: [...constants], primitives: [] };

  test("true has type boolean", () => {
    const edges = query(graph, { source: trueNode, identifier: typeRel });
    expect(edges).toContainEqual(
      expect.objectContaining({ source: trueNode, identifier: typeRel, target: booleanNode }),
    );
  });

  test("false has type boolean", () => {
    const edges = query(graph, { source: falseNode, identifier: typeRel });
    expect(edges).toContainEqual(
      expect.objectContaining({ source: falseNode, identifier: typeRel, target: booleanNode }),
    );
  });
});
