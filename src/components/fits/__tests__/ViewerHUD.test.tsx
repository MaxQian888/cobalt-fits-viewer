import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { ViewerHUD } from "../ViewerHUD";

describe("ViewerHUD", () => {
  const baseProps = {
    visible: true,
    top: 0,
    left: 0,
    zoomPercent: 150,
    stretchLabel: "Linear",
    colormapLabel: "Grayscale",
    hduLabel: "HDU 1",
    frameLabel: "Frame 1/10",
    wcsStatusLabel: "Header WCS",
    showGrid: false,
    showCrosshair: false,
    showPixelInfo: true,
    showMinimap: false,
    onToggleGrid: jest.fn(),
    onToggleCrosshair: jest.fn(),
    onTogglePixelInfo: jest.fn(),
    onToggleMinimap: jest.fn(),
    onToggleHud: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders key labels when visible", () => {
    const { getByText } = render(<ViewerHUD {...baseProps} />);
    expect(getByText("150%")).toBeTruthy();
    expect(getByText(/Linear/)).toBeTruthy();
    expect(getByText(/Grayscale/)).toBeTruthy();
    expect(getByText(/HDU 1/)).toBeTruthy();
    expect(getByText(/Frame 1\/10/)).toBeTruthy();
    expect(getByText(/Header WCS/)).toBeTruthy();
  });

  it("does not render when visible=false", () => {
    const { queryByText } = render(<ViewerHUD {...baseProps} visible={false} />);
    expect(queryByText("150%")).toBeNull();
  });

  it("wires overlay toggles", () => {
    const { getByTestId } = render(<ViewerHUD {...baseProps} />);
    fireEvent.press(getByTestId("e2e-action-viewer-hud-toggle-grid"));
    expect(baseProps.onToggleGrid).toHaveBeenCalledTimes(1);

    fireEvent.press(getByTestId("e2e-action-viewer-hud-toggle-crosshair"));
    expect(baseProps.onToggleCrosshair).toHaveBeenCalledTimes(1);

    fireEvent.press(getByTestId("e2e-action-viewer-hud-toggle-pixel"));
    expect(baseProps.onTogglePixelInfo).toHaveBeenCalledTimes(1);

    fireEvent.press(getByTestId("e2e-action-viewer-hud-toggle-minimap"));
    expect(baseProps.onToggleMinimap).toHaveBeenCalledTimes(1);
  });

  it("calls onToggleHud from the hide button", () => {
    const { getByTestId } = render(<ViewerHUD {...baseProps} />);
    fireEvent.press(getByTestId("e2e-action-viewer-hud-hide"));
    expect(baseProps.onToggleHud).toHaveBeenCalledTimes(1);
  });

  it("reflects overlay state via icon variants", () => {
    const { getByText, queryByText } = render(
      <ViewerHUD {...baseProps} showGrid={true} showCrosshair={true} showMinimap={true} />,
    );

    expect(getByText("grid")).toBeTruthy();
    expect(queryByText("grid-outline")).toBeNull();

    expect(getByText("add")).toBeTruthy();
    expect(queryByText("add-outline")).toBeNull();

    expect(getByText("map")).toBeTruthy();
    expect(queryByText("map-outline")).toBeNull();
  });
});
