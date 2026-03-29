## Context

当前“观测计划”的提醒字段（`reminderMinutes`）主要通过系统日历事件的 `alarms` 生效：当计划成功同步到系统日历（存在 `calendarEventId`）时，提醒可以依赖日历闹钟触发。

但在以下常见场景里，提醒会失效或变得不透明：

- 用户关闭 `calendarSyncEnabled`（不使用系统日历同步）。
- 用户拒绝日历权限，或设备/平台不支持日历 API，导致计划只能“本地保存”。
- 计划编辑器仍允许设置提醒，计划卡片也会展示提醒图标，但实际不会触发任何提醒，容易造成误解与漏拍。

项目已经在 `useAutoBackup`、`useVideoProcessing` 等场景使用 `expo-notifications` 进行本地通知调度，因此可以在不引入新依赖的前提下，为“未同步日历的计划”补齐可靠提醒能力。

## Goals / Non-Goals

**Goals:**

- 为未同步到系统日历（`calendarEventId` 为空）的 `planned` 计划提供本地通知提醒，按 `startDate - reminderMinutes` 触发。
- 在计划创建/更新/删除、以及同步/取消同步日历等生命周期变更时，保持提醒调度一致（更新、取消、去重）。
- 提醒调度为 best-effort：权限拒绝或 API 不可用时不阻塞保存计划，并给出明确的用户可见提示。
- 兼容历史数据与备份恢复：升级后能为已有未来计划补齐提醒，并清理不再适用的提醒关联信息。

**Non-Goals:**

- 不做“重复计划/recurrence”、智能排期、天气/天象驱动的自动调整。
- 不引入服务端推送或远程通知；仅使用本地通知。
- 不在本次加入复杂的通知交互（例如通知按钮直接“开始会话/顺延”等）；先确保提醒可靠与不重复。

## Decisions

### 1. 在 `ObservationPlan` 上持久化保存本地提醒关联 ID（可选字段）

- Decision: 为 `ObservationPlan` 增加一个可选字段（例如 `reminderNotificationId?: string`），用于保存 `Notifications.scheduleNotificationAsync` 返回的 ID，便于后续更新/取消。
- Rationale: 取消/更新提醒需要稳定的引用。将 ID 跟随计划存储最直观，且对备份/恢复友好（恢复后仍可做 reconcile）。
- Alternative considered: 单独维护 `planId -> notificationId` 的映射 store；被拒绝，因为会引入额外持久化实体与一致性问题（计划删除、批量操作、恢复等都需要双写）。

### 2. 以“是否存在 `calendarEventId`”作为去重开关：只为未链接日历的计划调度本地提醒

- Decision: 仅当 `calendarEventId` 为空时调度本地提醒；一旦计划成功链接日历（设置 `calendarEventId`），必须取消本地提醒，避免重复触发。
- Rationale: 计划已有“日历闹钟”路径，双通道提醒会造成噪音与困扰。以 `calendarEventId` 作为单一 truthy 信号最简单、可测试。
- Alternative considered: 引入新的设置项允许“双提醒”；暂不做，先保证默认行为清晰一致。

### 3. 提醒调度逻辑集中封装为独立模块，并在关键写路径 + 启动 reconcile 两处触发

- Decision:
  - 新增一个集中封装模块（例如 `src/lib/notifications/planReminders.ts`），提供：
    - `schedulePlanReminderIfNeeded(plan)`（返回通知 ID 或 null）
    - `cancelPlanReminderIfNeeded(plan)`
    - `reconcilePlanReminders(plans)`（对一组计划做幂等修复）
  - 在 `useCalendar` 的计划写路径中调用（创建、更新、删除、sync/unsync、批量 sync/unsync）。
  - 在应用启动后（zustand persist hydration 完成）做一次全量 reconcile，补齐升级/恢复后的缺失提醒并清理不再适用的提醒。
- Rationale: 单纯依赖页面级 effect 很容易因为“写入 notificationId 导致 plans 变化”而引发循环；把逻辑放在“明确的副作用入口”更可控，同时用一次性 reconcile 覆盖非交互写入（恢复、迁移）。
- Alternative considered: 仅在页面层 watch `plans` 并自动 reconcile；被拒绝，因为容易反复触发、难以避免循环、且在用户不打开 `Sessions` 页时可能不会运行。

### 4. 权限策略：按需请求通知权限，失败不阻塞保存

- Decision:
  - 仅当计划满足“需要本地提醒”的条件（未同步日历且 `reminderMinutes > 0`）时，才尝试请求/检查通知权限并调度。
  - 权限拒绝或 API 不可用时：仍保存计划，但提示用户“提醒不可用”，并确保不写入 `reminderNotificationId`。
- Rationale: 避免无意义的权限弹窗；同时保持计划保存操作的可靠性（不因通知能力缺失而失败）。
- Alternative considered: 在设置页提前强制申请权限；暂不做，减少打断与耦合。

### 5. 设置页中默认提醒入口的语义调整

- Decision: 调整 `src/app/settings/observation.tsx` 中“默认提醒”的可见性，使其不再仅由 `calendarSyncEnabled` 决定。
- Rationale: 计划编辑器会使用 `defaultReminderMinutes` 作为默认值，即使用户不启用日历同步也会看到“提醒”选项；设置页隐藏默认值会造成困惑。
- Alternative considered: 继续隐藏，要求用户逐条设置；被拒绝，因为会降低“计划”工作流的效率与一致性。

## Risks / Trade-offs

- [Risk] 通知 API 在 Web 或部分设备不可用，或权限被拒绝导致提醒无法调度  
  → Mitigation: 动态 import + try/catch；失败只影响提醒，不影响计划保存；提供明确提示。

- [Risk] 提醒调度/取消存在遗漏，导致重复通知或“幽灵通知”  
  → Mitigation: 将取消逻辑与写路径绑定；在应用启动后做一次 reconcile 清理；对批量操作统一走相同 helper。

- [Risk] 计划时间基于 ISO 时间（UTC）存储，本地显示与触发时间存在时区/DST 认知差  
  → Mitigation: 触发时间以 `Date(plan.startDate)` 的绝对时间为准，并在通知内容中展示本地时间文本以降低误解。

- [Trade-off] 在 `ObservationPlan` 中存储通知 ID 会把“平台侧标识”带入业务数据  
  → Mitigation: 字段保持可选并仅用于调度；恢复后允许重新 reconcile 覆盖。

## Migration Plan

1. 为 `ObservationPlan` 增加可选字段（例如 `reminderNotificationId?: string`），并在 `useSessionStore` 的 `migratePlan` 中保持兼容（无该字段时默认为 `undefined`）。
2. 新增提醒调度模块（`planReminders.ts`），封装 eligibility、权限处理、schedule/cancel/reconcile。
3. 在 `useCalendar` 的计划写路径中接入提醒调度：
   - create/update/delete
   - sync/unsync + batch sync/unsync
4. 在 `src/app/_layout.tsx` 中新增 provider/hook，在 session store hydration 后运行一次 reconcile。
5. 调整设置页默认提醒入口可见性，并补齐 i18n 提示文案（通知权限/不可用提示）。
6. 补齐 Jest 单测（提醒 eligibility、写路径调用、权限降级），运行 `pnpm typecheck && pnpm lint && pnpm test`。

## Open Questions

- 是否需要一个显式的“计划本地提醒开关”，允许用户在不关闭系统通知权限的情况下禁用计划提醒？
- 通知内容是否需要深链到“Plans 视图并定位到对应计划”，还是先跳转到 `Sessions` 页即可？
- 当用户关闭 `calendarSyncEnabled` 但仍存在历史 `calendarEventId` 时，是否保持“以 `calendarEventId` 去重”策略不变（不调度本地提醒），还是提供一键“解除所有日历链接并切换为本地提醒”的维护动作？

