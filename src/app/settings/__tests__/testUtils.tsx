import React from "react";
import { Pressable, Text, TextInput, View } from "react-native";

type Selector<T> = (state: T) => unknown;

export const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

export const mockPicker = {
  activePicker: null as string | null,
  openPicker: jest.fn((picker: string) => {
    mockPicker.activePicker = picker;
  }),
  closePicker: jest.fn(() => {
    mockPicker.activePicker = null;
  }),
};

export function mockSelectorHook<T>(state: T) {
  return (selector: Selector<T>) => selector(state);
}

export function resetMockRouter() {
  mockRouter.push.mockReset();
  mockRouter.replace.mockReset();
  mockRouter.back.mockReset();
  mockRouter.canGoBack.mockReset();
  mockRouter.canGoBack.mockReturnValue(true);
}

export function resetMockPicker() {
  mockPicker.activePicker = null;
  mockPicker.openPicker.mockClear();
  mockPicker.closePicker.mockClear();
}

export const mockSettingsHeader = ({ title }: { title: string }) => <Text>{title}</Text>;

export const mockSettingsSection = ({
  title,
  children,
  onReset,
}: {
  title?: string;
  children?: React.ReactNode;
  onReset?: () => void;
}) => (
  <View>
    {title ? <Text>{title}</Text> : null}
    {onReset ? (
      <Pressable testID={`reset-${title ?? "section"}`} onPress={onReset}>
        <Text>reset</Text>
      </Pressable>
    ) : null}
    {children}
  </View>
);

export const mockSettingsRow = ({
  label,
  value,
  onPress,
  testID,
  disabled,
}: {
  label: string;
  value?: string | number;
  onPress?: () => void;
  testID?: string;
  disabled?: boolean;
}) => (
  <Pressable
    testID={testID ?? `settings-row-${label}`}
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={disabled ? undefined : onPress}
  >
    <Text>{label}</Text>
    {value !== undefined ? <Text>{String(value)}</Text> : null}
  </Pressable>
);

export const mockSettingsToggleRow = ({
  label,
  isSelected,
  onSelectedChange,
  testID,
}: {
  label: string;
  isSelected: boolean;
  onSelectedChange?: (nextValue: boolean) => void;
  testID?: string;
}) => (
  <Pressable
    testID={testID ?? `settings-toggle-${label}`}
    accessibilityRole="switch"
    accessibilityState={{ checked: isSelected }}
    onPress={() => onSelectedChange?.(!isSelected)}
  >
    <Text>{label}</Text>
    <Text>{isSelected ? "on" : "off"}</Text>
  </Pressable>
);

export const mockSettingsSliderRow = ({
  label,
  value,
  onValueChange,
  testID,
  format,
}: {
  label: string;
  value: number;
  onValueChange?: (nextValue: number) => void;
  testID?: string;
  format?: (value: number) => string;
}) => {
  const targetTestId = testID ?? `settings-slider-${label}`;
  return (
    <View>
      <Text>{label}</Text>
      <Text testID={targetTestId}>{format ? format(value) : String(value)}</Text>
      <Pressable testID={`${targetTestId}__change`} onPress={() => onValueChange?.(value + 1)} />
    </View>
  );
};

export const mockOptionPickerModal = ({
  visible,
  title,
  options,
  selectedValue,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Array<{ label: string; value: string | number }>;
  selectedValue?: string | number;
  onSelect?: (value: string | number) => void;
  onClose?: () => void;
}) =>
  visible ? (
    <View testID={`picker-${title}`}>
      <Text>{title}</Text>
      {selectedValue !== undefined ? <Text>{String(selectedValue)}</Text> : null}
      {options.map((option) => (
        <Pressable
          key={String(option.value)}
          testID={`picker-option-${title}-${String(option.value)}`}
          onPress={() => onSelect?.(option.value)}
        >
          <Text>{option.label}</Text>
        </Pressable>
      ))}
      <Pressable testID={`picker-close-${title}`} onPress={onClose}>
        <Text>close</Text>
      </Pressable>
    </View>
  ) : null;

export const mockSeparator = () => <View />;

export const mockTextField = ({ children }: { children?: React.ReactNode }) => (
  <View>{children}</View>
);

export const mockInput = ({
  testID,
  value,
  placeholder,
  onChangeText,
}: {
  testID?: string;
  value?: string;
  placeholder?: string;
  onChangeText?: (value: string) => void;
}) => (
  <TextInput testID={testID} value={value} placeholder={placeholder} onChangeText={onChangeText} />
);

export const mockSimpleSlider = ({
  value,
  onValueChange,
  testID,
}: {
  value: number;
  onValueChange?: (value: number) => void;
  testID?: string;
}) => (
  <Pressable testID={testID ?? "simple-slider"} onPress={() => onValueChange?.(value + 1)}>
    <Text>{String(value)}</Text>
  </Pressable>
);

export const mockButton = Object.assign(
  ({
    children,
    onPress,
    testID,
    isDisabled,
    accessibilityLabel,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    testID?: string;
    isDisabled?: boolean;
    accessibilityLabel?: string;
  }) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={isDisabled}
      onPress={isDisabled ? undefined : onPress}
    >
      {children}
    </Pressable>
  ),
  {
    Label: ({ children }: { children?: React.ReactNode }) => <Text>{children}</Text>,
  },
);

export const mockCard = Object.assign(
  ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
  {
    Body: ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
  },
);

export const mockPressableFeedback = Object.assign(
  ({
    children,
    onPress,
    testID,
    accessibilityLabel,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    testID?: string;
    accessibilityLabel?: string;
  }) => (
    <Pressable testID={testID ?? accessibilityLabel} onPress={onPress}>
      {children}
    </Pressable>
  ),
  {
    Highlight: () => null,
  },
);

export const mockSwitch = ({
  testID,
  isSelected,
  onSelectedChange,
}: {
  testID?: string;
  isSelected?: boolean;
  onSelectedChange?: (nextValue: boolean) => void;
}) => (
  <Pressable testID={testID ?? "mock-switch"} onPress={() => onSelectedChange?.(!isSelected)}>
    <Text>{isSelected ? "on" : "off"}</Text>
  </Pressable>
);

export const mockAccordion = Object.assign(
  ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
  {
    Item: ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
    Trigger: ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
    Content: ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
    Indicator: () => <View />,
  },
);

function readTextContent(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(readTextContent).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return readTextContent(node.props.children);
  }
  return "";
}

export const mockChip = Object.assign(
  ({
    children,
    onPress,
    testID,
  }: {
    children?: React.ReactNode;
    onPress?: () => void;
    testID?: string;
  }) => (
    <Pressable testID={testID ?? `chip-${readTextContent(children)}`} onPress={onPress}>
      {children}
    </Pressable>
  ),
  {
    Label: ({ children }: { children?: React.ReactNode }) => <Text>{children}</Text>,
  },
);

export const mockDialog = Object.assign(
  ({ children, isOpen }: { children?: React.ReactNode; isOpen?: boolean }) =>
    isOpen ? <View testID="dialog-root">{children}</View> : null,
  {
    Portal: ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
    Overlay: () => <View testID="dialog-overlay" />,
    Content: ({ children }: { children?: React.ReactNode }) => <View>{children}</View>,
    Title: ({ children }: { children?: React.ReactNode }) => <Text>{children}</Text>,
    Description: ({ children }: { children?: React.ReactNode }) => <Text>{children}</Text>,
  },
);

export function mockUseI18n() {
  return {
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  };
}

const defaultResponsiveLayout = {
  contentPaddingTop: 0,
  horizontalPadding: 0,
  isLandscapeTablet: false,
};

const responsiveLayoutState = { ...defaultResponsiveLayout };

export function setMockResponsiveLayout(next: Partial<typeof defaultResponsiveLayout>) {
  Object.assign(responsiveLayoutState, next);
}

export function resetMockResponsiveLayout() {
  Object.assign(responsiveLayoutState, defaultResponsiveLayout);
}

export function mockResponsiveLayout() {
  return { ...responsiveLayoutState };
}

export function mockSafeAreaInsets() {
  return { top: 0, bottom: 0, left: 0, right: 0 };
}

export function mockHaptics() {
  return {
    selection: jest.fn(),
    impact: jest.fn(),
    notify: jest.fn(),
  };
}
