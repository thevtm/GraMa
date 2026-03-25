import { query } from "../../graph-model";
import { elementRel, valueRel } from "../../graph-model";
import { collection, collectionNode, collectionElementNode, COLLECTION_ELEMENT } from "./index";
import { typeRel, nextRel } from "../identifiers";

const A = Symbol("a");
const B = Symbol("b");
const C = Symbol("c");
const MY_COLLECTION = Symbol("my_collection");

const nodeA = { type: A };
const nodeB = { type: B };
const nodeC = { type: C };
const collId = { type: MY_COLLECTION };

describe("collection", () => {
  const edges = collection(collId, [nodeA, nodeB, nodeC]);

  test("collection has type edge", () => {
    const typeEdges = edges.filter(e => e.source.type === MY_COLLECTION && e.identifier === typeRel);
    expect(typeEdges).toHaveLength(1);
    expect(typeEdges[0].target).toEqual(collectionNode);
  });

  test("collection has element edges for each item", () => {
    const elemEdges = edges.filter(e => e.source.type === MY_COLLECTION && e.identifier === elementRel);
    expect(elemEdges).toHaveLength(3);
  });

  test("each element has a type edge pointing to collectionElementNode", () => {
    const elemEdges = edges.filter(e => e.source.type === MY_COLLECTION && e.identifier === elementRel);
    for (const elem of elemEdges) {
      const typeEdge = edges.find(
        e => e.source.type === COLLECTION_ELEMENT && e.identifier === typeRel && e.source === elem.target,
      );
      expect(typeEdge?.target).toEqual(collectionElementNode);
    }
  });

  test("each element has a value edge pointing to the original node", () => {
    const values = edges.filter(e => e.identifier === valueRel).map(e => e.target);
    expect(values).toContainEqual(nodeA);
    expect(values).toContainEqual(nodeB);
    expect(values).toContainEqual(nodeC);
  });

  test("elements are linked by next edges in order", () => {
    const nextEdges = edges.filter(e => e.identifier === nextRel);
    expect(nextEdges).toHaveLength(2);
  });

  test("querying elements via query returns all values", () => {
    const result = query({ edges, primitives: [] }, { identifier: valueRel });
    const values = result.map(e => e.target);
    expect(values).toContainEqual(nodeA);
    expect(values).toContainEqual(nodeB);
    expect(values).toContainEqual(nodeC);
  });
});
