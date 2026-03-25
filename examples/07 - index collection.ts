import { query, id, variable, elementRel, valueRel, type Edge } from "../src/graph-model";
import { collection, indexNode, indexBaseEdges, indexNextEdges } from "../src/language/collections";
import { typeRel, indexRel, resultRel } from "../src/language/identifiers";

// — at: retrieves the element at a given index in a collection —
//   call site:  { typeRel: atNode, colRel: col, indexRel: indexNode(n) }
//   result:     call --resultRel--> value

const atNode = id("at");
const colRel = id("col"); // local arg edges — each function defines its own namespace

const [$call, call$] = variable();
const [$col] = variable();
const [$idx] = variable();
const [$elem] = variable();
const [$val] = variable();

const atEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: atNode }, // match: at call
  { source: $call, identifier: colRel, target: $col }, // match: collection arg
  { source: $call, identifier: indexRel, target: $idx }, // match: requested index
  { source: $col, identifier: elementRel, target: $elem }, // match: each element
  { source: $elem, identifier: indexRel, target: $idx }, // match: element with that index
  { source: $elem, identifier: valueRel, target: $val }, // match: its value
  { id: call$, source: $call, identifier: resultRel, target: $val }, // produce on matched call
];

// — A collection: ["A", "B", "C", "D"] —

const letters = id("letters");
const a = id("A");
const b = id("B");
const c = id("C");
const d = id("D");

// — Three calls: at(letters, 0), at(letters, 2), at(letters, 3) —

const call0 = id("call0");
const call2 = id("call2");
const call3 = id("call3");

const graph = {
  edges: [
    ...collection(letters, [a, b, c, d]),

    { source: call0, identifier: typeRel, target: atNode },
    { source: call0, identifier: colRel, target: letters },
    { source: call0, identifier: indexRel, target: indexNode(0) },

    { source: call2, identifier: typeRel, target: atNode },
    { source: call2, identifier: colRel, target: letters },
    { source: call2, identifier: indexRel, target: indexNode(2) },

    { source: call3, identifier: typeRel, target: atNode },
    { source: call3, identifier: colRel, target: letters },
    { source: call3, identifier: indexRel, target: indexNode(3) },

    ...atEdges,
    ...indexBaseEdges,
    ...indexNextEdges,
  ],
  primitives: [],
};

const [r0] = query(graph, { source: call0, identifier: resultRel });
const [r2] = query(graph, { source: call2, identifier: resultRel });
const [r3] = query(graph, { source: call3, identifier: resultRel });

console.log("at(letters, 0) = A:", r0?.target === a); // true
console.log("at(letters, 2) = C:", r2?.target === c); // true
console.log("at(letters, 3) = D:", r3?.target === d); // true
