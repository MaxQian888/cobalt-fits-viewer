import { fireEvent, render, screen } from "@testing-library/react-native";
import { FolderZipImportOptionsSheet } from "../FolderZipImportOptionsSheet";
import { useSettingsStore } from "../../../stores/app/useSettingsStore";
import { useFileGroupStore } from "../../../stores/files/useFileGroupStore";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

jest.mock("../../../lib/storage", () => ({
  zustandAsyncStorage: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock("../FolderPickerSheet", () => ({
  FolderPickerSheet: (props: {
    visible: boolean;
    onSelect: (id: string) => void;
    onClose: () => void;
  }) => {
    const React = require("react");
    const { Pressable, Text, View } = require("react-native");
    if (!props.visible) return null;
    return React.createElement(
      View,
      null,
      React.createElement(
        Pressable,
        { testID: "mock-folder-picker-select", onPress: () => props.onSelect("g1") },
        React.createElement(Text, null, "Pick g1"),
      ),
      React.createElement(
        Pressable,
        { testID: "mock-folder-picker-close", onPress: props.onClose },
        React.createElement(Text, null, "Close picker"),
      ),
    );
  },
}));

jest.mock("heroui-native", () => {
  const React = require("react");
  const { View, Text, Pressable, TextInput } = require("react-native");

  const BottomSheet = ({ isOpen, children, onOpenChange }: any) =>
    isOpen ? (
      <Pressable testID="folder-zip-options-dismiss" onPress={() => onOpenChange?.(false)}>
        {children}
      </Pressable>
    ) : null;
  BottomSheet.Portal = ({ children }: any) => <View>{children}</View>;
  BottomSheet.Overlay = () => null;
  BottomSheet.Content = ({ children }: any) => <View>{children}</View>;
  BottomSheet.Title = ({ children }: any) => <Text>{children}</Text>;

  const Button = ({ onPress, children, isDisabled, testID }: any) => (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(isDisabled) }}
    >
      {children}
    </Pressable>
  );
  Button.Label = ({ children }: any) => <Text>{children}</Text>;

  const Card = ({ children, onPress, testID }: any) => (
    <Pressable onPress={onPress} testID={testID} accessibilityRole="button">
      {children}
    </Pressable>
  );
  Card.Body = ({ children }: any) => <View>{children}</View>;

  const TextField = ({ children }: any) => <View>{children}</View>;
  const Input = ({ value, onChangeText, placeholder, testID, isDisabled }: any) => (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      testID={testID}
      editable={!isDisabled}
    />
  );

  const Switch = ({ isSelected, onSelectedChange, isDisabled, children, testID }: any) => (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityState={{ checked: Boolean(isSelected), disabled: Boolean(isDisabled) }}
      onPress={isDisabled ? undefined : () => onSelectedChange(!isSelected)}
    >
      {children}
    </Pressable>
  );
  Switch.Thumb = () => null;

  const RadioGroupContext = React.createContext({
    value: "",
    onValueChange: (_val: string) => {},
  });

  const RadioGroup = ({ value, onValueChange, children }: any) => (
    <RadioGroupContext.Provider value={{ value, onValueChange }}>
      <View>{children}</View>
    </RadioGroupContext.Provider>
  );

  function RadioGroupItem({ value, children }: any) {
    const ctx = React.useContext(RadioGroupContext);
    const isSelected = ctx.value === value;
    const content = typeof children === "function" ? children({ isSelected }) : children;
    const onPress = () => ctx.onValueChange(value);
    if (React.isValidElement(content)) {
      return React.cloneElement(content, { onPress });
    }
    return (
      <Pressable onPress={onPress} accessibilityRole="button">
        {content}
      </Pressable>
    );
  }

  RadioGroup.Item = RadioGroupItem;

  const useThemeColor = (keys: any) => (Array.isArray(keys) ? keys.map(() => "#888") : "#888");

  return {
    BottomSheet,
    Button,
    Card,
    Input,
    RadioGroup,
    Separator: () => null,
    Switch,
    TextField,
    useThemeColor,
  };
});

describe("FolderZipImportOptionsSheet", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useSettingsStore.setState({
      importDestinationMode: "new",
      importDestinationGroupId: null,
      importPreserveStructure: true,
    });
    useFileGroupStore.setState({
      groups: [{ id: "g1", name: "Dest", createdAt: 1, updatedAt: 1 }],
      fileGroupMap: {},
    });
  });

  it("confirms root destination with preserveStructure forced off", () => {
    const onConfirm = jest.fn();
    render(
      <FolderZipImportOptionsSheet
        visible
        kind="folder"
        isLandscape={false}
        onOpenChange={jest.fn()}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-dest-root"));
    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-confirm"));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        destinationMode: "root",
        preserveStructure: false,
      }),
    );
  });

  it("confirms new destination with provided folder name", () => {
    const onConfirm = jest.fn();
    render(
      <FolderZipImportOptionsSheet
        visible
        kind="zip"
        isLandscape={false}
        onOpenChange={jest.fn()}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-dest-new"));
    fireEvent.changeText(
      screen.getByTestId("e2e-action-tabs__index-import-placement-new-folder-name"),
      "My Folder",
    );
    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-confirm"));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        destinationMode: "new",
        newFolderName: "My Folder",
        preserveStructure: true,
      }),
    );
  });

  it("selects an existing folder via picker and confirms", () => {
    const onConfirm = jest.fn();
    const onOpenChange = jest.fn();

    render(
      <FolderZipImportOptionsSheet
        visible
        kind="folder"
        isLandscape={false}
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-dest-existing"));

    // Without selection, confirm should be disabled.
    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-confirm"));
    expect(onConfirm).not.toHaveBeenCalled();

    // Open picker and select g1.
    fireEvent.press(
      screen.getByTestId("e2e-action-tabs__index-import-placement-open-folder-picker"),
    );
    fireEvent.press(screen.getByTestId("mock-folder-picker-select"));

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-confirm"));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        destinationMode: "existing",
        destinationGroupId: "g1",
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("falls back to root when saved existing destination group no longer exists", () => {
    useSettingsStore.setState({
      importDestinationMode: "existing",
      importDestinationGroupId: "missing-group",
      importPreserveStructure: true,
    });

    const onConfirm = jest.fn();

    render(
      <FolderZipImportOptionsSheet
        visible
        kind="folder"
        isLandscape={false}
        onOpenChange={jest.fn()}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-confirm"));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        destinationMode: "root",
        destinationGroupId: null,
        preserveStructure: false,
      }),
    );
  });

  it("shows fallback label when selected group name is blank", () => {
    useSettingsStore.setState({
      importDestinationMode: "existing",
      importDestinationGroupId: "g1",
      importPreserveStructure: true,
    });
    useFileGroupStore.setState({
      groups: [{ id: "g1", name: "   ", createdAt: 1, updatedAt: 1 }],
      fileGroupMap: {},
    });

    render(
      <FolderZipImportOptionsSheet
        visible
        kind="folder"
        isLandscape={false}
        onOpenChange={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );

    expect(screen.getByText("files.importDestinationChooseFolder")).toBeTruthy();
  });

  it("calls onOpenChange(false) when cancel is pressed", () => {
    const onOpenChange = jest.fn();

    render(
      <FolderZipImportOptionsSheet
        visible
        kind="folder"
        isLandscape={false}
        onOpenChange={onOpenChange}
        onConfirm={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByTestId("e2e-action-tabs__index-import-placement-cancel"));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("closes the embedded folder picker without changing selection", () => {
    render(
      <FolderZipImportOptionsSheet
        visible
        kind="folder"
        isLandscape={false}
        onOpenChange={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );

    fireEvent.press(
      screen.getByTestId("e2e-action-tabs__index-import-placement-open-folder-picker"),
    );
    expect(screen.getByTestId("mock-folder-picker-close")).toBeTruthy();

    fireEvent.press(screen.getByTestId("mock-folder-picker-close"));

    expect(screen.queryByTestId("mock-folder-picker-close")).toBeNull();
  });
});
