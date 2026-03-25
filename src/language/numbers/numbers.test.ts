import { query } from "../../graph-model";
import { number, numberNode, numberTypeNode, sumInstance, sumEdges, valueOf } from "./index";
import { typeRel, resultRel } from "../identifiers";

describe("numbers", () => {
  test("numberNode creates a node with the correct value", () => {
    expect(valueOf(numberNode(42))).toBe(42);
  });

  test("two numberNodes with the same value are equal", () => {
    expect(numberNode(7)).toEqual(numberNode(7));
  });

  test("number() produces a type edge", () => {
    const { node, edges } = number(42);
    const result = query({ edges, primitives: [] }, { source: node, identifier: typeRel });
    expect(result).toContainEqual(
      expect.objectContaining({ source: node, identifier: typeRel, target: numberTypeNode }),
    );
  });
});

describe("sum", () => {
  test("sum(3, 5) = 8", () => {
    const { edges } = sumInstance(3, 5);
    const result = query({ edges: [...edges, ...sumEdges], primitives: [] }, { identifier: resultRel });
    expect(result).toContainEqual(
      expect.objectContaining({
        identifier: resultRel,
        target: numberNode(8),
      }),
    );
  });

  test("sum(0, 1) = 1", () => {
    const { edges } = sumInstance(0, 1);
    const result = query({ edges: [...edges, ...sumEdges], primitives: [] }, { identifier: resultRel });
    expect(result).toContainEqual(expect.objectContaining({ identifier: resultRel, target: numberNode(1) }));
  });

  test("sum works for any numbers, not just 0-20", () => {
    const { edges } = sumInstance(1000, 999);
    const result = query({ edges: [...edges, ...sumEdges], primitives: [] }, { identifier: resultRel });
    expect(result).toContainEqual(expect.objectContaining({ identifier: resultRel, target: numberNode(1999) }));
  });

  test("multiple instances are independent", () => {
    const { edges: edges1 } = sumInstance(1, 2);
    const { edges: edges2 } = sumInstance(10, 20);
    const results = query({ edges: [...edges1, ...edges2, ...sumEdges], primitives: [] }, { identifier: resultRel });
    expect(results).toHaveLength(2);
    expect(results.map(e => e.target)).toContainEqual(numberNode(3));
    expect(results.map(e => e.target)).toContainEqual(numberNode(30));
  });
});
