import { Id } from "./graph";

export const ELEMENT_REL = Symbol("element");
export const VALUE_REL = Symbol("value");
export const IDENTITY_REL = Symbol("identity");
export const EMIT_REL = Symbol("emit");
export const EMIT_FN = Symbol("emit_fn");
export const VALUE_EMIT_FN = Symbol("value_emit_fn");
export const COMPUTE_REL = Symbol("compute");
export const COMPUTE_FN = Symbol("compute_fn");
export const PRODUCES_REL = Symbol("produces");

export const elementRel: Id = { type: ELEMENT_REL };
export const valueRel: Id = { type: VALUE_REL };
export const identityRel: Id = { type: IDENTITY_REL };
export const emitRel: Id = { type: EMIT_REL };
export const computeRel: Id = { type: COMPUTE_REL };
export const producesRel: Id = { type: PRODUCES_REL };

export function emitFn(fn: (args: string[]) => string): Id {
  return { type: EMIT_FN, fn } as any;
}

export function valueEmitFn(fn: (node: Id) => string): Id {
  return { type: VALUE_EMIT_FN, fn } as any;
}

export function computeFn(fn: (assignment: Map<any, any>) => any): Id {
  return { type: COMPUTE_FN, fn } as any;
}
