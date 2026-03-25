import { query, id, elementRel, valueRel } from "../src/graph-model";
import { numberNode, valueOf } from "../src/language/numbers";
import { collection } from "../src/language/collections";

// — A collection of three numbers —

const numbers = id("numbers");

const edges = [...collection(numbers, [1, 2, 3].map(numberNode))];

const graph = { edges };

// — Select the element whose value is 3 —

const elements = query(graph, { source: numbers, identifier: elementRel });
for (const elem of elements) {
  const match = query(graph, { source: elem.target, identifier: valueRel, target: numberNode(3) });
  if (match.length > 0) {
    console.log("found:", valueOf(match[0].target));
  }
}
