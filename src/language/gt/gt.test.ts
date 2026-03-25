import { query, id, variable, anchor } from "../../graph-model";
import { decodePrimitiveEdges } from "../../graph-model/rules";
import { analyze } from "../../compiler/analyze";
import { emitProgram } from "../../compiler/emit-js";
import { buildProgram } from "../../compiler/detect";
import { gtEdges, gtNode, gtArg1Rel, gtArg2Rel } from "./index";
import { typeRel, resultRel } from "../identifiers";
import { trueNode, falseNode } from "../booleans";
import { numberNode, numberEmitEdges } from "../numbers";

describe("gt", () => {
  test("gt(5, 3) = true", () => {
    const call = id("call");
    const results = query(
      {
        edges: [
          { source: call, identifier: typeRel, target: gtNode },
          { source: call, identifier: gtArg1Rel, target: numberNode(5) },
          { source: call, identifier: gtArg2Rel, target: numberNode(3) },
          ...gtEdges,
        ],
        primitives: [],
      },
      { source: call, identifier: resultRel },
    );
    expect(results).toContainEqual(expect.objectContaining({ source: call, identifier: resultRel, target: trueNode }));
  });

  test("gt(3, 5) = false", () => {
    const call = id("call");
    const results = query(
      {
        edges: [
          { source: call, identifier: typeRel, target: gtNode },
          { source: call, identifier: gtArg1Rel, target: numberNode(3) },
          { source: call, identifier: gtArg2Rel, target: numberNode(5) },
          ...gtEdges,
        ],
        primitives: [],
      },
      { source: call, identifier: resultRel },
    );
    expect(results).toContainEqual(expect.objectContaining({ source: call, identifier: resultRel, target: falseNode }));
  });

  test("gt(3, 3) = false (not strictly greater)", () => {
    const call = id("call");
    const results = query(
      {
        edges: [
          { source: call, identifier: typeRel, target: gtNode },
          { source: call, identifier: gtArg1Rel, target: numberNode(3) },
          { source: call, identifier: gtArg2Rel, target: numberNode(3) },
          ...gtEdges,
        ],
        primitives: [],
      },
      { source: call, identifier: resultRel },
    );
    expect(results).toContainEqual(expect.objectContaining({ source: call, identifier: resultRel, target: falseNode }));
  });

  test("compiles to gt function", () => {
    const [$call] = variable();
    const [$r] = anchor("result");

    const edges = [
      ...gtEdges,
      ...numberEmitEdges,
      { source: $call, identifier: typeRel, target: gtNode },
      { source: $call, identifier: gtArg1Rel, target: numberNode(5) },
      { source: $call, identifier: gtArg2Rel, target: numberNode(3) },
      { source: $call, identifier: resultRel, target: $r as any },
    ];

    const primitiveRules = decodePrimitiveEdges(gtEdges);
    const compGraph = analyze([], primitiveRules, gtNode);
    const js = emitProgram(buildProgram(edges, compGraph));

    expect(js).toContain("function gt(arg0, arg1)");
    expect(js).toContain("arg0 > arg1");
    expect(js).toContain("gt(5, 3)");
  });

  test("multiple gt calls are independent", () => {
    const call1 = id("call1");
    const call2 = id("call2");
    const graph = {
      edges: [
        { source: call1, identifier: typeRel, target: gtNode },
        { source: call1, identifier: gtArg1Rel, target: numberNode(10) },
        { source: call1, identifier: gtArg2Rel, target: numberNode(5) },
        { source: call2, identifier: typeRel, target: gtNode },
        { source: call2, identifier: gtArg1Rel, target: numberNode(2) },
        { source: call2, identifier: gtArg2Rel, target: numberNode(7) },
        ...gtEdges,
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
