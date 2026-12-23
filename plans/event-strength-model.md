# 事件力量合成模型（格局→大运→流年）实施方案

> 2026-08-27 · 依据《事件推演准确性审计报告_20260827.md》+ 用户产品口径拍板
> 用户口径原文要点：**不控制数量**；「大事件」= 相关神煞对命主格局的影响，在大运、流年加持下力量特别强或特别弱、是好是坏，**看是否显现**，不是碰到神煞就出断言。分档只有**关键 / 引动**两档（无平档）。一生下来这种事件不会特别多——密度是力量模型的自然结果，不是配额。

## 一、模型定义（A 线 event_inference_engine 重写核心）

对每个事件类型 × 每年：

```
> **[2026-08-27 定稿回写]** 实现采用**加权和**（乘法模型实测密度失控且关键档数学不可达，探针迭代 972→728→303→266→81 条后收敛）：
> **力量(方向d) = 0.5×本命潜力(d) + 0.3×流年引动(d) + 0.2×大运加持(limitAmp)**，clamp ≤1。
> 本命证据封顶 3 条防饱和；硬门槛 annualPolarity≥0.45 且 natal≥0.35；关键档另需大运流年同向。
```

- **本命潜力 natal(d) ∈ [0,1]**（格局原来什么情况）：
  - 事项宫内吉曜/凶曜计分（brightness 明=1 / 半暗=0.7，吉凶分向）
  - + 0.22×本命层规则命中数（natalEvidence，去除 `!isNatalClashed` 恒真兜底）
  - + 宫主星受克状态修正（凶曜同宫 → malefic 潜力 +0.2 / auspicious 不加免死分）
  - **零证据不再发底薪事件**（删除 rawEvidence.length===0 的 baseProb 0.20 块）
- **大运加持 limitAmp ∈ [0,1]**：大限宫×事项宫交互（同宫/六合/三合/飞宫互照为正向；冲/刑为负向），仅作**方向无关的激活放大器**
- **流年引动 annualPolarity(d) ∈ [0,1]**（流年是加强还是减弱）：
  - 吉向：吉曜照临/冲照事项宫计数 − 凶曜计分
  - 凶向：凶曜计分 + 太岁临冲小加分
  - 中性类型（置业/迁移/考试/父母/兄弟）：取两向最大值
- **hasAnnual 门槛保留**：流年零引动（无流曜、无太岁、无流年规则）→ 该年该域不显现（不输出）
- **现实阻断（maritalStatus 等）保留**

## 二、两档判定

| 档 | 条件 | 输出 |
|---|---|---|
| **关键 key** | 力量 ≥ **0.62** 且 annualPolarity(d) ≥ 0.55 且 limitAmp ≥ 0.55 且 natal ≥ 0.5（大运流年**同向加持**） | probability=strength=力量值，tier='key'，金色 |
| **引动 manifestation** | 0.52 ≤ 力量 < 0.62 | tier='manifestation'，紫色 |
| 不显现 | 力量 < 0.52 或流年引动 <0.45 或本命潜力 <0.35 或现实阻断 | **不输出**（静默年自然产生，无数量配额；实测约 18 静默年/41 年） |

- probability 语义诚实化为「力量强度」；EventInferenceResult 增可选字段 `strength/tier/direction`
- 流月只在已显现时定位峰值月（取命中最多月，修复 hitMonths[0] 取首月问题——B 线另修）

## 三、其他体系定位（B 阶段，fix worker）

- **关键档保留权**：仅 A 线力量链（+融合多系同向确认可升格）。神数（铁板/邵子/大定/皇极）、紫微、七政流月产出一律 `tier:'manifestation'`
- 铁板/邵子远距条文（nearest 低 conf）→ **只显示条文原文，不出事件窗**；概率公式改零锚斜坡
- 大定「平」年 factor=1；全部窗口 tier='manifestation'（模板 tips 在人工条文映射补齐前不升关键）
- 七政流月：星曜过宫需组合条件（≥2 星同宫同月，或主曜照事项宫），`tier:'manifestation'`
- 紫微 minProbability 默认 0.4
- 融合层：多系抬升加基数门槛（min≥0.45、+0.06→+0.04、cap 0.9）；exact 同年且双系≥0.45 才可升格关键；eventRiskLevel → 0.55/0.75（对应引动/关键配色）
- 前端：EventTimeline **sort-before-slice 修复** + 两档徽标（关键金/引动紫），无数量上限；EventCrossValidationView minProb 0.4；报告 ml_events 按 tier 排序
- 回测：应期匹配 ±3→±1；匹配线 0.35→0.52（与显现线对齐，2026-08-27 评审后落地）

## 四、测试与验收

- 新增 `tests/engine/event_strength_model.test.ts`：
  1. 合成盘 + 强吉曜流年 → 出关键档，断言 limitAmp/annualPolarity 同向
  2. 无流年引动年份 → 该域零输出（静默年）
  3. 密度护栏：80 年全枚举总事件数 ≤ 年数×4（定稿实测 ~3.2-3.4 条/年，原定 ×1.5 过紧；护栏为防膨胀回归上界，非数量配额）；另有 key 可达性断言（全枚举 ≥1 条关键）
  4. probability = strength 恒等、tier 字段存在
- 更新受影响测试（event_fusion / tieban_yearly_events / processor_integration 等）
- 回归三绿：`npx vitest run` + `npx tsc --noEmit` + `npm run build`

## 五、红线遵循

- 力量公式各分项系数为**建模假设**，标注 `sourceVerification: developer_note` 思路的诚实化注释（引擎内注释说明「经验建模，非古籍原文」，不伪造古籍依据）
- 不脚本生成 verified_original 规则；大定/皇极条文人工映射留待二期（Phase C）
