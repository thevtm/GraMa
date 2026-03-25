import { id } from "../graph-model/graph";
import { query } from "./query";

const rel1 = id("rel1");
const rel2 = id("rel2");

describe("query — basic", () => {
  test("returns matching base edges", () => {
    const a = id("a");
    const b = id("b");
    const graph = {
      edges: [{ source: a, identifier: rel1, target: b }],
      primitives: [],
    };
    const results = query(graph, { identifier: rel1 });
    expect(results).toContainEqual(expect.objectContaining({ source: a, identifier: rel1, target: b }));
  });

  test("wildcard pattern returns all edges with that identifier", () => {
    const a = id("a");
    const b = id("b");
    const c = id("c");
    const graph = {
      edges: [
        { source: a, identifier: rel1, target: b },
        { source: c, identifier: rel2, target: b },
      ],
      primitives: [],
    };
    const results = query(graph, { identifier: rel1 });
    expect(results).toHaveLength(1);
  });
});
