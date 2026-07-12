import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text } from "react-native";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import {
  BottomSheet,
  Button,
  Card,
  Input,
  RadioGroup,
  Separator,
  Switch,
  TextField,
  useThemeColor,
} from "heroui-native";
import { Ionicons } from "@expo/vector-icons";
import { useI18n } from "../../i18n/useI18n";
import { useSettingsStore } from "../../stores/app/useSettingsStore";
import { useFileGroupStore } from "../../stores/files/useFileGroupStore";
import type { FileGroup } from "../../lib/fits/types";
import type {
  FolderLikeImportOptions,
  ImportDestinationMode,
} from "../../hooks/files/useFileManager";
import { FolderPickerSheet } from "./FolderPickerSheet";

interface FolderZipImportOptionsSheetProps {
  visible: boolean;
  kind: "folder" | "zip";
  isLandscape: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (options: FolderLikeImportOptions) => void;
}

function isDestinationMode(value: string): value is ImportDestinationMode {
  return value === "root" || value === "existing" || value === "new";
}

function formatGroupLabel(group: FileGroup | undefined, fallback: string): string {
  if (!group) return fallback;
  const trimmed = group.name.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

export function FolderZipImportOptionsSheet({
  visible,
  kind,
  isLandscape,
  onOpenChange,
  onConfirm,
}: FolderZipImportOptionsSheetProps) {
  const { t } = useI18n();
  const [mutedColor, successColor] = useThemeColor(["muted", "success"]);

  const defaultDestinationMode = useSettingsStore((s) => s.importDestinationMode);
  const defaultDestinationGroupId = useSettingsStore((s) => s.importDestinationGroupId);
  const defaultPreserveStructure = useSettingsStore((s) => s.importPreserveStructure);

  const groups = useFileGroupStore((s) => s.groups);

  const [destinationMode, setDestinationMode] = useState<ImportDestinationMode>("new");
  const [destinationGroupId, setDestinationGroupId] = useState<string | null>(null);
  const [preserveStructure, setPreserveStructure] = useState(true);
  const [newFolderName, setNewFolderName] = useState("");
  const [showFolderPicker, setShowFolderPicker] = useState(false);

  const selectedGroup = useMemo(
    () => (destinationGroupId ? groups.find((g) => g.id === destinationGroupId) : undefined),
    [destinationGroupId, groups],
  );

  useEffect(() => {
    if (!visible) return;

    const normalizedMode = isDestinationMode(defaultDestinationMode)
      ? defaultDestinationMode
      : "new";
    const hasGroup =
      normalizedMode === "existing" &&
      typeof defaultDestinationGroupId === "string" &&
      defaultDestinationGroupId.length > 0 &&
      Boolean(useFileGroupStore.getState().getGroupById(defaultDestinationGroupId));
    const safeMode = normalizedMode === "existing" && !hasGroup ? "root" : normalizedMode;
    const safeGroupId = safeMode === "existing" ? (defaultDestinationGroupId ?? null) : null;

    setDestinationMode(safeMode);
    setDestinationGroupId(typeof safeGroupId === "string" ? safeGroupId : null);
    setPreserveStructure(Boolean(defaultPreserveStructure) && safeMode !== "root");
    setNewFolderName("");
  }, [defaultDestinationGroupId, defaultDestinationMode, defaultPreserveStructure, visible]);

  const handleDestinationChange = useCallback((value: string) => {
    if (!isDestinationMode(value)) return;
    setDestinationMode(value);
    if (value === "root") {
      setPreserveStructure(false);
    }
  }, []);

  const canConfirm = destinationMode !== "existing" || Boolean(destinationGroupId);

  const title = kind === "folder" ? t("files.importFolder") : t("files.importZip");

  const handleConfirm = useCallback(() => {
    if (!canConfirm) return;
    const effectivePreserve = destinationMode === "root" ? false : preserveStructure;
    onConfirm({
      destinationMode,
      destinationGroupId: destinationMode === "existing" ? destinationGroupId : null,
      newFolderName: destinationMode === "new" ? newFolderName.trim() || undefined : undefined,
      preserveStructure: effectivePreserve,
    });
    onOpenChange(false);
  }, [
    canConfirm,
    destinationGroupId,
    destinationMode,
    newFolderName,
    onConfirm,
    onOpenChange,
    preserveStructure,
  ]);

  return (
    <>
      <BottomSheet isOpen={visible} onOpenChange={onOpenChange}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content
            snapPoints={[isLandscape ? "70%" : "76%"]}
            enableOverDrag={false}
            enableDynamicSizing={false}
            keyboardBehavior="interactive"
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
            contentContainerClassName="h-full px-0"
          >
            <View className="px-5 py-3">
              <BottomSheet.Title>{title}</BottomSheet.Title>
              <Text className="text-xs text-muted mt-1">{t("files.importPlacementHint")}</Text>
            </View>

            <Separator />

            <BottomSheetScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View className="px-5 py-3 gap-3">
                <Text className="text-xs font-semibold text-foreground">
                  {t("files.importDestination")}
                </Text>

                <RadioGroup
                  value={destinationMode}
                  onValueChange={handleDestinationChange}
                  className="gap-2"
                >
                  <RadioGroup.Item value="root">
                    {({ isSelected }) => (
                      <Card
                        testID="e2e-action-tabs__index-import-placement-dest-root"
                        variant="secondary"
                        className={isSelected ? "border border-success" : ""}
                      >
                        <Card.Body className="p-3 flex-row items-center justify-between">
                          <View className="flex-row items-center gap-3 flex-1">
                            <Ionicons
                              name="home-outline"
                              size={18}
                              color={isSelected ? successColor : mutedColor}
                            />
                            <View className="flex-1">
                              <Text className="text-sm font-semibold text-foreground">
                                {t("files.importDestinationRoot")}
                              </Text>
                              <Text className="text-[10px] text-muted">
                                {t("files.importDestinationRootHint")}
                              </Text>
                            </View>
                          </View>
                          {isSelected && (
                            <Ionicons name="checkmark-circle" size={20} color={successColor} />
                          )}
                        </Card.Body>
                      </Card>
                    )}
                  </RadioGroup.Item>

                  <RadioGroup.Item value="existing">
                    {({ isSelected }) => (
                      <Card
                        testID="e2e-action-tabs__index-import-placement-dest-existing"
                        variant="secondary"
                        className={isSelected ? "border border-success" : ""}
                      >
                        <Card.Body className="p-3 gap-2">
                          <View className="flex-row items-center justify-between gap-3">
                            <View className="flex-row items-center gap-3 flex-1">
                              <Ionicons
                                name="folder-open-outline"
                                size={18}
                                color={isSelected ? successColor : mutedColor}
                              />
                              <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground">
                                  {t("files.importDestinationExisting")}
                                </Text>
                                <Text className="text-[10px] text-muted" numberOfLines={1}>
                                  {formatGroupLabel(
                                    selectedGroup,
                                    t("files.importDestinationChooseFolder"),
                                  )}
                                </Text>
                              </View>
                            </View>
                            <Button
                              testID="e2e-action-tabs__index-import-placement-open-folder-picker"
                              size="sm"
                              variant="ghost"
                              onPress={() => {
                                setDestinationMode("existing");
                                setShowFolderPicker(true);
                              }}
                            >
                              <Button.Label>{t("common.select")}</Button.Label>
                            </Button>
                          </View>
                          {isSelected && (
                            <View className="items-end">
                              <Ionicons name="checkmark-circle" size={20} color={successColor} />
                            </View>
                          )}
                        </Card.Body>
                      </Card>
                    )}
                  </RadioGroup.Item>

                  <RadioGroup.Item value="new">
                    {({ isSelected }) => (
                      <Card
                        testID="e2e-action-tabs__index-import-placement-dest-new"
                        variant="secondary"
                        className={isSelected ? "border border-success" : ""}
                      >
                        <Card.Body className="p-3 gap-2">
                          <View className="flex-row items-center justify-between gap-3">
                            <View className="flex-row items-center gap-3 flex-1">
                              <Ionicons
                                name="add-circle-outline"
                                size={18}
                                color={isSelected ? successColor : mutedColor}
                              />
                              <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground">
                                  {t("files.importDestinationNew")}
                                </Text>
                                <Text className="text-[10px] text-muted">
                                  {t("files.importDestinationNewHint")}
                                </Text>
                              </View>
                            </View>
                            {isSelected && (
                              <Ionicons name="checkmark-circle" size={20} color={successColor} />
                            )}
                          </View>

                          <TextField>
                            <Input
                              testID="e2e-action-tabs__index-import-placement-new-folder-name"
                              value={newFolderName}
                              onChangeText={setNewFolderName}
                              placeholder={t("files.importDestinationNewPlaceholder")}
                              autoCorrect={false}
                              autoCapitalize="none"
                              isDisabled={!isSelected}
                            />
                          </TextField>
                          <Text className="text-[10px] text-muted">
                            {t("files.importDestinationNewOptional")}
                          </Text>
                        </Card.Body>
                      </Card>
                    )}
                  </RadioGroup.Item>
                </RadioGroup>

                <Separator />

                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-xs font-semibold text-foreground">
                      {t("files.importPreserveStructure")}
                    </Text>
                    <Text className="text-[10px] text-muted">
                      {t("files.importPreserveStructureHint")}
                    </Text>
                  </View>
                  <Switch
                    testID="e2e-action-tabs__index-import-placement-toggle-preserve-structure"
                    isSelected={preserveStructure}
                    onSelectedChange={setPreserveStructure}
                    isDisabled={destinationMode === "root"}
                  >
                    <Switch.Thumb />
                  </Switch>
                </View>
              </View>
            </BottomSheetScrollView>

            <Separator />
            <View className="px-5 py-3 flex-row gap-2">
              <Button
                testID="e2e-action-tabs__index-import-placement-cancel"
                variant="outline"
                className="flex-1"
                onPress={() => onOpenChange(false)}
              >
                <Button.Label>{t("common.cancel")}</Button.Label>
              </Button>
              <Button
                testID="e2e-action-tabs__index-import-placement-confirm"
                variant="primary"
                className="flex-1"
                isDisabled={!canConfirm}
                onPress={handleConfirm}
              >
                <Button.Label>{t("files.importStart")}</Button.Label>
              </Button>
            </View>
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>

      <FolderPickerSheet
        visible={showFolderPicker}
        onClose={() => setShowFolderPicker(false)}
        title={t("files.importDestinationChooseFolder")}
        actionLabel={t("common.select")}
        onSelect={(groupId) => {
          setDestinationMode("existing");
          setDestinationGroupId(groupId);
          setShowFolderPicker(false);
        }}
      />
    </>
  );
}
