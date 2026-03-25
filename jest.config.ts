import type { Config } from "jest";

const shared = {
  preset: "ts-jest",
  testEnvironment: "node",
  transform: { "^.+\\.[jt]sx?$": "ts-jest" },
  transformIgnorePatterns: ["node_modules/(?!(\\.pnpm|ts-graphviz|@ts-graphviz))"],
};

const config: Config = {
  projects: [
    { ...shared, displayName: "unit",     roots: ["<rootDir>/src"]      },
    { ...shared, displayName: "examples", roots: ["<rootDir>/examples"] },
  ],
};

export default config;
