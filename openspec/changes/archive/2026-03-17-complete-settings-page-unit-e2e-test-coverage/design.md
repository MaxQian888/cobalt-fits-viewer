## Context

settings 测试面分散在三个层次：`src/app/(tabs)/settings.tsx` 与 `src/app/settings/*.tsx` 的路由层、`src/components/settings/**` 的组件层，以及 `.maestro/flows/**` 的 E2E 层。当前主要缺口不是“没有测试文件”，而是测试深度不足：部分单测仍是导出占位断言，E2E 多为可达性校验，导致设置使用流程（搜索、分类跳转、切换、确认弹窗、关键配置交互）缺少稳定回归保护。

该变更目标是把 settings 作为一个有边界的测试域治理：统一覆盖口径、强化行为断言、补齐关键流程，并保持可维护性。

## Goals / Non-Goals

**Goals:**

- 让 settings 相关单测与 E2E 流程覆盖真实使用路径，而非仅校验页面可打开。
- 对 settings 作用域建立 90%+（statements/branches/functions/lines）覆盖门槛与可重复校验命令。
- 收敛重复 mock 与渲染入口，降低新增测试成本并减少脆弱断言。
- 为后续 `/opsx:apply` 提供可直接执行的测试补全路线。

**Non-Goals:**

- 不改造 settings 信息架构、视觉样式或业务功能。
- 不引入全仓库覆盖率 90% 的硬门槛。
- 不扩展到与 settings 无关的页面/组件测试重写。

## Decisions

### 1. 使用 settings 作用域覆盖率门禁，而非全局覆盖率门禁

- Decision: 继续以 `test:settings:coverage` + `scripts/check-settings-coverage.mjs` 作为 settings 测试质量闸门，并把 coverage 口径限定在 settings 路由与组件集合。
- Rationale: 用户目标是 settings 区域补全，作用域门禁可以精确反映交付质量，避免被仓库其他模块覆盖率拖低。
- Alternative considered: 提升全局 Jest coverageThreshold；被拒绝，因为它不能准确表达“设置页测试是否完善”。

### 2. 路由测试从导出断言升级为行为断言

- Decision: `src/app/(tabs)/__tests__/settings.test.tsx` 与 `src/app/settings/__tests__/*.test.tsx` 统一改为渲染真实 screen，至少断言一个路由相关交互或分支结果。
- Rationale: 仅检查导出无法防回归；行为断言才能覆盖导航、筛选、状态切换和确认链路。
- Alternative considered: 快照测试；被拒绝，因为快照对交互逻辑和状态分支信号弱。

### 3. 对 processing 等低覆盖子域采用“路由轻测 + 组件深测”组合

- Decision: 对以组合组件为主的 settings 子页，路由层保留入口与编排断言，复杂逻辑放在 `src/components/settings/processing/**/__tests__` 深测。
- Rationale: 能更精准覆盖分支并降低路由测试 mock 复杂度。
- Alternative considered: 全部逻辑挤到单一路由测试；被拒绝，因为维护成本高且定位失败困难。

### 4. E2E 采用“稳定主流程 + 可复用子流程”策略

- Decision: 更新 `tabs__settings.yaml`、`settings__index.yaml`、`settings-navigation.yaml`，通过稳定可重复的交互步骤覆盖搜索、分类进入、关键设置操作与返回路径，并复用子 flow。
- Rationale: 提升流程覆盖深度的同时控制 Maestro 脆弱性。
- Alternative considered: 单个超长端到端大脚本；被拒绝，因为 flaky 风险高、排障效率低。

## Risks / Trade-offs

- [Risk] 覆盖率追目标可能诱导低价值断言。 -> Mitigation: 要求新增断言必须对应真实用户行为或分支语义。
- [Risk] 公共 mock/harness 过重导致与运行时偏离。 -> Mitigation: 保持 mock 最小化，优先渲染真实组件并验证可观察结果。
- [Risk] Maestro 设备与环境差异导致不稳定。 -> Mitigation: 使用稳定 selector 与可回滚交互，优先验证可重复主路径。
- [Trade-off] 作用域覆盖率不会直接反映仓库整体质量。 -> Mitigation: 在任务中保留现有仓库级检查与 parity 检查，不替代全局质量基线。

## Migration Plan

1. 盘点 settings 相关路由/组件当前覆盖盲点，锁定需要补测的文件清单。
2. 先落地共享测试工具与公共 mock，减少后续测试编写重复。
3. 逐个替换路由占位测试为行为测试，并补齐遗漏路由（如 licenses/about/processing 相关）。
4. 扩展 processing 等低覆盖组件测试，补全关键交互分支。
5. 更新 Maestro settings 流程与必要子流程，覆盖完整使用路径。
6. 运行 settings coverage gate 与 e2e parity，迭代直到门槛满足并输出验证结果。

## Open Questions

- settings 覆盖率口径是否需要包含仅做路由转发的薄封装文件，还是仅统计有实际逻辑的 screen/component 文件？
- 对 destructive 设置项，E2E 是否只验证确认弹窗链路，还是在可回滚前提下执行真实确认写入？
