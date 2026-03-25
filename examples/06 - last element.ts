import { query, id, variable, anchor, missingNode, elementRel, valueRel, type Edge } from "../src/graph-model";
import { collection } from "../src/language/collections";
import { stringNode, stringEmitEdges } from "../src/language/strings";
import { typeRel, nextRel, resultRel, emitRel, emitFn } from "../src/language/identifiers";
import { emitProgram } from "../src/compiler/emit-js";
import { buildProgram } from "../src/compiler/detect";

// — last: finds the last element of a collection —
//   call site:  { typeRel: lastNode, argRel: col }
//   result:     call --resultRel--> lastValue

const lastNode = id("last");
const argRel = id("arg"); // local to this rule — GraMa has no shared argRel, each function defines its own namespace

const [$call, call$] = variable();
const [$col] = variable();
const [$elem] = variable();
const [$val] = variable();

const lastEdges: Edge[] = [
  { source: $call, identifier: typeRel, target: lastNode },
  { source: $call, identifier: argRel, target: $col },
  { source: $col, identifier: elementRel, target: $elem },
  { source: $elem, identifier: nextRel, target: missingNode }, // absence: no next = last
  { source: $elem, identifier: valueRel, target: $val },
  // call$ in id position (not source): produces the edge directly on the matched call node.
  // contrast with example 03 where call$ is in source position, creating a new intermediate node.
  { id: call$, source: $call, identifier: resultRel, target: $val },
  // emit: tell the compiler how to produce JS for this rule.
  { source: lastNode, identifier: emitRel, target: emitFn((args) => `${args[0]}[${args[0]}.length - 1]`) },
];

// — Two collections —

const letters = id("letters");
const a = stringNode("A");
const b = stringNode("B");
const c = stringNode("C");

const numbers = id("numbers");
const n1 = stringNode("1");
const n2 = stringNode("2");
const n3 = stringNode("3");
const n4 = stringNode("4");

// — Two calls —

const [$call1] = variable();
const [$call2] = variable();
const [$r1] = anchor("r1");
const [$r2] = anchor("r2");

const edges: Edge[] = [
  ...stringEmitEdges,
  ...collection(letters, [a, b, c]),
  ...collection(numbers, [n1, n2, n3, n4]),

  { source: $call1, identifier: typeRel, target: lastNode },
  { source: $call1, identifier: argRel, target: letters },
  { source: $call1, identifier: resultRel, target: $r1 as any },

  { source: $call2, identifier: typeRel, target: lastNode },
  { source: $call2, identifier: argRel, target: numbers },
  { source: $call2, identifier: resultRel, target: $r2 as any },

  ...lastEdges,
];

// — Query engine —

const graph = { edges, primitives: [] };

const [r1] = query(graph, { source: $call1, identifier: resultRel });
const [r2] = query(graph, { source: $call2, identifier: resultRel });
console.log("last letter is C:", r1?.target === c); // true
console.log("last number is 4:", r2?.target === n4); // true

// — Compiler —

const js = emitProgram(buildProgram(edges, { root: null as any, nodes: [] }));
console.log("\nCompiled JS:\n" + js);
