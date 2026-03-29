## Why

当前设置页测试存在“路由可达但行为未验证”的空白：不少单测仍停留在导出存在性检查，E2E 也偏向页面可打开而非真实使用流程。随着设置项持续扩展，这会让导航、搜索、切换、确认弹窗与持久化联动回归难以及时发现，因此需要把 settings 测试提升到可执行、可衡量、可持续的 90%+ 覆盖标准。

## What Changes

- 补全 `src/app/(tabs)/settings.tsx` 与 `src/app/settings/*.tsx` 对应路由单测，替换占位式断言为渲染+交互+状态分支断言。
- 为 `src/components/settings/**`（重点 `processing` 子域）补齐关键组件行为测试，覆盖筛选、切换、选择器、确认路径与异常/空状态分支。
- 强化 Maestro 设置流，覆盖从设置入口到主要分类页再到典型操作路径的真实使用流程，而不只验证页面可达性。
- 固化 settings 作用域覆盖率校验流程，确保 statements/branches/functions/lines 均不低于 90%，并在回归时可直接失败。

## Capabilities

### New Capabilities

- `settings-page-testing-completeness`: 定义 settings 页面单元测试、E2E 流程测试与 90% 覆盖门槛的统一验收契约。

### Modified Capabilities

- None.

## Impact

- 单元测试文件：`src/app/(tabs)/__tests__/settings.test.tsx`、`src/app/settings/__tests__/*.test.tsx`、`src/components/settings/**/__tests__/*.test.tsx`
- 设置相关页面与组件：`src/app/settings/*.tsx`、`src/components/settings/**/*.tsx`
- E2E 流程：`.maestro/flows/pages/tabs__settings.yaml`、`.maestro/flows/pages/settings__index.yaml`、`.maestro/flows/journeys/settings-navigation.yaml`（及必要子流程）
- 校验脚本与命令：`scripts/check-settings-coverage.mjs`、`pnpm test:settings:coverage`、`pnpm e2e:parity`、相关 Jest 配置
