import React from "react";
import { render, screen } from "@testing-library/react-native";
import { ObservationTimeline } from "../ObservationTimeline";
import type { FitsMetadata } from "../../../lib/fits/types";

jest.mock("../../../i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) =>
      (
        ({
          "common.unknown": "Mystery",
        }) as Record<string, string>
      )[key] ?? key,
  }),
}));

jest.mock("@expo/vector-icons", () => {
  const React = require("react");
  return {
    Ionicons: () => React.createElement("icon"),
  };
});

jest.mock("heroui-native", () => {
  const React = require("react");
  const { Pressable, Text } = require("react-native");
  const Chip = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Pressable, { testID: "chip" }, children);
  Chip.Label = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(Text, null, children);
  return {
    Chip,
    useThemeColor: () => "#6b7280",
  };
});

function makeFile(overrides: Partial<FitsMetadata> = {}): FitsMetadata {
  const hasDateObs = Object.prototype.hasOwnProperty.call(overrides, "dateObs");
  const hasFilter = Object.prototype.hasOwnProperty.call(overrides, "filter");
  return {
    id: overrides.id ?? "fits-1",
    filename: overrides.filename ?? "M42_001.fits",
    filepath: overrides.filepath ?? "file:///M42_001.fits",
    fileSize: overrides.fileSize ?? 1024,
    importDate: overrides.importDate ?? 1_700_000_000_000,
    frameType: overrides.frameType ?? "light",
    isFavorite: overrides.isFavorite ?? false,
    tags: overrides.tags ?? [],
    albumIds: overrides.albumIds ?? [],
    sourceType: overrides.sourceType ?? "fits",
    sourceFormat: overrides.sourceFormat ?? "fits",
    mediaKind: overrides.mediaKind ?? "image",
    targetId: overrides.targetId ?? "target-1",
    object: overrides.object ?? "M42",
    filter: hasFilter ? overrides.filter : "Ha",
    exptime: overrides.exptime ?? 300,
    dateObs: hasDateObs ? overrides.dateObs : "2025-01-02T12:00:00",
  };
}

describe("ObservationTimeline", () => {
  it("returns null for empty input", () => {
    render(<ObservationTimeline files={[]} />);
    expect(screen.queryByTestId("e2e-section-target__param_id-observation-history")).toBeNull();
  });

  it("groups by day with descending order and aggregates exposure/filter counts", () => {
    render(
      <ObservationTimeline
        grouping="day"
        files={[
          makeFile({ id: "f1", dateObs: "2025-01-01T12:00:00", exptime: 60, filter: "OIII" }),
          makeFile({ id: "f2", dateObs: "2025-01-02T12:00:00", exptime: 300, filter: "Ha" }),
          makeFile({ id: "f3", dateObs: "2025-01-02T18:00:00", exptime: 120, filter: "Ha" }),
        ]}
      />,
    );

    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-title"),
    ).toHaveTextContent("targets.observationHistory");
    expect(screen.getByText("Ha×2")).toBeTruthy();
    expect(screen.getByText("OIII×1")).toBeTruthy();
    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-exposure-0"),
    ).toHaveTextContent("7m");
    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-exposure-1"),
    ).toHaveTextContent("1m");

    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-date-0"),
    ).toHaveTextContent("2025-01-02");
    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-date-1"),
    ).toHaveTextContent("2025-01-01");
  });

  it("groups by week", () => {
    render(
      <ObservationTimeline
        grouping="week"
        files={[
          makeFile({ id: "f1", dateObs: "2025-01-02T12:00:00" }),
          makeFile({ id: "f2", dateObs: "2025-01-10T12:00:00" }),
        ]}
      />,
    );

    expect(screen.getByText("2025-W02")).toBeTruthy();
    expect(screen.getByText("2025-W01")).toBeTruthy();
  });

  it("groups by month", () => {
    render(
      <ObservationTimeline
        grouping="month"
        files={[
          makeFile({ id: "f1", dateObs: "2025-01-02T12:00:00" }),
          makeFile({ id: "f2", dateObs: "2025-02-03T12:00:00" }),
        ]}
      />,
    );

    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-date-0"),
    ).toHaveTextContent("2025-02");
    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-date-1"),
    ).toHaveTextContent("2025-01");
  });

  it("maps missing dates and filters through the localized unknown label", () => {
    render(
      <ObservationTimeline
        files={[
          makeFile({ id: "f1", dateObs: undefined, exptime: 40, filter: undefined }),
          makeFile({ id: "f2", dateObs: "not-a-date", exptime: 20, filter: undefined }),
        ]}
      />,
    );

    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-date-0"),
    ).toHaveTextContent("Mystery");
    expect(
      screen.getByTestId("e2e-text-target__param_id-observation-history-count-0"),
    ).toHaveTextContent("2");
    expect(screen.getByText("Mystery×2")).toBeTruthy();
    expect(screen.getByTestId("chip")).toBeTruthy();
  });
});
