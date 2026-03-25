import { Anchor, Edge, Id, Variable, idEquals, isAnchor, isVariable } from "../graph-model/graph";
import { emitRel, EMIT_FN } from "../graph-model/identifiers";
import { PrimitiveRule, StructuralRule, ExistentialGroup } from "../graph-model/rules";
import { typeRel, resultRel } from "../language/identifiers";
import { CompGraph, CompNode, CostFunction, Path, defaultCost } from "./ir";
import { Program, CollectionInfo, CollectionOp, CallSite } from "./program";
import { topoSort } from "./detect";

// ---- Name assignment ----

// Assign stable JS names to variables in the computation graph.
function createNameScope() {
  const names = new Map<symbol, string>();
  let counter = 0;

  return {
    nameFor(v: Variable, hint?: string): string {
      if (names.has(v.id)) return names.get(v.id)!;
      const name = hint ?? `v${counter++}`;
      names.set(v.id, name);
      return name;
    },
    has(v: Variable): boolean {
      return names.has(v.id);
    },
  };
}

// ---- Helpers ----

function bestPath(node: CompNode, costFn: CostFunction): Path {
  let best = node.alternatives[0];
  for (const alt of node.alternatives) {
    if (costFn(alt) < costFn(best)) best = alt;
  }
  return best;
}

// Find the call variable in a rule body (source of typeRel pattern).
function findCallVar(body: { source?: Id | Variable; identifier?: Id | Variable }[]): Variable | undefined {
  for (const p of body) {
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) {
      if (p.source && isVariable(p.source)) return p.source as Variable;
    }
  }
  return undefined;
}

// Find the result variable in the rule head (target of resultRel).
function findHeadResultVar(rule: StructuralRule): Variable | undefined {
  for (const head of rule.heads) {
    if (idEquals(head.identifier as Id, resultRel)) {
      if (isVariable(head.target)) return head.target as Variable;
    }
  }
  return undefined;
}

// Find the concrete result value in the rule head (target of resultRel, non-variable).
function findHeadResultConst(rule: StructuralRule): Id | undefined {
  for (const head of rule.heads) {
    if (idEquals(head.identifier as Id, resultRel)) {
      if (!isVariable(head.target)) return head.target as Id;
    }
  }
  return undefined;
}

// Find the concrete constraint on resultRel in an existential group.
function findExistentialResultConst(group: ExistentialGroup): Id | undefined {
  for (const p of group.patterns) {
    if (p.identifier && idEquals(p.identifier as Id, resultRel)) {
      if (p.target && !isVariable(p.target)) return p.target as Id;
    }
  }
  return undefined;
}

// Find the type of an existential group.
function findExistentialType(group: ExistentialGroup): Id | undefined {
  for (const p of group.patterns) {
    if (p.identifier && idEquals(p.identifier as Id, typeRel)) {
      if (p.target && !isVariable(p.target)) return p.target as Id;
    }
  }
  return undefined;
}

// Extract args from an existential (excluding typeRel, resultRel).
// Returns both variable and constant args with their original targets.
function extractExistentialArgs(group: ExistentialGroup): (Id | Variable)[] {
  const args: (Id | Variable)[] = [];
  for (const p of group.patterns) {
    if (!p.identifier) continue;
    if (idEquals(p.identifier as Id, typeRel)) continue;
    if (idEquals(p.identifier as Id, resultRel)) continue;
    if (p.target) args.push(p.target);
  }
  return args;
}

// Find the result variable in an existential (target of resultRel).
function findExistentialResultVar(group: ExistentialGroup): Variable | undefined {
  for (const p of group.patterns) {
    if (p.identifier && idEquals(p.identifier as Id, resultRel)) {
      if (p.target && isVariable(p.target)) return p.target as Variable;
    }
  }
  return undefined;
}

// Find the CompNode matching a type in the graph.
function findNode(graph: CompGraph, type: Id): CompNode | undefined {
  return graph.nodes.find(n => n.type && idEquals(n.type, type));
}

// ---- Value formatting ----

export function formatValue(v: Id | Variable, varNames: Map<symbol, string>, valueEmitMap?: Map<symbol, (node: Id) => string>): string {
  if (isVariable(v)) {
    const name = varNames.get((v as Variable).id);
    if (name) return name;
    return `/* unbound ${(v as Variable).id.description ?? "var"} */`;
  }
  const id = v as Id;
  // Check if this Id has been assigned a JS variable name (e.g., collections).
  const knownName = varNames.get(id.type);
  if (knownName) return knownName;
  // Check value emit map.
  if (valueEmitMap) {
    const emit = valueEmitMap.get(id.type);
    if (emit) return emit(id);
  }
  return "undefined";
}

// ---- Function emitter ----

// Build a map from node type symbol → emit function, from emit edges.
function buildEmitMap(edges: Edge[], graph: CompGraph): Map<symbol, (args: string[]) => string> {
  const map = new Map<symbol, (args: string[]) => string>();
  const scan = (e: Edge) => {
    if (idEquals(e.identifier, emitRel) && !isVariable(e.source) && (e.target as any)?.type === EMIT_FN) {
      map.set((e.source as Id).type, (e.target as any).fn);
    }
  };
  for (const e of edges) scan(e);
  // Also scan raw primitive bodies in the CompGraph.
  for (const node of graph.nodes) {
    for (const alt of node.alternatives) {
      if (alt.kind === "primitive" && alt.rule) {
        const raw = (alt.rule as PrimitiveRule).rawBody;
        if (raw) for (const e of raw) scan(e);
      }
    }
  }
  return map;
}

export function emitFunctions(
  graph: CompGraph,
  emitEdges: Edge[] = [],
  costFn: CostFunction = defaultCost,
  entryPoints: Id[] = [],
  valueEmitMap: Map<symbol, (node: Id) => string> = new Map(),
): string {
  const emitMap = buildEmitMap(emitEdges, graph);
  const emitted = new Set<symbol>();
  const functions: string[] = [];

  function emitNode(node: CompNode): void {
    if (!node.type || emitted.has(node.type.type)) return;
    emitted.add(node.type.type);

    // If there's an emit function for this type, use it regardless of path kind.
    if (node.type && emitMap.has(node.type.type)) {
      emitPrimitive(node, bestPath(node, costFn));
      return;
    }

    // Check for multiple structural alternatives → conditional.
    const structuralPaths = node.alternatives.filter(p => p.kind === "structural");
    if (structuralPaths.length > 1) {
      emitConditional(node, structuralPaths, graph);
      return;
    }

    const path = bestPath(node, costFn);

    switch (path.kind) {
      case "primitive":
        emitPrimitive(node, path);
        break;
      case "structural":
        emitStructural(node, path, graph);
        break;
      case "recursive":
        // TODO: emit recursive functions
        functions.push(`// TODO: ${node.label} (recursive)`);
        break;
    }
  }

  function emitPrimitive(node: CompNode, path: Path): void {
    const emit = node.type ? emitMap.get(node.type.type) : undefined;
    if (!emit) {
      functions.push(`// No emitter for primitive: ${node.label}`);
      return;
    }

    const argNames = node.inputs.map((slot, i) => {
      if (slot.constant) return JSON.stringify(slot.constant.type.description);
      return `arg${i}`;
    });
    const params = argNames.filter((_, i) => !node.inputs[i].constant);
    const body = emit(argNames);

    functions.push(`function ${node.label}(${params.join(", ")}) {\n  return ${body};\n}`);
  }

  function emitStructural(node: CompNode, path: Path, graph: CompGraph): void {
    const rule = path.rule as StructuralRule;
    const scope = createNameScope();

    // Name the input variables.
    const callVar = findCallVar(rule.body);
    const paramNames: string[] = [];
    if (callVar) {
      for (const p of rule.body) {
        if (!p.source || !isVariable(p.source)) continue;
        if ((p.source as Variable).id !== callVar.id) continue;
        if (p.identifier && idEquals(p.identifier as Id, typeRel)) continue;
        if (p.identifier && idEquals(p.identifier as Id, resultRel)) continue;
        if (p.target && isVariable(p.target)) {
          const name = scope.nameFor(
            p.target as Variable,
            (p.identifier as Id).type.description ?? `arg${paramNames.length}`,
          );
          paramNames.push(name);
        }
      }
    }

    // Emit sub-calls from existential groups.
    const bodyLines: string[] = [];
    for (const group of rule.existentials) {
      const subType = findExistentialType(group);
      if (!subType) continue;

      const subNode = findNode(graph, subType);
      if (!subNode) continue;

      // Ensure the sub-node is emitted first.
      emitNode(subNode);

      // Build argument list for the sub-call.
      const subArgs = extractExistentialArgs(group);
      const args = subArgs.map(a => {
        if (isVariable(a)) return scope.nameFor(a as Variable);
        return formatValue(a as Id, new Map(), valueEmitMap);
      });

      // Capture the result.
      const resultVar = findExistentialResultVar(group);
      if (resultVar) {
        const resultName = scope.nameFor(resultVar, `${subNode.label}_result`);
        bodyLines.push(`const ${resultName} = ${subNode.label}(${args.join(", ")});`);
      } else {
        bodyLines.push(`${subNode.label}(${args.join(", ")});`);
      }
    }

    // Find the return value from the head.
    const headResult = findHeadResultVar(rule);
    const returnExpr = headResult ? scope.nameFor(headResult) : "undefined";
    bodyLines.push(`return ${returnExpr};`);

    const body = bodyLines.map(l => `  ${l}`).join("\n");
    functions.push(`function ${node.label}(${paramNames.join(", ")}) {\n${body}\n}`);
  }

  function emitConditional(node: CompNode, paths: Path[], graph: CompGraph): void {
    // Use the first rule to extract parameter names (all branches share the same call shape).
    const firstRule = paths[0].rule as StructuralRule;
    const scope = createNameScope();

    const callVar = findCallVar(firstRule.body);
    const paramNames: string[] = [];
    if (callVar) {
      for (const p of firstRule.body) {
        if (!p.source || !isVariable(p.source)) continue;
        if ((p.source as Variable).id !== callVar.id) continue;
        if (p.identifier && idEquals(p.identifier as Id, typeRel)) continue;
        if (p.identifier && idEquals(p.identifier as Id, resultRel)) continue;
        if (p.target && isVariable(p.target)) {
          const name = scope.nameFor(
            p.target as Variable,
            (p.identifier as Id).type.description ?? `arg${paramNames.length}`,
          );
          paramNames.push(name);
        }
      }
    }

    // Emit the shared sub-call from the first branch's existential (all branches call the same sub-function).
    const bodyLines: string[] = [];
    const firstGroup = firstRule.existentials[0];
    let subResultName: string | undefined;

    if (firstGroup) {
      const subType = findExistentialType(firstGroup);
      const subNode = subType ? findNode(graph, subType) : undefined;

      if (subNode) {
        emitNode(subNode);

        const subArgs = extractExistentialArgs(firstGroup);
        const args = subArgs.map(a => {
          if (isVariable(a)) return scope.nameFor(a as Variable);
          return formatValue(a as Id, new Map(), valueEmitMap);
        });

        subResultName = `${subNode.label}_result`;
        bodyLines.push(`const ${subResultName} = ${subNode.label}(${args.join(", ")});`);
      }
    }

    // Emit if/else branches.
    for (let i = 0; i < paths.length; i++) {
      const rule = paths[i].rule as StructuralRule;
      const group = rule.existentials[0];
      const guardValue = group ? findExistentialResultConst(group) : undefined;
      const returnValue = findHeadResultConst(rule);

      const returnExpr = returnValue ? formatValue(returnValue, new Map(), valueEmitMap) : "undefined";

      if (guardValue && subResultName) {
        const guardExpr = formatValue(guardValue, new Map(), valueEmitMap);
        const keyword = i === 0 ? "if" : "} else if";
        bodyLines.push(`${keyword} (${subResultName} === ${guardExpr}) {`);
        bodyLines.push(`  return ${returnExpr};`);
      } else {
        bodyLines.push(`return ${returnExpr};`);
      }
    }

    // Close the last if block.
    if (subResultName) {
      bodyLines.push(`}`);
    }

    const body = bodyLines.map(l => `  ${l}`).join("\n");
    functions.push(`function ${node.label}(${paramNames.join(", ")}) {\n${body}\n}`);
  }

  // Emit all nodes reachable from root.
  if (graph.root) emitNode(graph.root);

  // Emit additional entry points (e.g., computation types used by map operations).
  for (const ep of entryPoints) {
    const node = findNode(graph, ep);
    if (node) emitNode(node);
  }

  return functions.join("\n\n") + "\n";
}

// ---- Program renderer ----

function findOpForCollection(operations: CollectionOp[], col: CollectionInfo): CollectionOp | undefined {
  return operations.find(op => op.kind !== "reduce" && op.collection === col);
}

function findReduceOp(operations: CollectionOp[]): CollectionOp | undefined {
  return operations.find(op => op.kind === "reduce");
}

export function emitProgram(program: Program): string {
  const { graph, edges, entryPoints, valueEmitMap, costFn, collections, operations, callSites } = program;
  const varNames = new Map<symbol, string>();
  const lines: string[] = [];

  // Emit function definitions.
  const fnDefs = emitFunctions(graph, edges, costFn, entryPoints, valueEmitMap);

  // Emit collection declarations and operations.
  for (const col of collections) {
    varNames.set(col.source.type, col.name);
    const vals = col.values.map(v => formatValue(v, varNames, valueEmitMap));
    lines.push(`const ${col.name} = [${vals.join(", ")}];`);

    const op = findOpForCollection(operations, col);
    const reduceOp = findReduceOp(operations);

    if (op && op.kind === "map") {
      const compNode = findNode(graph, op.fnType);
      const fnName = compNode?.label ?? op.fnType.type.description ?? "unknown";
      const constArgs = op.args
        .filter((a): a is Id => a !== true)
        .map(a => formatValue(a, varNames, valueEmitMap));
      const mapExpr = `${col.name}.map(x => ${fnName}(x, ${constArgs.join(", ")}))`;

      if (op.anchor) {
        varNames.set(op.anchor.id, op.anchor.name);
        lines.push(`const ${op.anchor.name} = ${mapExpr};`);
      }
    } else if (op && op.kind === "filter") {
      const compNode = findNode(graph, op.fnType);
      const fnName = compNode?.label ?? op.fnType.type.description ?? "unknown";
      const constArgs = op.constArgs.map(a => formatValue(a, varNames, valueEmitMap));
      const filterExpr = `${col.name}.filter(x => ${fnName}(x, ${constArgs.join(", ")}))`;

      if (op.anchor) {
        varNames.set(op.anchor.id, op.anchor.name);
        lines.push(`const ${op.anchor.name} = ${filterExpr};`);
      }
    } else if (reduceOp && reduceOp.kind === "reduce") {
      const compNode = findNode(graph, reduceOp.fnType);
      const fnName = compNode?.label ?? reduceOp.fnType.type.description ?? "unknown";
      const reduceExpr = `${col.name}.reduceRight((acc, x) => ${fnName}(x, acc))`;

      // Find anchor on resultRel for this collection.
      for (const e of edges) {
        if (e.source === col.source && idEquals(e.identifier, resultRel) && isAnchor(e.target)) {
          const anchor = e.target as Anchor;
          varNames.set(anchor.id, anchor.name);
          lines.push(`const ${anchor.name} = ${reduceExpr};`);
        }
      }

      // Also wire elementRel anchors to the collection array.
      for (const anchor of col.anchors) {
        if (!varNames.has(anchor.id)) {
          varNames.set(anchor.id, anchor.name);
          lines.push(`const ${anchor.name} = ${col.name};`);
        }
      }
    } else {
      // No operation — wire anchors directly to the collection array.
      for (const anchor of col.anchors) {
        varNames.set(anchor.id, anchor.name);
        lines.push(`const ${anchor.name} = ${col.name};`);
      }
    }
  }

  // Emit call sites.
  const allSites = callSites.filter(s =>
    graph.nodes.some(n => n.type && idEquals(n.type, s.type)),
  );
  const hasReduceAnchors = operations.some(op => op.kind === "reduce") && edges.some(e =>
    collections.some(c => e.source === c.source) && idEquals(e.identifier, resultRel) && isAnchor(e.target),
  );
  const hasFilterAnchors = operations.some(op => op.kind === "filter" && op.anchor !== undefined);
  const hasAnchors = allSites.some(s => s.result && isAnchor(s.result)) || collections.some(c => c.anchors.length > 0) || hasReduceAnchors || hasFilterAnchors;
  if (!hasAnchors) return fnDefs;

  const sites = topoSort(allSites);

  for (const site of sites) {
    const node = graph.nodes.find(n => n.type && idEquals(n.type, site.type));
    const fnName = node?.label ?? site.type.type.description ?? "unknown";

    // Build argument expressions.
    const args = site.args.map(a => formatValue(a.target, varNames, valueEmitMap));

    if (site.result && isAnchor(site.result)) {
      const anchor = site.result as Anchor;
      varNames.set(anchor.id, anchor.name);
      lines.push(`const ${anchor.name} = ${fnName}(${args.join(", ")});`);
    } else if (site.result) {
      // Intermediate variable — still needs a name for wiring.
      const name = site.result.id.description ?? `_v${varNames.size}`;
      varNames.set(site.result.id, name);
      lines.push(`const ${name} = ${fnName}(${args.join(", ")});`);
    } else {
      lines.push(`${fnName}(${args.join(", ")});`);
    }
  }

  return fnDefs + (lines.length > 0 ? "\n" + lines.join("\n") + "\n" : "");
}
