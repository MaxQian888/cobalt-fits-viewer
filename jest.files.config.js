/* global module, require */
/* eslint-disable @typescript-eslint/no-require-imports */
const baseConfig = require("./jest.config");

/** @type {import('jest').Config} */
module.exports = {
  ...baseConfig,
  testMatch: [
    "<rootDir>/src/app/[(]tabs[)]/__tests__/index*.test.tsx",
    "<rootDir>/src/components/files/__tests__/**/*.test.ts?(x)",
    "<rootDir>/src/hooks/files/__tests__/useFileManager.test.ts",
  ],
  collectCoverageFrom: [
    "src/components/files/**/*.{ts,tsx}",
    "!src/components/files/index.ts",
    "!src/components/files/**/__tests__/**",
  ],
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },
};
