import { Id, Pattern, Variable, idEquals, isVariable } from "../graph-model/graph";
import {
  ExistentialGroup,
  PrimitiveRule,
  StructuralRule,
  isAbsencePattern,
} from "../graph-model/rules";
import { typeRel, resultRel } from "../language/identifiers";
import { CompGraph, CompNode, Dependency, Path, Slot } from "./ir";

// ---- Helpers ----

// Find the computation type of a rule (the target of typeRel in its body).
function findComputationType(body: Pattern[]): Id | undefined {
  for (const p of body) {
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) {
      if (p.target && !isVariable(p.target)) return p.target as Id;
    }
  }
  return undefined;
}

// Find the "call" variable — the source of the typeRel pattern.
function findCallVariable(body: Pattern[]): Variable | undefined {
  for (const p of body) {
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) {
      if (p.source && isVariable(p.source)) return p.source as Variable;
    }
  }
  return undefined;
}

// Extract argument slots from body patterns: edges from $call that aren't typeRel.
function extractArgSlots(body: Pattern[], callVar: Variable): Slot[] {
  const slots: Slot[] = [];
  for (const p of body) {
    if (!p.source || !isVariable(p.source)) continue;
    if ((p.source as Variable).id !== callVar.id) continue;
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) continue;
    if (p.identifier && idEquals(p.identifier as Id, resultRel)) continue;
    if (p.target && isVariable(p.target)) {
      slots.push({ variable: p.target as Variable });
    } else if (p.target) {
      slots.push({ variable: { type: callVar.type, id: Symbol("const") }, constant: p.target as Id });
    }
  }
  return slots;
}

// Extract non-call body patterns (data requirements like edgeRel lookups).
function extractDataPatterns(body: Pattern[], callVar: Variable): Pattern[] {
  return body.filter(p => {
    if (isAbsencePattern(p)) return true;
    if (!p.source || !isVariable(p.source)) return true;
    if ((p.source as Variable).id === callVar.id) return false;
    return true;
  });
}

// Find the computation type of an existential group.
function findExistentialType(group: ExistentialGroup): Id | undefined {
  for (const p of group.patterns) {
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) {
      if (p.target && !isVariable(p.target)) return p.target as Id;
    }
  }
  return undefined;
}

// Extract argument bindings from an existential group (excluding typeRel and resultRel).
function extractExistentialArgs(group: ExistentialGroup): { identifier: Id; variable: Variable }[] {
  const args: { identifier: Id; variable: Variable }[] = [];
  for (const p of group.patterns) {
    if (!p.identifier) continue;
    if (idEquals(p.identifier as Id, typeRel)) continue;
    if (idEquals(p.identifier as Id, resultRel)) continue;
    if (isAbsencePattern(p)) continue;
    if (p.target && isVariable(p.target)) {
      args.push({ identifier: p.identifier as Id, variable: p.target as Variable });
    }
  }
  return args;
}

// Find the result variable in an existential group (target of resultRel).
function findExistentialResult(group: ExistentialGroup): Variable | undefined {
  for (const p of group.patterns) {
    if (p.identifier && idEquals(p.identifier as Id, resultRel)) {
      if (p.target && isVariable(p.target)) return p.target as Variable;
    }
  }
  return undefined;
}

// ---- Analyzer ----

// Index of all rules grouped by their computation type.
interface RuleIndex {
  structural: Map<symbol, StructuralRule[]>;
  primitive: Map<symbol, PrimitiveRule[]>;
}

function buildRuleIndex(
  structuralRules: StructuralRule[],
  primitiveRules: PrimitiveRule[],
): RuleIndex {
  const structural = new Map<symbol, StructuralRule[]>();
  const primitive = new Map<symbol, PrimitiveRule[]>();

  for (const rule of structuralRules) {
    const type = findComputationType(rule.body);
    if (!type) continue;
    const key = type.type;
    if (!structural.has(key)) structural.set(key, []);
    structural.get(key)!.push(rule);
  }

  for (const rule of primitiveRules) {
    const type = findComputationType(rule.body);
    if (!type) continue;
    const key = type.type;
    if (!primitive.has(key)) primitive.set(key, []);
    primitive.get(key)!.push(rule);
  }

  return { structural, primitive };
}

// Build a CompGraph starting from a root computation type.
export function analyze(
  structuralRules: StructuralRule[],
  primitiveRules: PrimitiveRule[],
  rootType: Id,
): CompGraph {
  const index = buildRuleIndex(structuralRules, primitiveRules);

  // Cache: one CompNode per computation type (by symbol).
  const nodeCache = new Map<symbol, CompNode>();
  const allNodes: CompNode[] = [];

  function getOrCreateNode(type: Id): CompNode {
    const key = type.type;
    if (nodeCache.has(key)) return nodeCache.get(key)!;

    // Create a placeholder node (to handle recursion).
    const node: CompNode = {
      label: type.type.description ?? "unknown",
      produces: resultRel,
      type,
      inputs: [],
      outputs: [],
      alternatives: [],
    };
    nodeCache.set(key, node);
    allNodes.push(node);

    // Populate inputs from the first rule we find (all rules of the same
    // type should have the same call-site shape).
    const structRules = index.structural.get(key) ?? [];
    const primRules = index.primitive.get(key) ?? [];
    const firstRule = structRules[0] ?? primRules[0];
    if (firstRule) {
      const callVar = findCallVariable(firstRule.body);
      if (callVar) {
        node.inputs = extractArgSlots(firstRule.body, callVar);
      }
    }

    // Build paths from structural rules.
    for (const rule of structRules) {
      node.alternatives.push(analyzeStructuralRule(rule, type, node));
    }

    // Build paths from primitive rules.
    for (const rule of primRules) {
      node.alternatives.push(analyzePrimitiveRule(rule));
    }

    return node;
  }

  function analyzeStructuralRule(
    rule: StructuralRule,
    type: Id,
    selfNode: CompNode,
  ): Path {
    const callVar = findCallVariable(rule.body);
    const dependencies: Dependency[] = [];
    let isRecursive = false;

    // Analyze existential groups as sub-computation calls.
    for (const group of rule.existentials) {
      const subType = findExistentialType(group);
      if (!subType) continue;

      // Detect self-recursion.
      const isSelfRecursive = idEquals(subType, type);
      if (isSelfRecursive) isRecursive = true;

      const subNode = getOrCreateNode(subType);
      const subArgs = extractExistentialArgs(group);
      const subResult = findExistentialResult(group);

      // Wire argument dependencies.
      for (const arg of subArgs) {
        dependencies.push({
          node: subNode,
          inputSlot: { variable: arg.variable },
          outputSlot: { variable: arg.variable },
        });
      }

      // Wire result dependency.
      if (subResult) {
        dependencies.push({
          node: subNode,
          inputSlot: { variable: subResult },
          outputSlot: { variable: subResult },
        });
      }
    }

    // Analyze non-call body patterns as data dependencies.
    if (callVar) {
      const dataPatterns = extractDataPatterns(rule.body, callVar);
      for (const p of dataPatterns) {
        // Data patterns (e.g., $a --edgeRel--> $b) are input requirements
        // that don't come from sub-computations. They represent data lookups.
        // For now, we don't model these as CompNode dependencies — they're
        // constraints on the input data.
      }
    }

    return {
      kind: isRecursive ? "recursive" : "structural",
      rule,
      dependencies,
      cost: isRecursive ? 10 : 1 + dependencies.length,
      recursesInto: isRecursive ? selfNode : undefined,
    };
  }

  function analyzePrimitiveRule(rule: PrimitiveRule): Path {
    return {
      kind: "primitive",
      rule,
      dependencies: [],
      cost: 1,
    };
  }

  const root = getOrCreateNode(rootType);

  return { root, nodes: allNodes };
}
