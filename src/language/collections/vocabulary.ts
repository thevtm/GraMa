import { Id } from "../../graph-model";

export const COLLECTION = Symbol("collection");
export const COLLECTION_ELEMENT = Symbol("collection_element");
export const INDEX = Symbol("index");
export const FIRST = Symbol("first");
export const LAST = Symbol("last");
export const COL_ARG_REL = Symbol("col_arg");

export const collectionNode: Id = { type: COLLECTION };
export const collectionElementNode: Id = { type: COLLECTION_ELEMENT };
export const firstNode: Id = { type: FIRST };
export const lastNode: Id = { type: LAST };
export const colArgRel: Id = { type: COL_ARG_REL };

export function indexNode(n: number): Id {
  return { type: INDEX, index: n };
}
