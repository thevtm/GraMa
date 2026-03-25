import { Id } from "../../graph-model";
import { Edge } from "../../graph-model/graph";
import { emitRel, valueEmitFn } from "../../graph-model/identifiers";

export const TRUE = Symbol("true");
export const FALSE = Symbol("false");
export const BOOLEAN = Symbol("boolean");
export const NOT = Symbol("not");
export const AND = Symbol("and");
export const OR = Symbol("or");
export const XOR = Symbol("xor");
export const ARG_REL = Symbol("arg");
export const ARG1_REL = Symbol("arg1");
export const ARG2_REL = Symbol("arg2");

export const trueNode: Id = { type: TRUE, args: [true] };
export const falseNode: Id = { type: FALSE, args: [false] };
export const booleanNode: Id = { type: BOOLEAN };
export const notNode: Id = { type: NOT };
export const andNode: Id = { type: AND };
export const orNode: Id = { type: OR };
export const xorNode: Id = { type: XOR };
export const argRel: Id = { type: ARG_REL };
export const arg1Rel: Id = { type: ARG1_REL };
export const arg2Rel: Id = { type: ARG2_REL };

export const booleanEmitEdges: Edge[] = [
  { source: trueNode, identifier: emitRel, target: valueEmitFn(() => "true") },
  { source: falseNode, identifier: emitRel, target: valueEmitFn(() => "false") },
];
