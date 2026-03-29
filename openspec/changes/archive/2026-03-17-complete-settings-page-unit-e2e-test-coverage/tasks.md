## 1. Settings Coverage Scope And Shared Harness

- [x] 1.1 审核并更新 `scripts/check-settings-coverage.mjs` 与相关 Jest 配置，明确 settings 作用域覆盖口径并将四项阈值统一到 90%。
- [x] 1.2 在 `src/app/settings/testUtils.tsx`（或等价共享测试工具）补齐统一 render/harness，集中处理 router、i18n、safe-area、store 与常用 mock。
- [x] 1.3 将现有 settings 测试迁移到共享 harness，删除重复且易漂移的文件内 mock初始化。

## 2. Route-Level Settings Unit Tests

- [x] 2.1 重写 `src/app/(tabs)/__tests__/settings.test.tsx`，改为真实渲染 settings 入口并断言至少一个用户交互或状态分支。
- [x] 2.2 逐个补全 `src/app/settings/__tests__/index.test.tsx`、`viewer.test.tsx`、`gallery.test.tsx`、`appearance.test.tsx`、`observation.test.tsx` 的行为断言，替换导出占位测试。
- [x] 2.3 补齐 `src/app/settings/__tests__/processing.test.tsx`、`storage.test.tsx`、`licenses.test.tsx`、`about.test.tsx` 路由层覆盖，确保关键导航与页面语义可验证。

## 3. Settings Component Branch Coverage

- [x] 3.1 扩展 `src/components/settings/__tests__/` 下 hub/category/section 相关测试，覆盖导航入口、可见状态与关键回调分支。
- [x] 3.2 为 `src/components/settings/processing/**` 低覆盖组件补齐交互测试，覆盖选项切换、条件渲染、开关状态与参数分支。
- [x] 3.3 对路由以外仍未触达的 settings 组件逻辑补充直接组件测试，确保复杂逻辑不依赖单一路由测试间接覆盖。

## 4. Settings E2E User Journey

- [x] 4.1 更新 `.maestro/flows/pages/tabs__settings.yaml`，验证从 tabs 进入 settings 的主路径与关键分类可见性。
- [x] 4.2 更新 `.maestro/flows/pages/settings__index.yaml`，覆盖搜索命中与无结果状态，并断言分类筛选结果。
- [x] 4.3 扩展 `.maestro/flows/journeys/settings-navigation.yaml`（必要时新增子 flow）以覆盖主要分类跳转与 licenses/about 等嵌套路径。
- [x] 4.4 运行 `pnpm e2e:parity`，修复新增/调整 flow 后的路由映射缺口。

## 5. Verification And Completion

- [x] 5.1 运行 `pnpm test:settings:coverage`，迭代修复直到 settings 作用域 statements/branches/functions/lines 均 >= 90%。
- [x] 5.2 运行 settings 相关 Jest 套件并确认全部通过（含路由层与组件层新增用例）。
- [x] 5.3 在可用设备/模拟器上运行更新后的 Maestro settings 流程（或 `pnpm e2e:android`），记录稳定性与失败用例（本机缺少 `maestro` CLI，已记录阻塞错误）。
