import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ProcessingFrameClassSection } from "../ProcessingFrameClassSection";

const mockFrameClassification = {
  frameClassificationConfig: {
    rules: [{ id: "rule-1", priority: 10 }],
  },
  frameTypeDefinitions: [
    { key: "light", label: "Light", builtin: true },
    { key: "custom", label: "Custom", builtin: false },
  ],
  frameTypeLabels: new Map([
    ["light", "Light"],
    ["custom", "Custom"],
  ]),
  frameUsageCount: new Map([["custom", 2]]),
  reportFrameTypes: ["light"],
  customTypeKey: "new-type",
  customTypeLabel: "New Type",
  setCustomTypeKey: jest.fn(),
  setCustomTypeLabel: jest.fn(),
  newRuleTarget: "filename",
  newRuleMatchType: "contains",
  newRuleHeaderField: "FILTER",
  newRulePattern: "Ha",
  newRuleFrameType: "light",
  newRulePriority: 10,
  newRuleCaseSensitive: false,
  setNewRuleTarget: jest.fn(),
  setNewRuleMatchType: jest.fn(),
  setNewRuleHeaderField: jest.fn(),
  setNewRulePattern: jest.fn(),
  setNewRuleFrameType: jest.fn(),
  setNewRulePriority: jest.fn(),
  setNewRuleCaseSensitive: jest.fn(),
  ruleTestValues: { "rule-1": "light.fit" },
  setRuleTestValues: jest.fn(),
  deleteTypeDialogKey: "custom",
  deleteTypeTarget: "light",
  setDeleteTypeDialogKey: jest.fn(),
  setDeleteTypeTarget: jest.fn(),
  isReclassifying: false,
  addCustomFrameType: jest.fn(),
  updateFrameTypeLabel: jest.fn(),
  openDeleteTypeDialog: jest.fn(),
  confirmDeleteFrameType: jest.fn(),
  toggleReportFrameType: jest.fn(),
  updateRule: jest.fn(),
  removeRule: jest.fn(),
  addRule: jest.fn(),
  evaluateRuleMatch: jest.fn(() => "light"),
  runReclassify: jest.fn(),
  resetFrameClassificationConfig: jest.fn(),
};

jest.mock("../../../../i18n/useI18n", () => ({
  useI18n: () => require("../../../../app/settings/__tests__/testUtils").mockUseI18n(),
}));

jest.mock("../../../../hooks/gallery/useFrameClassification", () => ({
  useFrameClassification: () => mockFrameClassification,
}));

const mockSettingsState = { confirmDestructiveActions: false };

jest.mock("../../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    selector(mockSettingsState),
}));

jest.mock("../../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("../../../../app/settings/__tests__/testUtils").mockHaptics(),
}));

jest.mock("../../SettingsSection", () => ({
  SettingsSection: require("../../../../app/settings/__tests__/testUtils").mockSettingsSection,
}));

jest.mock("../ClassificationRuleCard", () => ({
  ClassificationRuleCard: ({ rule }: { rule: { id: string } }) => {
    const { Text } = require("react-native");
    return <Text testID={`rule-${rule.id}`}>rule</Text>;
  },
}));

jest.mock("../AddRuleForm", () => ({
  AddRuleForm: () => {
    const { Text } = require("react-native");
    return <Text testID="add-rule-form">add-rule</Text>;
  },
}));

jest.mock("heroui-native", () => {
  const {
    mockButton: button,
    mockChip: chip,
    mockDialog: dialog,
    mockInput: input,
    mockSeparator: separator,
    mockTextField: textField,
  } = require("../../../../app/settings/__tests__/testUtils");
  return {
    Button: button,
    Chip: chip,
    Dialog: dialog,
    Input: input,
    Separator: separator,
    TextField: textField,
  };
});

describe("ProcessingFrameClassSection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders builtin and custom frame types, the rule list, and the add-rule form", () => {
    render(<ProcessingFrameClassSection />);

    expect(screen.getByText("settings.frameClassificationTitle")).toBeTruthy();
    expect(screen.getByText("light")).toBeTruthy();
    expect(screen.getByText("custom")).toBeTruthy();
    expect(screen.getByTestId("rule-rule-1")).toBeTruthy();
    expect(screen.getByTestId("add-rule-form")).toBeTruthy();
  });

  it("updates custom type inputs and adds a custom frame type", () => {
    render(<ProcessingFrameClassSection />);

    fireEvent.changeText(screen.getByPlaceholderText("settings.customTypeKey"), "bias-dark");
    fireEvent.changeText(
      screen.getAllByPlaceholderText("settings.customTypeLabel")[1],
      "Bias Dark",
    );
    fireEvent.press(screen.getAllByText("settings.addCustomType")[1]);

    expect(mockFrameClassification.setCustomTypeKey).toHaveBeenCalledWith("bias-dark");
    expect(mockFrameClassification.setCustomTypeLabel).toHaveBeenCalledWith("Bias Dark");
    expect(mockFrameClassification.addCustomFrameType).toHaveBeenCalledTimes(1);
  });

  it("opens delete, toggles report scope, and runs reclassify/reset actions", () => {
    render(<ProcessingFrameClassSection />);

    fireEvent.press(screen.getByText("common.delete"));
    fireEvent.press(screen.getByText("Custom"));
    fireEvent.press(screen.getByText("settings.reclassifyNow"));
    fireEvent.press(screen.getByText("settings.resetFrameClassification"));

    expect(mockFrameClassification.openDeleteTypeDialog).toHaveBeenCalledWith("custom");
    expect(mockFrameClassification.toggleReportFrameType).toHaveBeenCalledWith("custom");
    expect(mockFrameClassification.runReclassify).toHaveBeenCalledTimes(1);
    expect(mockFrameClassification.resetFrameClassificationConfig).toHaveBeenCalledTimes(1);
  });

  it("confirms the delete-type dialog flow", () => {
    render(<ProcessingFrameClassSection />);

    fireEvent.press(screen.getAllByTestId("chip-Light")[1]);
    fireEvent.press(screen.getByText("common.confirm"));

    expect(mockFrameClassification.setDeleteTypeTarget).toHaveBeenCalledWith("light");
    expect(mockFrameClassification.confirmDeleteFrameType).toHaveBeenCalledTimes(1);
  });
});
