import { spawnSync } from "child_process";
import { resolve } from "path";

const root = resolve(__dirname, "..");
const tsNode = resolve(root, "node_modules/.bin/ts-node");

function run(file: string): string {
  const result = spawnSync(tsNode, [resolve(__dirname, file)], {
    encoding: "utf8",
    cwd: root,
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  });
  if (result.error) throw result.error;
  return result.stdout.trim();
}

test("01 - not(true)", () =>
  expect(run("01 - not(true).ts")).toBe(
    "not(true) = false\n\nCompiled JS:\nfunction not(arg0) {\n  return !arg0;\n}\n\nconst result = not(true);",
  ));

test("02 - sum(1, 2, 3)", () =>
  expect(run("02 - sum(1, 2, 3).ts")).toBe(
    "1 + 2 = 3\n(1 + 2) + 3 = 6\n\nCompiled JS:\nfunction sum(arg0, arg1) {\n  return arg0 + arg1;\n}\n\nconst _v0 = sum(1, 2);\nconst result = sum(_v0, 3);",
  ));

test("03 - plus_one", () =>
  expect(run("03 - plus_one.ts")).toBe(
    "plus_one(5)  = 6\nplus_one(10) = 11\n\nCompiled JS:\nfunction sum(arg0, arg1) {\n  return arg0 + arg1;\n}\n\nfunction plus_one(arg) {\n  const sum_result = sum(1, arg);\n  return sum_result;\n}\n\nconst r1 = plus_one(5);\nconst r2 = plus_one(10);",
  ));

test("04 - conditional", () =>
  expect(run("04 - conditional.ts")).toBe(
    'classify(3) = "its 3" (1 result(s))\nclassify(5) = "not 3" (1 result(s))\n\nCompiled JS:\nfunction eq(arg0, arg1) {\n  return arg0 === arg1;\n}\n\nfunction classify(eq_arg1) {\n  const eq_result = eq(eq_arg1, 3);\n  if (eq_result === true) {\n    return "its 3";\n  } else if (eq_result === false) {\n    return "not 3";\n  }\n}\n\nconst r1 = classify(3);\nconst r2 = classify(5);',
  ));

test("05 - map collection", () =>
  expect(run("05 - map collection.ts")).toBe(
    "11\n12\n13\n14\n15\n\nCompiled JS:\nfunction sum(arg0, arg1) {\n  return arg0 + arg1;\n}\n\nconst numbers = [1, 2, 3, 4, 5];\nconst result = numbers.map(x => sum(x, 10));",
  ));

test("06 - last element", () =>
  expect(run("06 - last element.ts")).toBe(
    "last letter is C: true\nlast number is 4: true\n\nCompiled JS:\nfunction last(arg0) {\n  return arg0[arg0.length - 1];\n}\n\nconst letters = [\"A\", \"B\", \"C\"];\nconst numbers = [\"1\", \"2\", \"3\", \"4\"];\nconst r1 = last(letters);\nconst r2 = last(numbers);",
  ));

test("07 - index collection", () =>
  expect(run("07 - index collection.ts")).toBe(
    "at(letters, 0) = A: true\nat(letters, 2) = C: true\nat(letters, 3) = D: true",
  ));

test("10 - collection element", () =>
  expect(run("10 - collection element.ts")).toBe(
    "numbers = [ 1, 2, 3 ]\n\nCompiled JS:\n\n\nconst numbers = [1, 2, 3];\nconst result = numbers;",
  ));

test("11 - collection select", () =>
  expect(run("11 - collection select.ts")).toBe("found: 3"));

test("12 - reduce sum", () =>
  expect(run("12 - reduce sum.ts")).toBe(
    "sum: 6\n\nCompiled JS:\nfunction sum(arg0, arg1) {\n  return arg0 + arg1;\n}\n\nconst numbers = [1, 2, 3];\nconst result = numbers.reduceRight((acc, x) => sum(x, acc));",
  ));

test("13 - filter collection", () =>
  expect(run("13 - filter collection.ts")).toBe(
    "filtered: [ 4, 5 ]\n\nCompiled JS:\nfunction gt(arg0, arg1) {\n  return arg0 > arg1;\n}\n\nconst numbers = [1, 2, 3, 4, 5];\nconst filtered = numbers.filter(x => gt(x, 3));",
  ));
