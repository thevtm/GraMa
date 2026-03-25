import { Anchor, Edge, Id, Variable } from "../graph-model/graph";
import { StructuralRule } from "../graph-model/rules";
import { CompGraph, CostFunction } from "./ir";

// ---- Collection ----

export interface CollectionInfo {
  source: Id;
  name: string;
  values: Id[];
  // Anchors connected via elementRel to this collection.
  anchors: Anchor[];
}

// ---- Collection operations (unified) ----

export interface MapOp {
  kind: "map";
  collection: CollectionInfo;
  fnType: Id;
  // Arguments per element: true = element's value, Id = constant.
  args: (true | Id)[];
  anchor?: Anchor;
}

export interface FilterOp {
  kind: "filter";
  collection: CollectionInfo;
  fnType: Id;
  constArgs: Id[];
  anchor?: Anchor;
  headIdentifier: Id;
}

export interface ReduceOp {
  kind: "reduce";
  fnType: Id;
  stepRule: StructuralRule;
}

export type CollectionOp = MapOp | FilterOp | ReduceOp;

// ---- Call sites ----

export interface CallSite {
  // The source node (call identity — could be a Variable or Id).
  source: Id | Variable;
  // The computation type (target of typeRel).
  type: Id;
  // Arguments: identifier → target (concrete value or variable).
  args: { identifier: Id; target: Id | Variable }[];
  // Result variable (target of resultRel, if present).
  result?: Variable;
}

// ---- Program IR ----

export interface Program {
  // The merged computation graph (with auto-discovered types).
  graph: CompGraph;
  // All edges (needed for emit map scanning and function emission).
  edges: Edge[];
  // Entry point types for function emission.
  entryPoints: Id[];
  // Value emit map: type symbol → render function.
  valueEmitMap: Map<symbol, (node: Id) => string>;
  // Cost function for path selection.
  costFn: CostFunction;

  // Detected structure.
  collections: CollectionInfo[];
  operations: CollectionOp[];
  callSites: CallSite[];
}
