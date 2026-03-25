import { Id } from "../graph-model";

export const TYPE_REL = Symbol("type");
export const NEXT_REL = Symbol("next");
export const RESULT_REL = Symbol("result");
export const INDEX_REL = Symbol("index");
export const typeRel: Id = { type: TYPE_REL };
export const nextRel: Id = { type: NEXT_REL };
export const resultRel: Id = { type: RESULT_REL };
export const indexRel: Id = { type: INDEX_REL };

// Re-export emit from graph-model
export { EMIT_REL, EMIT_FN, emitRel, emitFn } from "../graph-model/identifiers";
