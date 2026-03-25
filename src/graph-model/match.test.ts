import { variable } from "./graph";
import { findAssignments, matchPattern } from "./match";
import { Edge, Id } from "./graph";

const A = Symbol("a");
const B = Symbol("b");
const C = Symbol("c");
const E1 = Symbol("e1");

const TYPE_ID = Symbol("type");
const OTHER_ID = Symbol("other");
const NAME_ID = Symbol("name");
const SELF_ID = Symbol("self");

const nodeA: Id = { type: A };
const nodeB: Id = { type: B };
const nodeC: Id = { type: C };

const typeId: Id = { type: TYPE_ID };
const otherId: Id = { type: OTHER_ID };
const nameId: Id = { type: NAME_ID };
const selfId: Id = { type: SELF_ID };

const edge: Edge = { id: { type: E1 }, source: nodeA, identifier: typeId, target: nodeB };

describe("matchPattern", () => {
  test("empty pattern matches any edge", () => {
    expect(matchPattern(edge, {})).not.toBeNull();
  });

  test("concrete identifier matches", () => {
    expect(matchPattern(edge, { identifier: typeId })).not.toBeNull();
    expect(matchPattern(edge, { identifier: otherId })).toBeNull();
  });

  test("concrete source matches", () => {
    expect(matchPattern(edge, { source: nodeA })).not.toBeNull();
    expect(matchPattern(edge, { source: nodeB })).toBeNull();
  });

  test("concrete target matches", () => {
    expect(matchPattern(edge, { target: nodeB })).not.toBeNull();
    expect(matchPattern(edge, { target: nodeC })).toBeNull();
  });

  test("variable in source binds to the source node", () => {
    const [var_x] = variable();
    const result = matchPattern(edge, { source: var_x });
    expect(result).not.toBeNull();
    expect(result!.get(var_x)).toEqual(nodeA);
  });

  test("variable in target binds to the target node", () => {
    const [var_x] = variable();
    const result = matchPattern(edge, { target: var_x });
    expect(result).not.toBeNull();
    expect(result!.get(var_x)).toEqual(nodeB);
  });

  test("variable in identifier binds to the identifier node", () => {
    const [var_x] = variable();
    const result = matchPattern(edge, { identifier: var_x });
    expect(result).not.toBeNull();
    expect(result!.get(var_x)).toEqual(typeId);
  });

  test("same variable in source and target requires them to be equal", () => {
    const [var_x] = variable();
    expect(matchPattern(edge, { source: var_x, target: var_x })).toBeNull();

    const symmetricEdge: Edge = { id: { type: E1 }, source: nodeA, identifier: selfId, target: nodeA };
    expect(matchPattern(symmetricEdge, { source: var_x, target: var_x })).not.toBeNull();
  });

  test("variable conflicting with existing assignment returns null", () => {
    const [var_x] = variable();
    const prior: Map<typeof var_x, Id> = new Map([[var_x, nodeC]]);
    expect(matchPattern(edge, { source: var_x }, prior)).toBeNull();
  });

  test("variable consistent with existing assignment returns same assignment", () => {
    const [var_x] = variable();
    const prior: Map<typeof var_x, Id> = new Map([[var_x, nodeA]]);
    const result = matchPattern(edge, { source: var_x }, prior);
    expect(result).not.toBeNull();
    expect(result!.get(var_x)).toEqual(nodeA);
  });
});

describe("findAssignments", () => {
  const edges: Edge[] = [
    { id: { type: E1 }, source: nodeA, identifier: typeId, target: nodeB },
    { id: { type: Symbol() }, source: nodeB, identifier: typeId, target: nodeC },
    { id: { type: Symbol() }, source: nodeA, identifier: nameId, target: nodeC },
  ];

  test("finds all matching edges for a pattern", () => {
    const results = findAssignments(edges, { identifier: typeId });
    expect(results).toHaveLength(2);
  });

  test("binds variables across all matches", () => {
    const [var_x] = variable();
    const results = findAssignments(edges, { source: var_x, identifier: typeId });
    expect(results).toHaveLength(2);
    expect(results.map(r => r.get(var_x))).toContainEqual(nodeA);
    expect(results.map(r => r.get(var_x))).toContainEqual(nodeB);
  });

  test("returns empty when nothing matches", () => {
    expect(findAssignments(edges, { identifier: otherId })).toHaveLength(0);
  });
});
