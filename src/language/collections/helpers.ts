import { Edge, Id, elementRel, valueRel } from "../../graph-model";
import { typeRel, nextRel } from "../identifiers";
import { COLLECTION_ELEMENT, collectionElementNode, collectionNode } from "./vocabulary";

function elementId(collection: Id, index: number): Id {
  return { type: COLLECTION_ELEMENT, collectionType: collection.type, index };
}

export function collection(id: Id, items: Id[]): Edge[] {
  const edges: Edge[] = [{ source: id, identifier: typeRel, target: collectionNode }];

  let prev: Id | null = null;
  for (let i = 0; i < items.length; i++) {
    const elem = elementId(id, i);
    edges.push({ source: elem, identifier: typeRel, target: collectionElementNode });
    edges.push({ source: id, identifier: elementRel, target: elem });
    edges.push({ source: elem, identifier: valueRel, target: items[i] });
    if (prev !== null) {
      edges.push({ source: prev, identifier: nextRel, target: elem });
    }
    prev = elem;
  }

  return edges;
}
