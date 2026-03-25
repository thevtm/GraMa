import { Id } from "../../graph-model";

export const EQ = Symbol("eq");
export const NEQ = Symbol("neq");
export const ARG1_REL = Symbol("eq_arg1");
export const ARG2_REL = Symbol("eq_arg2");

export const eqNode: Id = { type: EQ };
export const neqNode: Id = { type: NEQ };
export const arg1Rel: Id = { type: ARG1_REL };
export const arg2Rel: Id = { type: ARG2_REL };
