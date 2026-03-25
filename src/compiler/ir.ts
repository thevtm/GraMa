import { Id, Variable } from "../graph-model/graph";
import { PrimitiveRule, StructuralRule } from "../graph-model/rules";

// ---- Computation IR ----
// Represents a dataflow graph of computations. Each node produces a result
// (an edge or set of edges). Nodes can have multiple alternative implementations
// (paths), enabling optimization via cost-based selection.

// A slot identifies a named input/output on a computation node.
// In GraMa terms, this maps to a pattern field (source, identifier, target)
// bound by a specific variable.
export interface Slot {
  variable: Variable;
  // When known statically, the concrete value this slot is bound to.
  constant?: Id;
}

// A dependency on another computation node's output.
export interface Dependency {
  node: CompNode;
  // Which slot of the dependency provides the value.
  outputSlot: Slot;
  // Which slot of this node consumes the value.
  inputSlot: Slot;
}

// One way to compute a result.
export interface Path {
  // What kind of computation this path represents.
  kind: "primitive" | "structural" | "recursive" | "input";

  // The rule that defines this computation (if any).
  rule?: StructuralRule | PrimitiveRule;

  // Sub-computations this path depends on.
  dependencies: Dependency[];

  // Cost estimate for optimization. Default: 1.
  cost: number;

  // For recursive paths, the node this path recurses into.
  recursesInto?: CompNode;
}

// A computation node. Represents something that needs to be computed.
// May have multiple alternative paths (equivalent implementations).
export interface CompNode {
  // Human-readable label for debugging.
  label: string;

  // The identifier this node produces (e.g., resultRel).
  produces: Id;

  // The type of computation (e.g., eqNode, neqNode, reachNode).
  type?: Id;

  // Input slots — variables that must be bound before this node can compute.
  inputs: Slot[];

  // Output slots — variables that this node binds as a result.
  outputs: Slot[];

  // Alternative ways to compute this node's result.
  // The optimizer picks one; the emitter generates code for it.
  alternatives: Path[];
}

// The top-level IR for a compiled computation.
export interface CompGraph {
  // The root node — what the query is asking for.
  root: CompNode;

  // All nodes in the graph (for traversal/optimization).
  nodes: CompNode[];
}

// ---- Cost function ----
// Generic cost function type. Takes a path and returns a cost.
// Lower is better. The optimizer selects the minimum-cost path for each node.
export type CostFunction = (path: Path) => number;

// Default cost: use the path's cost field directly.
export const defaultCost: CostFunction = (path: Path) => path.cost;
