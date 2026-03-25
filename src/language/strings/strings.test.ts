import { query, id, variable, anchor } from "../../graph-model";
import { string, stringNode, stringTypeNode, stringEmitEdges, valueOf } from "./index";
import { decodePrimitiveEdges } from "../../graph-model/rules";
import { analyze } from "../../compiler/analyze";
import { emitProgram } from "../../compiler/emit-js";
import { buildProgram } from "../../compiler/detect";
import { eqEdges, eqNode, arg1Rel, arg2Rel } from "../eq";
import { typeRel, resultRel } from "../identifiers";

describe("strings", () => {
  test("stringNode creates a node with the correct value", () => {
    const node = stringNode("hello");
    expect(valueOf(node)).toBe("hello");
  });

  test("two stringNodes with the same value are equal", () => {
    expect(stringNode("hello")).toEqual(stringNode("hello"));
  });

  test("two stringNodes with different values are not equal", () => {
    expect(stringNode("hello")).not.toEqual(stringNode("world"));
  });

  test("string() produces a type edge", () => {
    const { node, edges } = string("hello");
    const result = query({ edges, primitives: [] }, { source: node, identifier: typeRel });
    expect(result).toContainEqual(
      expect.objectContaining({ source: node, identifier: typeRel, target: stringTypeNode }),
    );
  });

  test("different string values produce distinct nodes", () => {
    const { node: a } = string("hello");
    const { node: b } = string("world");
    expect(a).not.toEqual(b);
  });

  test("stringNode values can be queried through eq", () => {
    const call = id("call");
    const graph = {
      edges: [
        { source: call, identifier: typeRel, target: eqNode },
        { source: call, identifier: arg1Rel, target: stringNode("hello") },
        { source: call, identifier: arg2Rel, target: stringNode("hello") },
        ...eqEdges,
      ],
      primitives: [],
    };
    const results = query(graph, { source: call, identifier: resultRel });
    expect(results).toHaveLength(1);
  });

  test("compiles string values as quoted literals", () => {
    const [$call] = variable();
    const [$r] = anchor("result");

    const edges = [
      ...eqEdges,
      ...stringEmitEdges,
      { source: $call, identifier: typeRel, target: eqNode },
      { source: $call, identifier: arg1Rel, target: stringNode("hello") },
      { source: $call, identifier: arg2Rel, target: stringNode("world") },
      { source: $call, identifier: resultRel, target: $r as any },
    ];

    const primitiveRules = decodePrimitiveEdges(eqEdges);
    const compGraph = analyze([], primitiveRules, eqNode);
    const js = emitProgram(buildProgram(edges, compGraph));

    expect(js).toContain('eq("hello", "world")');
  });
});
