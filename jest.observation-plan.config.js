/* global module, require */
/* eslint-disable @typescript-eslint/no-require-imports */
const baseConfig = require("./jest.config");

module.exports = {
  ...baseConfig,
  collectCoverageFrom: [
    "src/components/sessions/PlanObservationSheet.tsx",
    "src/components/sessions/PlanActionSheet.tsx",
    "src/components/sessions/PlanCard.tsx",
    "src/components/sessions/PlanSelectionBar.tsx",
  ],
  coverageDirectory: "coverage/observation-plan",
  coverageReporters: ["text-summary", "json-summary"],
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },
};
