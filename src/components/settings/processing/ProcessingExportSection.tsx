import { Separator } from "heroui-native";
import { useShallow } from "zustand/react/shallow";
import { useI18n } from "../../../i18n/useI18n";
import { useHapticFeedback } from "../../../hooks/common/useHapticFeedback";
import { useSettingsStore } from "../../../stores/app/useSettingsStore";
import { SettingsSection } from "../SettingsSection";
import { SettingsRow } from "../../common/SettingsRow";
import { SettingsSliderRow } from "../../common/SettingsSliderRow";
import { SettingsToggleRow } from "../../common/SettingsToggleRow";
import { OptionPickerModal } from "../../common/OptionPickerModal";
import { useSettingsPicker } from "../../../hooks/common/useSettingsPicker";
import type { ExportFormat } from "../../../lib/fits/types";

const EXPORT_FORMAT_OPTIONS: Array<{ label: string; value: ExportFormat }> = [
  { label: "PNG", value: "png" },
  { label: "JPEG", value: "jpeg" },
  { label: "WebP", value: "webp" },
  { label: "TIFF", value: "tiff" },
  { label: "BMP", value: "bmp" },
  { label: "FITS", value: "fits" },
];
const CONVERTER_FORMAT_OPTIONS: Array<{ label: string; value: ExportFormat }> = [
  ...EXPORT_FORMAT_OPTIONS,
  { label: "XISF", value: "xisf" },
  { label: "SER", value: "ser" },
];
const BATCH_NAMING_VALUES = ["original", "prefix", "suffix", "sequence"] as const;
const BATCH_NAMING_I18N: Record<string, string> = {
  original: "settings.namingOriginal",
  prefix: "settings.namingPrefix",
  suffix: "settings.namingSuffix",
  sequence: "settings.namingSequence",
};

export function ProcessingExportSection() {
  const { t } = useI18n();
  const haptics = useHapticFeedback();
  const { activePicker, openPicker, closePicker } = useSettingsPicker();

  const {
    defaultExportFormat,
    defaultExportQuality,
    includeAnnotationsByDefault,
    setDefaultExportFormat,
    setDefaultExportQuality,
    setIncludeAnnotationsByDefault,
    defaultConverterFormat,
    defaultConverterQuality,
    batchNamingRule,
    setDefaultConverterFormat,
    setDefaultConverterQuality,
    setBatchNamingRule,
    resetSection,
  } = useSettingsStore(
    useShallow((s) => ({
      defaultExportFormat: s.defaultExportFormat,
      defaultExportQuality: s.defaultExportQuality,
      includeAnnotationsByDefault: s.includeAnnotationsByDefault,
      setDefaultExportFormat: s.setDefaultExportFormat,
      setDefaultExportQuality: s.setDefaultExportQuality,
      setIncludeAnnotationsByDefault: s.setIncludeAnnotationsByDefault,
      defaultConverterFormat: s.defaultConverterFormat,
      defaultConverterQuality: s.defaultConverterQuality,
      batchNamingRule: s.batchNamingRule,
      setDefaultConverterFormat: s.setDefaultConverterFormat,
      setDefaultConverterQuality: s.setDefaultConverterQuality,
      setBatchNamingRule: s.setBatchNamingRule,
      resetSection: s.resetSection,
    })),
  );

  const batchNamingLabel = (value: (typeof BATCH_NAMING_VALUES)[number]) =>
    t(BATCH_NAMING_I18N[value] ?? value);

  const batchNamingOptions = BATCH_NAMING_VALUES.map((value) => ({
    label: batchNamingLabel(value),
    value,
  }));

  return (
    <>
      {/* Export Defaults */}
      <SettingsSection
        title={t("settings.export")}
        onReset={() => {
          haptics.selection();
          resetSection("export");
        }}
      >
        <SettingsRow
          testID="e2e-action-settings__processing-open-export-format"
          icon="download-outline"
          label={t("settings.defaultExportFormat")}
          value={defaultExportFormat.toUpperCase()}
          onPress={() => openPicker("exportFormat")}
        />
        <Separator />
        <SettingsSliderRow
          icon="options-outline"
          label={t("settings.defaultExportQuality")}
          value={defaultExportQuality}
          format={(v) => `${v}%`}
          min={10}
          max={100}
          step={5}
          onValueChange={setDefaultExportQuality}
        />
        <Separator />
        <SettingsToggleRow
          icon="pricetag-outline"
          label={t("settings.includeAnnotationsByDefault")}
          isSelected={includeAnnotationsByDefault}
          onSelectedChange={setIncludeAnnotationsByDefault}
        />
      </SettingsSection>

      {/* Converter Defaults */}
      <SettingsSection
        title={t("settings.converterDefaults")}
        onReset={() => {
          haptics.selection();
          resetSection("converter");
        }}
      >
        <SettingsRow
          testID="e2e-action-settings__processing-open-converter-format"
          icon="image-outline"
          label={t("settings.defaultConverterFormat")}
          value={defaultConverterFormat.toUpperCase()}
          onPress={() => openPicker("converterFormat")}
        />
        <Separator />
        <SettingsSliderRow
          icon="options-outline"
          label={t("settings.defaultConverterQuality")}
          value={defaultConverterQuality}
          format={(v) => `${v}%`}
          min={10}
          max={100}
          step={5}
          onValueChange={setDefaultConverterQuality}
        />
        <Separator />
        <SettingsRow
          testID="e2e-action-settings__processing-open-batch-naming"
          icon="text-outline"
          label={t("settings.batchNamingRule")}
          value={batchNamingLabel(batchNamingRule)}
          onPress={() => openPicker("batchNamingRule")}
        />
      </SettingsSection>

      <OptionPickerModal
        visible={activePicker === "exportFormat"}
        title={t("settings.defaultExportFormat")}
        options={EXPORT_FORMAT_OPTIONS}
        selectedValue={defaultExportFormat}
        onSelect={setDefaultExportFormat}
        onClose={closePicker}
      />
      <OptionPickerModal
        visible={activePicker === "converterFormat"}
        title={t("settings.defaultConverterFormat")}
        options={CONVERTER_FORMAT_OPTIONS}
        selectedValue={defaultConverterFormat}
        onSelect={setDefaultConverterFormat}
        onClose={closePicker}
      />
      <OptionPickerModal
        visible={activePicker === "batchNamingRule"}
        title={t("settings.batchNamingRule")}
        options={batchNamingOptions}
        selectedValue={batchNamingRule}
        onSelect={setBatchNamingRule}
        onClose={closePicker}
      />
    </>
  );
}
