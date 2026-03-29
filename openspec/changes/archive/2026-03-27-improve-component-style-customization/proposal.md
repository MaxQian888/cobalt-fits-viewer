## Why

当前「外观/组件风格」自定义已经具备圆角、边框宽度、主题色等入口，但仍存在关键缺口：`disabledOpacity` 设置不生效（为规避 Android Fabric 类型崩溃被刻意禁用），自定义主题编辑缺少可靠的实时预览与回滚语义，导致用户难以理解哪些修改已真正应用到组件上。

## What Changes

- 让「禁用透明度（Disabled Opacity）」预设真正作用于 HeroUI Native / Uniwind 运行时，并在 iOS/Android/Web 行为一致。
- 补齐自定义主题编辑的预览与回滚：在不污染持久化设置的前提下支持（可选）实时预览，并确保离开页面或取消时能够恢复到已保存的样式。
- 强化“重置样式/重置单项”语义：避免运行时 CSS 变量残留导致的“看起来没重置”的错觉。
- 扩充外观页的主题预览区，加入禁用态控件示例，便于直观看到透明度/边框/圆角的效果。
- 增加针对主题同步与样式变量应用的单元测试（覆盖跨平台差异与回归风险点）。

## Capabilities

### New Capabilities

- `component-style-customization`: 统一管理并可靠应用外观相关的组件样式变量（主题色、圆角、边框宽度、禁用透明度），提供预览与可回滚的应用流程，并保证跨平台一致性。

### Modified Capabilities

<!-- None -->

## Impact

- `src/stores/app/useSettingsStore.ts`: 主题与样式变量同步到 Uniwind 运行时的逻辑（新增禁用透明度的安全应用、预览/回滚辅助入口）。
- `src/app/settings/appearance.tsx`: 自定义主题编辑与预览区（新增禁用态预览、可选实时预览与取消回滚）。
- `src/lib/theme/presets.ts`: 可能新增/补齐与样式变量构建相关的辅助函数与默认值处理（保持与现有 token/变量体系一致）。
- Tests: `src/lib/theme/__tests__/` 或相关 store/hook 测试，覆盖变量应用与回滚行为。

