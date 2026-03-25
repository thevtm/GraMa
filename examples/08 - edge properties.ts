import { query, id } from "../src/graph-model";

const a = id("a");
const b = id("b");
const edgeIdentity = id("edge");

const connectsRel = id("connects");
const fooRel = id("foo");
const barNode = id("bar");

const graph = {
  edges: [
    { id: edgeIdentity, source: a, identifier: connectsRel, target: b },
    { source: edgeIdentity, identifier: fooRel, target: barNode },
  ],
  primitives: [],
};

const [fooEdge] = query(graph, { source: edgeIdentity, identifier: fooRel });
console.log("edge.foo = bar:", fooEdge?.target === barNode); // true
