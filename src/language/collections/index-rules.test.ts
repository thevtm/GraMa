import { query, id, idEquals } from "../../graph-model";
import { collection, indexBaseEdges, indexNextEdges, indexNode } from "./index";
import { indexRel } from "../identifiers";

describe("index rules", () => {
  const a = id("A");
  const b = id("B");
  const c = id("C");
  const letters = id("letters");

  const graph = {
    edges: [...collection(letters, [a, b, c]), ...indexBaseEdges, ...indexNextEdges],
    primitives: [],
  };

  test("first element gets index 0", () => {
    const edges = query(graph, { identifier: indexRel });
    expect(edges.some(e => e.identifier === indexRel && idEquals(e.target, indexNode(0)))).toBe(true);
  });

  test("each element gets the correct index", () => {
    const edges = query(graph, { identifier: indexRel });
    for (let i = 0; i < 3; i++) {
      expect(edges).toContainEqual(expect.objectContaining({ identifier: indexRel, target: indexNode(i) }));
    }
  });

  test("no extra index edges beyond the collection size", () => {
    const indexEdges = query(graph, { identifier: indexRel });
    expect(indexEdges).toHaveLength(3);
  });

  test("single-element collection gets only index 0", () => {
    const only = id("only");
    const col = id("col");
    const indexEdges = query(
      {
        edges: [...collection(col, [only]), ...indexBaseEdges, ...indexNextEdges],
        primitives: [],
      },
      { identifier: indexRel },
    );
    expect(indexEdges).toHaveLength(1);
    expect(indexEdges[0]).toMatchObject({ target: indexNode(0) });
  });
});
