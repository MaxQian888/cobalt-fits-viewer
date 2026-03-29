## Why

当前观测计划支持设置提醒时间，但提醒实际依赖“同步到系统日历”的事件闹钟：当用户关闭日历同步、或日历权限被拒绝/设备不支持时，计划提醒会变成无效的“摆设”，容易导致错过当晚计划与后续维护（顺延、取消、转会话）。

需要为“未同步到日历的计划”补齐可靠提醒能力，并让提醒行为在 UI 上更透明，形成完整的计划闭环。

## What Changes

- 为**未同步到系统日历**（`calendarEventId` 为空）的观测计划提供**应用内本地通知提醒**（Expo Notifications），依据 `startDate - reminderMinutes` 触发提醒。
- 在计划**创建/更新/删除/状态变更**、以及计划**同步/取消同步日历**时，自动**调度/更新/取消**对应的本地通知，避免重复提醒与脏数据。
- 优化提醒相关交互与可理解性：
  - 当计划未同步日历时，提醒也能生效（使用应用内通知），不再“选了也没用”。
  - 当通知权限不可用时，提供明确提示，并允许用户继续保存计划（提醒降级为不可用状态）。
- 在“观测设置”中调整默认提醒的可见性，使其不再仅依赖“日历同步开关”，保证计划编辑器默认值可配置且语义一致。

## Capabilities

### New Capabilities

- `observation-plan-reminders`: 为观测计划提供应用内本地通知提醒能力，并定义与日历同步并存时的去重规则、更新/取消策略与权限降级行为。

### Modified Capabilities

<!-- None -->

## Impact

- Affected code (expected):
  - `src/lib/fits/types.ts`（为计划持久化保存本地通知关联信息，可能为可选字段）
  - `src/stores/observation/useSessionStore.ts`（计划迁移/归一化逻辑，确保持久化兼容）
  - `src/hooks/sessions/useCalendar.ts`（计划创建/更新/删除/同步流程中触发提醒调度）
  - `src/components/sessions/PlanObservationSheet.tsx`（提醒交互提示与保存反馈）
  - `src/app/settings/observation.tsx`（默认提醒配置入口调整）
  - 新增 `src/lib/notifications/planReminders.ts` 或 `src/hooks/sessions/usePlanReminders.ts`（提醒调度、取消、权限处理的集中封装）
  - Jest tests（覆盖提醒调度/取消、权限拒绝、计划状态变化等边界）
- Dependencies/systems:
  - `expo-notifications`（已在项目中使用，需复用并补齐计划场景）
  - 计划与日历集成链路（需要确保“日历提醒”与“本地提醒”不重复触发）

