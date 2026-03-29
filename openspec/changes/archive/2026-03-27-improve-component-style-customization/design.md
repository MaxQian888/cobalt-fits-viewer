## Context

应用使用 `heroui-native` 作为组件库，并通过 `uniwind`（TailwindCSS for RN/Web）将样式与主题变量（CSS variables）在运行时注入到 React Native / Web。

现状（与本变更直接相关的部分）：

- 外观页 [`src/app/settings/appearance.tsx`](../../../../src/app/settings/appearance.tsx) 提供圆角、边框宽度、禁用透明度等「组件风格」配置入口，以及自定义主题色编辑器。
- 设置持久化与运行时同步由 [`src/stores/app/useSettingsStore.ts`](../../../../src/stores/app/useSettingsStore.ts) 的 `syncThemeToRuntime(...)` 负责：调用 `Uniwind.setTheme()` + `Uniwind.updateCSSVariables()` 应用颜色与布局变量。
- `disabledOpacityPreset` 目前未被同步到运行时：代码中明确注释为规避 Android Fabric 在 opacity 接收字符串时的崩溃（`java.lang.String cannot be cast to java.lang.Double`）。
- `Uniwind.updateCSSVariables()` 在 Web 端对 number 值会自动追加 `px`（适用于长度变量），因此“单位无关”的变量（如 opacity）需要平台差异化处理。
- 自定义主题编辑存在“草稿态 token 预览逻辑残留但未生效”的现象（注释显示预览被关闭），用户体验上难以判断输入是否已应用。

约束：

- 需要同时覆盖 iOS/Android/Web，且不能通过 patch `node_modules` 的方式修改 Uniwind 行为。
- 现有设置存储结构（Zustand persist）应保持兼容；本变更优先做“补齐生效与一致性”，避免引入新依赖或大规模重构。

## Goals / Non-Goals

**Goals:**

- 让禁用透明度预设对 HeroUI 组件禁用态真正生效，并确保跨平台不崩溃、不出现 `px` 单位错误。
- 增强“模式切换/重置样式”的确定性，避免运行时 CSS 变量残留导致的视觉错乱或“重置不彻底”。
- 为自定义主题编辑提供可选的实时预览能力，并提供可靠的回滚（不污染持久化设置）。
- 增加单元测试覆盖关键同步逻辑，减少回归风险。

**Non-Goals:**

- 不引入新的主题系统或替换 HeroUI/Uniwind。
- 不做全量“所见即所得”的全局样式编辑器（例如对每个组件的 padding/字体逐项可视化配置）。
- 不扩展用户输入颜色格式（继续保持 Hex 输入，避免引入颜色空间转换依赖与一致性问题）。

## Decisions

### 1) 在 `syncThemeToRuntime` 中应用 `--opacity-disabled`，并做平台差异化

**Decision:** 将禁用透明度的同步作为“布局/样式变量”的一部分放在 `syncThemeToRuntime(...)` 内应用；iOS/Android 传入 number（unitless），Web 传入 string（unitless）。

**Rationale:**

- iOS/Android：Uniwind Native 侧会把 CSS variable getter 的返回值直接用于 RN style 计算；opacity 必须是 number，否则 Android Fabric 会崩溃。
- Web：Uniwind Web 实现对 number 自动加 `px`，因此 opacity 必须以 string 形式传入（例如 `"0.5"`），避免变成 `"0.5px"`。

**Alternatives considered:**

- 修改 Uniwind Web 的 number 行为（拒绝：需要改/patch `node_modules`，且影响面不可控）。
- 全平台都用 string 并在 RN 侧做解析（拒绝：Uniwind/样式生成路径不保证可控，且已知会触发 Fabric 崩溃）。

### 2) 为“模式切换/重置”引入显式的“基线变量覆盖”，消除运行时残留

**Problem:** `Uniwind.updateCSSVariables()` 只会覆写传入的 key，不会自动删除旧 key。若某个模式（例如 custom）曾经写入了更多变量（background/surface/derived tokens），切换到 preset/accent 后如果不再写这些变量，则旧值会残留。

**Decision:** 在每次 `syncThemeToRuntime(...)` 时，除了应用“当前模式需要的变量”，还要显式覆盖一组“基线变量”（baseline）以保证离开 custom 模式时能回到稳定默认值。

**Implementation sketch:**

- 定义一份 `BASE_THEME_VARIABLES_FULL`（light/dark），覆盖以下范围（最小可行集）：
  - 与 custom 模式会覆写的 base/derived tokens：`--background`, `--foreground`, `--surface`, `--overlay`, `--muted`, `--default`, `--border`, `--separator`, `--segment`, `--field-*`, `--shadow-*` 等。
  - 布局相关：`--radius*`, `--border-width*`（已存在通过 `expandLayoutVariables` 生成）。
  - 禁用透明度：`--opacity-disabled`（本变更新增）。
- `syncThemeToRuntime` 每次先应用 baseline，再应用 mode-specific 覆盖（preset/accent/custom 的计算结果）。

**Trade-off:** baseline 的来源需要稳定。为降低与 `heroui-native` 升级时的漂移风险，baseline 应尽量保持“贴近 HeroUI 默认”，并且只覆盖我们确实可能覆写、且残留会造成问题的变量集合。

**Alternatives considered:**

- 通过访问 Uniwind 内部 store 删除运行时变量（拒绝：非公开 API，Web/Native 实现不同，维护风险高）。
- 让 `getThemeVariables(...)` 始终输出“完整变量集合”（拒绝：需要引入默认值来源与颜色空间处理，且会扩大变更面）。

### 3) 自定义主题编辑的实时预览采用“可选 + 可回滚”，避免污染持久化设置

**Decision:** 在自定义主题编辑区域新增一个可选开关（例如 “Live Preview”）。开启时，用户在输入框内编辑的 draft 值在 debounce 后会应用到运行时（仅预览），但不会写入 `useSettingsStore` 持久化状态；关闭/离开页面时回滚到已保存主题。

**Why this shape:**

- 默认保持现状（按 Confirm 应用并持久化），避免性能风险与行为变化。
- 预览与持久化分离，减少“输入了一半就把全局主题改坏了”的风险。
- 回滚路径统一走 `syncThemeToRuntime(get())`，保证恢复一致。

**Notes:**

- 预览路径必须复用同一套 baseline + mode-specific 变量应用逻辑，避免出现“预览写入了某些变量但回滚没覆盖”的残留问题。
- debounce（现有 300ms）保留，避免每次按键都触发变量更新。

## Risks / Trade-offs

- **[性能]** 频繁 `updateCSSVariables` 可能导致样式刷新抖动 → Mitigation: Live Preview 默认关闭；开启后使用 debounce；尽量只更新必要变量集合。
- **[跨平台差异]** Web 的 number 自动 `px` 与 Native 的类型要求冲突 → Mitigation: 对 unitless 变量（opacity）做 Platform 分支，长度变量继续用 number。
- **[baseline 漂移]** HeroUI 默认变量在升级时变化 → Mitigation: baseline 覆盖范围保持最小；必要时通过脚本从 `heroui-native` 样式源生成 baseline（后续可选）。
- **[回滚一致性]** 预览/回滚若走不同代码路径会引入残留变量 → Mitigation: 预览与正式应用共用同一套“先 baseline、后覆盖”的应用函数。

## Migration Plan

- 无需数据迁移：`disabledOpacityPreset` 已存在于设置中，本变更只是让其在运行时生效。
- 回滚策略：若出现平台兼容问题，可回退到不应用 `--opacity-disabled` 的实现，并保留 UI 入口（行为回到当前版本）。

## Open Questions

- Live Preview 开关是否需要持久化（跨会话记住）？建议先不持久化，仅在本页面生命周期内生效，降低复杂度。
- baseline 覆盖的变量集合最小应包含哪些 key 才能彻底解决“离开 custom 残留”？实现时需要结合现有 custom 模式实际写入的变量集合做验证。

