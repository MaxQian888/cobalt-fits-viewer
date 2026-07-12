import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Screen from "../gallery";
import {
  mockHaptics,
  mockOptionPickerModal,
  mockResponsiveLayout,
  mockSafeAreaInsets,
  mockSelectorHook,
  mockSeparator,
  mockSettingsHeader,
  mockSettingsRow,
  mockSettingsSection,
  mockSettingsToggleRow,
  mockUseI18n,
  mockPicker,
  resetMockPicker,
} from "./testUtils";

const mockSettingsState = {
  defaultGridColumns: 3,
  thumbnailQuality: 80,
  thumbnailSize: 256,
  setDefaultGridColumns: jest.fn(),
  setThumbnailQuality: jest.fn(),
  setThumbnailSize: jest.fn(),
  defaultGallerySortBy: "object",
  defaultGallerySortOrder: "desc",
  setDefaultGallerySortBy: jest.fn(),
  setDefaultGallerySortOrder: jest.fn(),
  fileListStyle: "compact",
  fileListGridColumns: 4,
  setFileListStyle: jest.fn(),
  setFileListGridColumns: jest.fn(),
  thumbnailShowFilename: true,
  thumbnailShowObject: false,
  thumbnailShowFilter: true,
  thumbnailShowExposure: false,
  setThumbnailShowFilename: jest.fn(),
  setThumbnailShowObject: jest.fn(),
  setThumbnailShowFilter: jest.fn(),
  setThumbnailShowExposure: jest.fn(),
  resetSection: jest.fn(),
};

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => require("./testUtils").mockUseI18n(),
}));

jest.mock("../../../hooks/common/useResponsiveLayout", () => ({
  useResponsiveLayout: () => require("./testUtils").mockResponsiveLayout(),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => require("./testUtils").mockSafeAreaInsets(),
}));

jest.mock("../../../stores/app/useSettingsStore", () => ({
  useSettingsStore: (selector: (state: typeof mockSettingsState) => unknown) =>
    require("./testUtils").mockSelectorHook(mockSettingsState)(selector),
}));

jest.mock("../../../hooks/common/useSettingsPicker", () => ({
  useSettingsPicker: () => require("./testUtils").mockPicker,
}));

jest.mock("../../../hooks/common/useHapticFeedback", () => ({
  useHapticFeedback: () => require("./testUtils").mockHaptics(),
}));

jest.mock("../../../components/settings", () => {
  const { mockSettingsHeader: header, mockSettingsSection: section } = require("./testUtils");
  return {
    SettingsHeader: header,
    SettingsSection: section,
  };
});

jest.mock("../../../components/common/SettingsRow", () => ({
  SettingsRow: require("./testUtils").mockSettingsRow,
}));

jest.mock("../../../components/common/SettingsToggleRow", () => ({
  SettingsToggleRow: require("./testUtils").mockSettingsToggleRow,
}));

jest.mock("../../../components/common/OptionPickerModal", () => ({
  OptionPickerModal: require("./testUtils").mockOptionPickerModal,
}));

jest.mock("heroui-native", () => {
  const { mockSeparator: mockSeparatorComponent } = require("./testUtils");
  return {
    Separator: mockSeparatorComponent,
  };
});

describe("settings/gallery.tsx route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMockPicker();
    mockSettingsState.fileListStyle = "compact";
    mockSettingsState.defaultGallerySortBy = "object";
    mockSettingsState.defaultGallerySortOrder = "desc";
    mockSettingsState.thumbnailShowFilename = true;
    mockSettingsState.thumbnailShowObject = false;
    mockSettingsState.thumbnailShowFilter = true;
    mockSettingsState.thumbnailShowExposure = false;
  });

  it("renders the gallery settings screen and current file list label", () => {
    render(<Screen />);

    expect(screen.getByTestId("e2e-screen-settings__gallery")).toBeTruthy();
    expect(screen.getByText("settings.fileListCompact")).toBeTruthy();
  });

  it("renders the folder file list label when style is folder", () => {
    mockSettingsState.fileListStyle = "folder";

    render(<Screen />);

    expect(screen.getByText("files.folders")).toBeTruthy();
  });

  it("resets the gallery section", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("reset-settings.gallery"));

    expect(mockSettingsState.resetSection).toHaveBeenCalledWith("gallery");
  });

  it("renders alternate file list labels for grid and list modes", () => {
    mockSettingsState.fileListStyle = "grid";
    const { rerender } = render(<Screen />);
    expect(screen.getByText("settings.fileListGrid")).toBeTruthy();

    mockSettingsState.fileListStyle = "list";
    rerender(<Screen />);
    expect(screen.getByText("settings.fileListList")).toBeTruthy();
  });

  it("opens the grid columns picker", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("e2e-action-settings__gallery-open-grid-columns"));

    expect(mockPicker.openPicker).toHaveBeenCalledWith("gridColumns");
  });

  it("applies gallery sort order changes through the picker modal", () => {
    mockPicker.activePicker = "gallerySortOrder";

    render(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.defaultGallerySortOrder-asc"));

    expect(mockSettingsState.setDefaultGallerySortOrder).toHaveBeenCalledWith("asc");
  });

  it("applies gallery sort-by, thumbnail, and list layout picker selections", () => {
    mockPicker.activePicker = "gallerySortBy";
    const { rerender } = render(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.defaultGallerySortBy-filter"));
    expect(mockSettingsState.setDefaultGallerySortBy).toHaveBeenCalledWith("filter");

    mockPicker.activePicker = "thumbQuality";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.thumbnailQuality-95"));
    expect(mockSettingsState.setThumbnailQuality).toHaveBeenCalledWith(95);

    mockPicker.activePicker = "thumbSize";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.thumbnailSize-512"));
    expect(mockSettingsState.setThumbnailSize).toHaveBeenCalledWith(512);

    mockPicker.activePicker = "fileListStyle";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.fileListStyle-grid"));
    expect(mockSettingsState.setFileListStyle).toHaveBeenCalledWith("grid");

    mockPicker.activePicker = "fileListGridColumns";
    rerender(<Screen />);
    fireEvent.press(screen.getByTestId("picker-option-settings.fileListGridColumns-2"));
    expect(mockSettingsState.setFileListGridColumns).toHaveBeenCalledWith(2);
  });

  it("updates thumbnail info toggles", () => {
    render(<Screen />);

    fireEvent.press(screen.getByTestId("settings-toggle-settings.thumbnailShowFilename"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.thumbnailShowObject"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.thumbnailShowFilter"));
    fireEvent.press(screen.getByTestId("settings-toggle-settings.thumbnailShowExposure"));

    expect(mockSettingsState.setThumbnailShowFilename).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setThumbnailShowObject).toHaveBeenCalledWith(true);
    expect(mockSettingsState.setThumbnailShowFilter).toHaveBeenCalledWith(false);
    expect(mockSettingsState.setThumbnailShowExposure).toHaveBeenCalledWith(true);
  });
});
