import { Id } from "../../graph-model";

export const GT = Symbol("gt");
export const GT_ARG1_REL = Symbol("gt_arg1");
export const GT_ARG2_REL = Symbol("gt_arg2");

export const gtNode: Id = { type: GT };
export const gtArg1Rel: Id = { type: GT_ARG1_REL };
export const gtArg2Rel: Id = { type: GT_ARG2_REL };
