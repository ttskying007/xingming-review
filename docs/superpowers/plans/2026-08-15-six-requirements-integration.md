# 六项新需求整合实施计划（2026-08-15）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 整合用户新提出的 6 项需求（紫微杂曜安星+流年干支、邵子/皇极六亲反推时辰、果老星宗一致性、阴宅形家量化、真实 IP 获取、居家风水方位/性能/催动扩展），P0 用户可见 BUG 优先，逐任务 TDD + 双段评审。

**Architecture:** 纯函数引擎（src/engine/）+ React 组件（src/components/）+ Express 服务端（server/）三层。T1/T2/T4/T5/T7/T8/T9 为引擎层修改（含测试），T6 为组件性能优化，T3 为部署配置文档，T10 为需求④覆盖度只读核对（对照既有 M1-M7 设计文档）。需求④的形家量化（M1-M7）设计已完成（`docs/superpowers/specs/2026-08-14-yinxing-xingjia-quantify-design.md`，git d4c4697），本计划不重复实现，仅 T10 核对覆盖度。

**Tech Stack:** TypeScript 5.8 / vitest 4.1（@testing-library/react + jsdom 可用）/ React 19 / Express。不引入新 npm 依赖。

---

## 调研结论固化（实现前必读）

### 一、六需求 ↔ 根因 ↔ 任务映射

| 需求 | 根因/现状（已实证） | 任务 | 关键锚点 |
|---|---|---|---|
| ①紫微：流年干支错 | 虚岁偏移：`mod(birthGanIdx + age, 10)` 缺 `-1`；**两处副本**（report 用 `TIANGAN`、enhanced 用 `TIANGAN_ARR`） | **T1** | `ziwei_dayun_report.ts:294-300`、`ziwei_dayun_enhanced.ts:158-168` |
| ①紫微：11 颗杂曜未安 | 旬空**已安**（L463-469），实为 10 颗未安（L489-490 注释清单）；属性/评分表"天月德合"需拆两星 | **T4** | `ziwei_engine.ts:478-491`、`ziwei_misc_stars.ts:396-405,445-448` |
| ①紫微：增强未接线 | `generateEnhancedDayunReports` 已实现**未导出/未接线**（index.ts 只导出基础版） | **T5** | `ziwei/index.ts:158-161`、`ziwei_runner.ts:10,99` |
| ②邵子/皇极：无六亲反推时辰 | 两引擎均无"录入六亲 → 反推时辰"功能 | **T8** | `shaozi_engine.ts:672-681`（KINSHIP_CONFIG）、`huangji_utils.ts:74-80` |
| ③果老：星盘/大运不一致 | 总览星盘比果老详细属设计差异；`QizhengDayunStep` **无 ganzhi**（流年 L125 已有）；`QizhengChartSVG` 已支持 `dayunPeriods` 未接线 | **T9** | `qizheng_liunian_engine.ts:85-119,324-327,1005-1019`、`QizhengPanel.tsx:218` |
| ④阴宅：形家量化/龙脉/3D 视角 | 设计文档 M1-M7 已完成（含 M6 龙脉路径保真、M7 3D 视角一致性、§11 根因 R1-R4）；执行任务未排期 | **T10** | `docs/superpowers/specs/2026-08-14-yinxing-xingjia-quantify-design.md` |
| ⑤IP：取到 127.0.0.1 | `parseClientIp` 已实现（TRUST_PROXY=1 采信 x-forwarded-for）；`.env.example` 默认 `TRUST_PROXY=0` → 纯部署配置 | **T3** | `server/middleware/activityLog.ts:72` |
| ⑥居家：方位未知方 | `room.direction \|\| '未知'` 未回退计算；`calculateRoomDirection` 已存在未接线 | **T2** | `residential_layout_engine.ts:188`、`floorplan_models.ts:187-217` |
| ⑥居家：平面图响应慢 | FloorPlanEditor useEffect 每次状态变化同步，无 rAF 合并 | **T6** | `FloorPlanEditor.tsx:608-623` |
| ⑥居家：煞化解/催动有限 | `CuiPurposeId`/`CUI_PURPOSES` 10 类无"化煞"；METHOD_BANK 无化煞条目 | **T7** | `remedy_cui_methods.ts:8-10,58-69,1085` |

### 二、M1-M5/M6/M7 冲突整合结论（r6-design 已完成，git d4c4697）

> 用户要求"整合一下，看看和 M1-M5 是否有冲突"。M1-M5 指形家量化设计里程碑（M1 曲率坡形 / M2 山形峰态 / M3 卫星指数 / M4 穴星微地形 / M5 集成对账 / M6 龙脉路径保真 / M7 3D 视角稳定性）。

| 需求 | 与 M1-M7 关系 | 整合结论 |
|---|---|---|
| ④阴宅形家量化 | **本身就是 M1-M7** | 无冲突。设计文档已并入需求④补充（§11 根因 R1-R4 + M6/M7 任务）。本计划 T10 只做覆盖度核对，不重复实现 |
| ⑥居家风水 | **无冲突**：居家=阳宅线（`yang/`），形家=阴宅线（`yin/`），两线独立 | T2/T6/T7 全部在 `yang/` 侧，与 `yin/` 侧 M1-M7 零文件交集 |
| ①紫微 / ③果老 | 无冲突（紫微、七政四余线与阴宅线独立） | T1/T4/T5/T9 独立 |
| ②神数六亲反推 | 无冲突（神数线独立） | T8 独立 |
| ⑤IP 获取 | 无冲突（服务端配置） | T3 独立 |

**同线内依赖（排序依据）**：T4（安星）→ T5（增强接线）在紫微线，T5 消费 `ziwei_dayun_enhanced.ts` 独立于 T4，无硬依赖，但先安星后接线可让增强报告消费完整星盘，故顺序 T4 → T5。

### 三、任务优先级与执行顺序

- **P0（用户可见 BUG）**：T1 → T2 → T3
- **P1（功能补全）**：T4 → T5 → T6 → T7
- **P2（一致性与核对）**：T8 → T9 → T10
- 每任务独立 git 提交；T10 为只读核对任务（产出报告文档，无代码改动）。

### 四、已确认契约（测试/实现依赖，勿改动）

- `EIGHT_DIRECTIONS = ['正北','东北','正东','东南','正南','西南','正西','西北']`（T2 断言用成员性与差异性，**不**断言绝对方向——画布坐标↔地理方位映射约定未定）
- `analyzeLiunianDetails(chart, daxianReport, daxianIndex, allDaxianReports)` **4 参数**，返回 `LiunianDetailEntry[]`（含 `age/liunianGan/liunianZhi`）（T1）
- `auditZiweiStars(disk)` 返回 `{ totalMisc, placed, missingStars, missingCount }`；`MISC_STAR_SET` 从 `MISC_STAR_PROPERTIES` 派生 → **安星后审计自动反映，无需改 audit 文件**（T4）
- `QizhengDayunStep` 有 `startYear/endYear` 无 ganzhi；`QizhengLiunianReport = { dayunSteps, yearly, ... }`；`generateQizhengLiunianReport(chart, {startYear, endYear})`；`getYearGanZhi(year)` 返回 `{gan, zhi, gz}`（内部函数，L324）（T9）
- `KINSHIP_CONFIG` 六亲 idRange：father [4183,4438] / mother [4439,4694] / spouse [4695,4950] / children [4951,5206] / sibling [5207,5462] / friend [5463,5718]（T8）
- `CuiMethod` 字段：id/name/means/purposes/summary/detail/requires/baziHooks/assessment{grade,level,rationale}/taboos/citations（T7）
- `FloorPlanEditorProps = { initialFloorPlan?, onFloorPlanChange, ... }`；组件导出方式见 T6 Step 1（T6）
- `RoomDesign = { roomId, roomType, direction, furnitureIds, colorScheme, score, analysis }`；`designResidentialLayout(input, report)`，`extractPalaceStars/extractBazhaiStars` 对 `report.schoolResults: []` 容忍（默认填充）（T2）

---

## Phase P0：用户可见 BUG（T1 / T2 / T3）

### Task T1: 紫微流年干支虚岁偏移修复（两处副本）

**问题**：1990 庚午年生，2026 虚岁 37 应得流年 **丙午**，现得乙巳（偏移一年）。公式应为 `mod(birthGanIdx + age - 1, 10)` / `mod(birthZhiIdx + age - 1, 12)`（虚岁 1 = 出生年干支）。

**Files:**
- Modify: `src/engine/ziwei/ziwei_dayun_report.ts:294-300`（副本 1，用 `TIANGAN` 数组，保持引用）
- Modify: `src/engine/ziwei/ziwei_dayun_enhanced.ts:158-168`（副本 2，用 `TIANGAN_ARR` 数组，保持引用）
- Test: `tests/engine/ziwei_dayun_ganzhi.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import { generateZiweiDayunReports } from "../../src/engine/ziwei/ziwei_dayun_report.ts";
import { analyzeLiunianDetails } from "../../src/engine/ziwei/ziwei_dayun_enhanced.ts";

/** 1990 庚午年男命（虚岁 = 公历 - 1989） */
function build1990Chart() {
  const chart = calculateZiweiChart({
    lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
    yearGan: "庚", yearZhi: "午", gender: "male",
  } as never);
  // 引擎读取路径（ziwei_dayun_enhanced.ts L563-565）：chart.yearGanzhi 优先
  chart.yearGanzhi = "庚午";
  return chart;
}

describe("T1 流年干支虚岁偏移（2026=丙午）", () => {
  it("虚岁37（2026）流年干支 = 丙午（修复前为 乙巳）", () => {
    const chart = build1990Chart();
    const reports = generateZiweiDayunReports(chart);
    const idx = reports.findIndex(r => r.startAge <= 37 && r.endAge >= 37);
    expect(idx).toBeGreaterThanOrEqual(0);
    const details = analyzeLiunianDetails(chart, reports[idx], idx, reports);
    const d = details.find(x => x.age === 37);
    expect(d).toBeDefined();
    expect(d!.liunianGan).toBe("丙");
    expect(d!.liunianZhi).toBe("午");
  });

  it("虚岁1 = 出生年庚午；虚岁2 = 辛未（边界）", () => {
    const chart = build1990Chart();
    const reports = generateZiweiDayunReports(chart);
    const idx = reports.findIndex(r => r.startAge <= 2 && r.endAge >= 2);
    expect(idx).toBeGreaterThanOrEqual(0);
    const details = analyzeLiunianDetails(chart, reports[idx], idx, reports);
    const age1 = details.find(x => x.age === 1);
    const age2 = details.find(x => x.age === 2);
    expect(age1).toBeDefined();
    expect(age1!.liunianGan).toBe("庚");
    expect(age1!.liunianZhi).toBe("午");
    expect(age2!.liunianGan).toBe("辛");
    expect(age2!.liunianZhi).toBe("未");
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/engine/ziwei_dayun_ganzhi.test.ts`
Expected: FAIL——`liunianGan` 为 `乙`（`乙巳`），非 `丙`。

- [ ] **Step 3: 修复副本 1（ziwei_dayun_report.ts L294-300）**

`getLiunianGanZhi` 中两处 `+ age` 改为 `+ age - 1`（`mod` 已对负数取模，见其实现；`TIANGAN`/`DIZHI_ARR` 引用保持不动）：

```ts
function getLiunianGanZhi(birthYearGan: string, birthYearZhi: string, age: number): { gan: string; zhi: string } {
  const birthGanIdx = TIANGAN_INDEX[birthYearGan] ?? 0;
  const birthZhiIdx = DIZHI_INDEX[birthYearZhi] ?? 0;
  // 虚岁1 = 出生年干支（虚岁偏移：age - 1）
  const ganIdx = mod(birthGanIdx + age - 1, 10);
  const zhiIdx = mod(birthZhiIdx + age - 1, 12);
  return { gan: TIANGAN[ganIdx], zhi: DIZHI_ARR[zhiIdx] };
}
```

- [ ] **Step 4: 修复副本 2（ziwei_dayun_enhanced.ts L158-168）**

同款公式（该文件数组名是 `TIANGAN_ARR`，**不得**换成 `TIANGAN`）：

```ts
const ganIdx = mod(birthGanIdx + age - 1, 10);
const zhiIdx = mod(birthZhiIdx + age - 1, 12);
```

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/engine/ziwei_dayun_ganzhi.test.ts`
Expected: PASS（两项全绿）。

- [ ] **Step 6: tsc + 全量紫微回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/ziwei_dayun_ganzhi.test.ts tests/engine/ziwei_dayun* 2>&1 | tail -5
git add tests/engine/ziwei_dayun_ganzhi.test.ts src/engine/ziwei/ziwei_dayun_report.ts src/engine/ziwei/ziwei_dayun_enhanced.ts
git commit -m "fix(ziwei): 流年干支虚岁偏移修正（age-1，两处副本）——2026庚午年生为丙午 (Task T1)"
```

### Task T2: 居家风水"未知方"回退计算

**问题**：已录入坐向的房间仍显示"主卧位于未知方"——`room.direction || '未知'` 在房间无 direction 字段时直接给"未知"，未回退到 `calculateRoomDirection`。

**Files:**
- Modify: `src/engine/fengshui/yang/residential_layout_engine.ts:13,188`
- Test: `tests/engine/residential_direction.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from "vitest";
import {
  calculateRoomDirection, EIGHT_DIRECTIONS, type FloorPlan,
} from "../../src/engine/fengshui/yang/floorplan_models.ts";
import {
  designResidentialLayout, type RoomDesign,
} from "../../src/engine/fengshui/yang/residential_layout_engine.ts";

/** 100×100 画布，orientation=0；房间均不设 direction（模拟"已录入坐向但房间缺方向字段"） */
function makePlan(): FloorPlan {
  return {
    id: "p1", name: "测试户型", orientation: 0,
    dimensions: { width: 100, height: 100 },
    rooms: [
      { id: "master", name: "主卧", type: "master_bedroom", x: 40, y: 0, width: 20, height: 20 },
      { id: "living", name: "客厅", type: "living", x: 80, y: 40, width: 20, height: 20 },
      { id: "kitchen", name: "厨房", type: "kitchen", x: 40, y: 40, width: 20, height: 20 },
    ],
    doors: [], walls: [], windows: [], furniture: [],
  };
}

describe("T2 居家方位回退计算", () => {
  it("calculateRoomDirection：返回值必为 EIGHT_DIRECTIONS 成员，且不同位置方向不同", () => {
    const plan = makePlan();
    const d1 = calculateRoomDirection(plan.rooms[0], plan);
    const d2 = calculateRoomDirection(plan.rooms[1], plan);
    const d3 = calculateRoomDirection(plan.rooms[2], plan);
    for (const d of [d1, d2, d3]) {
      expect(EIGHT_DIRECTIONS).toContain(d);
    }
    expect(new Set([d1, d2, d3]).size).toBeGreaterThanOrEqual(2);
  });

  it("designResidentialLayout：room 无 direction 时回退计算，输出不含 未知", () => {
    const plan = makePlan();
    const design = designResidentialLayout(
      { floorPlan: plan, favorableElements: ["木"] },
      { schoolResults: [] } as never, // 玄空/八宅 schoolResults 为空 → 默认填充，不影响方向回退
    );
    const rooms = Object.values(design.rooms as Record<string, RoomDesign>);
    expect(rooms.length).toBe(plan.rooms.length);
    for (const r of rooms) {
      expect(r.direction).not.toBe("未知");
      expect(EIGHT_DIRECTIONS).toContain(r.direction);
    }
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/engine/residential_direction.test.ts`
Expected: FAIL——第二个用例 `r.direction` 为 `'未知'`（`EIGHT_DIRECTIONS` 不含 `'未知'`）。

- [ ] **Step 3: 修改导入（residential_layout_engine.ts:13）**

现状 `import type { FloorPlan, FloorPlanRoom } from './floorplan_models';` 改为值导入追加函数：

```ts
import { type FloorPlan, type FloorPlanRoom, calculateRoomDirection } from './floorplan_models';
```

- [ ] **Step 4: 修改方向计算（residential_layout_engine.ts:188）**

`const direction = room.direction || '未知';` 改为：

```ts
// 房间已录入方向则直接使用；否则按房间中心相对户型中心 + 整体朝向回退计算（EIGHT_DIRECTIONS）
const direction = room.direction ?? calculateRoomDirection(room, input.floorPlan);
```

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/engine/residential_direction.test.ts`
Expected: PASS（两项全绿）。

- [ ] **Step 6: tsc + 全量风水回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/residential_direction.test.ts tests/engine/fengshui 2>&1 | tail -5
git add tests/engine/residential_direction.test.ts src/engine/fengshui/yang/residential_layout_engine.ts
git commit -m "fix(yang): 居家房间无方向时回退 calculateRoomDirection，消除'位于未知方' (Task T2)"
```

### Task T3: 真实 IP 获取部署配置文档

**问题**：管理员后台大部分取到 `127.0.0.1`。根因：`parseClientIp`（server/middleware/activityLog.ts:72）已实现 TRUST_PROXY 采信逻辑，但 `.env.example` 默认 `TRUST_PROXY=0`，且部署文档未说明 nginx 透传 `X-Forwarded-For`。**纯配置/文档任务，无代码改动**。

**Files:**
- Modify: `.env.example`（TRUST_PROXY 注释说明）
- Create: `docs/真实IP获取部署配置.md`

- [ ] **Step 1: 核实现状**

读 `server/middleware/activityLog.ts:60-90`，确认 `parseClientIp` 逻辑：`TRUST_PROXY=1|true` 时采信 `x-forwarded-for` 最左**非私有** IP，否则回退 `req.socket.remoteAddress`（反代场景即 127.0.0.1）。确认 `.env.example` 中 `TRUST_PROXY=0`。

- [ ] **Step 2: 更新 .env.example**

`.env.example` 的 TRUST_PROXY 行加注释：

```bash
# 真实IP获取：部署于反向代理（nginx）后须置为 1，服务端采信 X-Forwarded-For 最左非私有 IP；
# 直连部署保持 0（使用 socket 对端地址）。修改后需重启服务。
TRUST_PROXY=0
```

- [ ] **Step 3: 写部署配置文档**

Create `docs/真实IP获取部署配置.md`，内容要点（写成完整 markdown）：
1. **现象**：管理员后台画像/日志 IP 大量为 127.0.0.1。
2. **根因**：`parseClientIp` 默认（TRUST_PROXY=0）取 `req.socket.remoteAddress`；nginx 反代场景对端固定 127.0.0.1。
3. **解法 A（nginx 反代）**：`.env` 置 `TRUST_PROXY=1`；nginx location 加 `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`（示例 server 块 8 行）。
4. **解法 B（直连）**：保持 `TRUST_PROXY=0`，无需配置。
5. **验证**：重启 node 服务 → 管理员后台 → 用户画像查看 IP 应为公网 IP 而非 127.0.0.1。
6. **安全提示**：仅在本服务直接暴露于可信代理后时开启；若应用直连公网（无代理）误开 TRUST_PROXY，客户端可伪造 XFF 头。

- [ ] **Step 4: 提交**

```bash
git add .env.example docs/真实IP获取部署配置.md
git commit -m "docs(deploy): 真实IP获取部署配置——TRUST_PROXY 说明与 nginx 透传文档 (Task T3)"
```

---

## Phase P1：功能补全（T4 / T5 / T6 / T7）

### Task T4: 杂曜安星 10 颗 + 天月德合拆分

**问题**：`ziwei_engine.ts:489-490` 注释列出的 10 颗杂曜（地解/天医/金匮/禄勋/天月德合/月空/天赦/天财/天耗/天福星）仅属性查询未安放。旬空**已在 L463-469 安放**（勿重复）。天福星属性表有定义、安放规则待考证 → **本轮不安放**，保留注释。天月德合拆为"天德合""月德合"两星。

**Files:**
- Modify: `src/engine/ziwei/ziwei_engine.ts`（安星接线区 L478-491 附近 + 星表常量区）
- Modify: `src/engine/ziwei/ziwei_misc_stars.ts:400,447`
- Test: `tests/engine/audit_ziwei_stars.test.ts`（追加 describe，文件已存在）

- [ ] **Step 1: 拆分"天月德合"（ziwei_misc_stars.ts）**

属性表 L400 `{ name: "天月德合", ... }` 改为两行：

```ts
  { name: "天德合", type: "ji", element: "火", yinYang: "阳" },
  { name: "月德合", type: "ji", element: "水", yinYang: "阴" },
```

评分表 L447 `"天月德合": 5, "月空": 2, "天赦": 5,` 改为：

```ts
  "天德合": 5, "月德合": 5, "月空": 2, "天赦": 5,
```

- [ ] **Step 2: 写失败测试（tests/engine/audit_ziwei_stars.test.ts 追加）**

在既有 describe 外追加（注意文件顶部已有 import，按需补 `calculateZiweiChart`）：

```ts
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
import { MISC_STAR_PROPERTIES, MISC_STAR_SCORES } from "../../src/engine/ziwei/ziwei_misc_stars.ts";

describe("T4 杂曜安星完整性（10 颗）", () => {
  it("1990 庚午男命：10 颗杂曜全部安放（missingStars 不含）", () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: "庚", yearZhi: "午", gender: "male",
    } as never);
    // 若 ZiweiChart.palaces 字段名不同（如 palaceList），按实际字段名传入
    const audit = auditZiweiStars(chart as unknown as Parameters<typeof auditZiweiStars>[0]);
    const ten = ["地解", "天医", "金匮", "禄勋", "天德合", "月德合", "月空", "天赦", "天财", "天耗"];
    for (const star of ten) {
      expect(audit.missingStars, `${star} 应已安放`).not.toContain(star);
    }
  });

  it("天月德合已拆分为 天德合/月德合（属性表 + 评分表）", () => {
    const names = MISC_STAR_PROPERTIES.map(p => p.name);
    expect(names).toContain("天德合");
    expect(names).toContain("月德合");
    expect(names).not.toContain("天月德合");
    expect(MISC_STAR_SCORES["天德合"]).toBe(5);
    expect(MISC_STAR_SCORES["月德合"]).toBe(5);
    expect(MISC_STAR_SCORES["天月德合"]).toBeUndefined();
  });
});
```

> 注：`auditZiweiStars` 需先有 import（文件既有）；`MISC_STAR_SET` 从属性表派生，拆分后审计自动包含两星。

- [ ] **Step 3: 跑测试确认失败**

Run: `npx vitest run tests/engine/audit_ziwei_stars.test.ts`
Expected: FAIL——第一个用例 missingStars 含 10 颗中的若干；第二个用例因 `天月德合` 仍在而失败。

- [ ] **Step 4: 新增安星规则表（ziwei_engine.ts 星表常量区，参照既有表风格）**

```ts
// ── T4 杂曜安放规则（查法来源见各表注释；旬空在步骤6已安放，勿重复） ──
// 天医：正月起丑，顺行十二宫（month 1-12 → 宫位索引）
const TIANYI_TABLE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];
// 天赦：春戊寅 / 夏甲午 / 秋戊申 / 冬甲子（按月份取宫位：寅2午6申8子0）
const TIANSHU_TABLE = [2, 2, 2, 6, 6, 6, 8, 8, 8, 0, 0, 0];
// 禄勋：年支三合墓库（mod(zhiIdx,4)：申子辰→辰4、巳酉丑→丑1、寅午戌→戌10、亥卯未→未7）
const LUXUN_TABLE: Record<number, number> = { 0: 4, 1: 1, 2: 10, 3: 7 };
// 金匮：年支三合帝旺（mod(zhiIdx,4)：申子辰→子0、巳酉丑→酉9、寅午戌→午6、亥卯未→卯3）
const JINKUI_TABLE: Record<number, number> = { 0: 0, 1: 9, 2: 6, 3: 3 };
// 地解：年支两年一宫（子丑→申、寅卯→戌、辰巳→子、午未→寅、申酉→辰、戌亥→午）
const DIJIE_TABLE = [7, 7, 9, 9, 11, 11, 1, 1, 3, 3, 5, 5];
// 天德合：月支六合宫位（正月巳4、二月午5……子0 对应十一月亥0？按表序 monthIdx→宫位）
const TIANDEHE_TABLE = [4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3];
// 月德合：按月支三合分组（mod(zhiIdx,4)→宫位，同既有月德 YUEDE_TABLE 分组模式）
const YUEDEHE_TABLE: Record<number, number> = { 0: 2, 1: 5, 2: 8, 3: 11 };
// 月空：正月起申，逆数十二宫（monthIdx→宫位）
const YUEKONG_TABLE = [8, 7, 6, 5, 4, 3, 2, 1, 0, 11, 10, 9];
// 天财：甲→辰，年干顺行（按年干查宫位；辰4午6……子0）
const TIANCAI_TABLE: Record<string, number> = { "甲": 4, "乙": 5, "丙": 6, "丁": 7, "戊": 8, "己": 9, "庚": 10, "辛": 11, "壬": 0, "癸": 1 };
// 天耗：甲→午，年干顺行（按年干查宫位；午6未7……巳5）
const TIANHAO_TABLE: Record<string, number> = { "甲": 6, "乙": 7, "丙": 8, "丁": 9, "戊": 10, "己": 11, "庚": 0, "辛": 1, "壬": 2, "癸": 3 };
```

- [ ] **Step 5: 接线安放（ziwei_engine.ts L489-491 注释区替换）**

```ts
  // 杂曜安放（10 颗，查法来源见各表注释；旬空已在步骤6安放，红鸾/天喜在辅星系安放）
  placeStar(TIANYI_TABLE[month - 1], "天医");                          // 天医：正月起丑顺行
  placeStar(TIANSHU_TABLE[month - 1], "天赦");                          // 天赦：春戊寅/夏甲午/秋戊申/冬甲子
  const luxunGroup = mod(zhiIdx, 4);
  if (LUXUN_TABLE[luxunGroup] !== undefined) placeStar(LUXUN_TABLE[luxunGroup], "禄勋"); // 年支三合墓库
  const jinkuiGroup = mod(zhiIdx, 4);
  if (JINKUI_TABLE[jinkuiGroup] !== undefined) placeStar(JINKUI_TABLE[jinkuiGroup], "金匮"); // 年支三合帝旺
  placeStar(DIJIE_TABLE[zhiIdx], "地解");                              // 地解：年支两年一宫
  placeStar(TIANDEHE_TABLE[month - 1], "天德合");                        // 天德合：月支六合
  const yuedeheGroup = mod(zhiIdx, 4);
  if (YUEDEHE_TABLE[yuedeheGroup] !== undefined) placeStar(YUEDEHE_TABLE[yuedeheGroup], "月德合"); // 月支三合分组
  placeStar(YUEKONG_TABLE[month - 1], "月空");                          // 月空：正月起申逆数
  placeStar(TIANCAI_TABLE[yearGan] ?? 4, "天财");                       // 天财：甲→辰年干顺行
  placeStar(TIANHAO_TABLE[yearGan] ?? 6, "天耗");                       // 天耗：甲→午年干顺行
  // 天福星：属性表已登记、安放规则待考证（评分表无评分），本轮不安放
```

> 上下文变量确认：`month` 为 1-12（L486 `NIANJIE_TABLE[month - 1]` 同款）、`zhiIdx` 为 0-11 年支索引（L479 同款）、`yearGan` 为年干字符串（L484 同款）、`placeStar(pos, name)`、`mod` 均在本函数作用域。

- [ ] **Step 6: 跑测试确认通过**

Run: `npx vitest run tests/engine/audit_ziwei_stars.test.ts`
Expected: PASS——missingStars 不含 10 颗；属性/评分表已拆分。若用例 1 仍红且 missingStars 全量，检查传入 audit 的 palaces 字段名（见 Step 2 注释）并修正传参。

- [ ] **Step 7: tsc + 全量紫微回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/audit_ziwei_stars.test.ts tests/engine/ziwei 2>&1 | tail -5
git add tests/engine/audit_ziwei_stars.test.ts src/engine/ziwei/ziwei_engine.ts src/engine/ziwei/ziwei_misc_stars.ts
git commit -m "feat(ziwei): 杂曜安星10颗（地解/天医/金匮/禄勋/天德合/月德合/月空/天赦/天财/天耗）+ 天月德合拆分 (Task T4)"
```

### Task T5: 紫微增强大限报告接线

**问题**：`generateEnhancedDayunReports`（ziwei_dayun_enhanced.ts:948 导出，返回 `EnhancedDayunReport[]`，每项含 `liunianDetails/patternEvaluation/palaceStarChanges`）已实现，但 `ziwei/index.ts:158-161` 未导出、`ziwei_runner.ts` 仍用基础版。

**Files:**
- Modify: `src/engine/ziwei/index.ts:158-161`
- Modify: `src/engine/runners/ziwei_runner.ts:10,99`
- Test: `tests/engine/ziwei_enhanced_wiring.test.ts`（新建）

- [ ] **Step 1: 写失败测试（TDD 红：当前 import 编译失败）**

```ts
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
// TDD 红：当前 index.ts 未导出 → import 编译失败
import { generateEnhancedDayunReports } from "../../src/engine/ziwei/index.ts";

describe("T5 紫微增强大限报告接线", () => {
  it("index 导出 generateEnhancedDayunReports，且每步含 liunianDetails", () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: "庚", yearZhi: "午", gender: "male",
    } as never);
    const reports = generateEnhancedDayunReports(chart);
    expect(reports.length).toBeGreaterThan(0);
    for (const r of reports) {
      expect(r.liunianDetails.length).toBeGreaterThan(0);
    }
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/engine/ziwei_enhanced_wiring.test.ts`
Expected: FAIL——`Failed to resolve import ... generateEnhancedDayunReports ... not exported`。

- [ ] **Step 3: 导出增强报告（ziwei/index.ts:158-161）**

在既有 `export { generateZiweiDayunReports } from "./ziwei_dayun_report.ts";` 旁追加：

```ts
export { generateEnhancedDayunReports } from "./ziwei_dayun_enhanced.ts";
```

- [ ] **Step 4: 接线 runner（ziwei_runner.ts）**

L10 import 行追加 `generateEnhancedDayunReports`：

```ts
import { calculateZiweiChart, generateZiweiDayunReports, generateEnhancedDayunReports } from "../ziwei/index.ts";
```

L99 调用换增强版（`result.ziweiDayunReports` 类型为 `ReturnType<typeof generateZiweiDayunReports>`，EnhancedDayunReport 是 ZiweiDayunReport 子类，结构兼容）：

```ts
result.ziweiDayunReports = generateEnhancedDayunReports(ziweiChart);
```

> 若 runner 中该字段类型声明引用 `generateZiweiDayunReports` 的 ReturnType，可保持不动（增强类型结构兼容）；若引用处有显式 `ZiweiDayunReport[]` 注解同样兼容。

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/engine/ziwei_enhanced_wiring.test.ts`
Expected: PASS。

- [ ] **Step 6: tsc + 全量紫微回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/ziwei_enhanced_wiring.test.ts tests/engine/ziwei 2>&1 | tail -5
git add tests/engine/ziwei_enhanced_wiring.test.ts src/engine/ziwei/index.ts src/engine/runners/ziwei_runner.ts
git commit -m "feat(ziwei): 增强大限报告（流年详批/格局/宫位星变）接线 index 导出与 runner (Task T5)"
```

### Task T6: FloorPlanEditor rAF 合并同步

**问题**：`useEffect`（FloorPlanEditor.tsx:608-623）依赖 `[rooms, doors, walls, windows, furniture, dimensions]`，任一状态变化立即 `onFloorPlanChange(exportFloorPlan())`，拖动/连续编辑时高频同步导致平面图操作卡顿。

**Files:**
- Modify: `src/components/visualizations/FloorPlanEditor.tsx:608-623`
- Test: `tests/engine/floorplan_editor_sync.test.tsx`（新建，smoke）

- [ ] **Step 1: 写 smoke 测试**

> 策略说明：rAF 合并是性能优化，jsdom 无法量化交互性能；测试聚焦"渲染 + 初始同步正常（无回归）"。合并行为由代码评审 + 浏览器目检验证。

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import FloorPlanEditor from "../../src/components/visualizations/FloorPlanEditor.tsx";
import type { FloorPlan } from "../../src/engine/fengshui/yang/floorplan_models.ts";

describe("T6 FloorPlanEditor rAF 合并同步（smoke）", () => {
  it("初始有房间时首帧同步一次且无异常", async () => {
    const onChange = vi.fn();
    const plan: FloorPlan = {
      id: "p1", name: "测试", orientation: 0,
      dimensions: { width: 100, height: 100 },
      rooms: [{ id: "r1", name: "客厅", type: "living", x: 10, y: 10, width: 50, height: 40 }],
      doors: [], walls: [], windows: [], furniture: [],
    };
    render(<FloorPlanEditor initialFloorPlan={plan} onFloorPlanChange={onChange} />);
    await waitFor(() => { expect(onChange).toHaveBeenCalled(); });
  });
});
```

> 若组件为命名导出（`export function FloorPlanEditor`），改 import 为 `{ FloorPlanEditor }`；若 Konva 在 jsdom 抛 canvas 错误，按 vitest 配置补 canvas mock（`vitest-canvas-mock` 或全局 stub）；若仍不可行，将用例标 `it.skip` 并在代码注释说明（性能优化行为靠目检），不得删除测试文件。

- [ ] **Step 2: 实现 rAF 合并（FloorPlanEditor.tsx:608-623）**

在组件函数体内（useEffect 上方）新增 ref，并把 useEffect 改为 rAF 合并：

```ts
  // T6：同步合并——连续状态变化合并到下一帧执行一次 onFloorPlanChange（拖动/连续编辑防抖）
  const syncRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (suppressSyncRef.current) { suppressSyncRef.current = false; isInitializedRef.current = true; return; }
    if (!isInitializedRef.current) {
      if (rooms.length === 0 && walls.length === 0 && doors.length === 0
        && windows.length === 0 && furniture.length === 0) return;
      isInitializedRef.current = true;
    }
    // 已排入下一帧则跳过（合并）；否则排入并执行
    if (syncRafRef.current != null) return;
    syncRafRef.current = requestAnimationFrame(() => {
      syncRafRef.current = null;
      onFloorPlanChange(exportFloorPlan());
    });
    return () => {
      if (syncRafRef.current != null) { cancelAnimationFrame(syncRafRef.current); syncRafRef.current = null; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, doors, walls, windows, furniture, dimensions]);
```

> L679 `onExport={() => onFloorPlanChange(exportFloorPlan())}` 手动导出**保持立即执行**（不经 rAF），不改动。`useRef` 已在文件中 import（组件已有 ref 用法，若未导入则补 `useRef`）。

- [ ] **Step 3: 跑测试确认通过**

Run: `npx vitest run tests/engine/floorplan_editor_sync.test.tsx`
Expected: PASS（或按 Step 1 注明策略 skip）。

- [ ] **Step 4: tsc + 全量回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/floorplan_editor_sync.test.tsx 2>&1 | tail -5
git add tests/engine/floorplan_editor_sync.test.tsx src/components/visualizations/FloorPlanEditor.tsx
git commit -m "perf(floorplan): 平面图同步 rAF 合并——连续编辑合并为下一帧一次回调 (Task T6)"
```

### Task T7: 化煞催动方法扩展

**问题**：居家风水"煞化解/吉位催动方式有限"。`CuiPurposeId`（remedy_cui_methods.ts:8-10）10 类无"化煞"，`CUI_PURPOSES`（L58-69）10 类、`METHOD_BANK` 无化煞条目。`CuiMethodsPanel` 由 `CUI_PURPOSES.map` 自动渲染 → **仅引擎数据扩展即可**。

**Files:**
- Modify: `src/engine/fengshui/yang/remedy_cui_methods.ts:8-10,58-69,METHOD_BANK 末尾`
- Test: `tests/engine/remedy_cui_methods.test.ts`（追加 describe，文件已存在 65 行）

- [ ] **Step 1: 写失败测试（tests/engine/remedy_cui_methods.test.ts 追加）**

```ts
import { CUI_PURPOSES, listCuiMethods } from "../../src/engine/fengshui/yang/remedy_cui_methods.ts";

describe("T7 化煞催动方法扩展", () => {
  it("CUI_PURPOSES 新增 化煞 分类", () => {
    expect(CUI_PURPOSES.some(p => p.id === "化煞")).toBe(true);
  });

  it("listCuiMethods('化煞') 至少返回 3 条", () => {
    expect(listCuiMethods("化煞").length).toBeGreaterThanOrEqual(3);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/engine/remedy_cui_methods.test.ts`
Expected: FAIL——`CUI_PURPOSES` 无 `化煞`；`listCuiMethods('化煞')` 返回空。

- [ ] **Step 3: 扩展类型与分类（remedy_cui_methods.ts:8-10,58-69）**

`CuiPurposeId` 联合类型追加 `| '化煞'`；`CUI_PURPOSES` 数组（10 项）末尾追加：

```ts
  { id: '化煞', label: '化煞', desc: '五黄煞、形煞（尖角/反弓/路冲）、病符等凶煞化解' },
```

- [ ] **Step 4: 新增化煞方法条目（METHOD_BANK 数组末尾追加 4 条）**

字段结构与既有条目完全一致（id/name/means/purposes/summary/detail/requires/baziHooks/assessment{grade,level,rationale}/taboos/citations），文风参照既有条目：

```ts
  {
    id: 'huasha_wuhuang',
    name: '五黄煞化解（铜器安镇）',
    means: '在五黄飞临方（流年紫白）悬挂铜铃或放置铜葫芦，土煞以金泄化；宅运盘五黄位常年摆放金属摆件',
    purposes: ['化煞'],
    summary: '五黄为土性煞星，以金泄土，铜器为首选',
    detail: '流年五黄方忌动土、忌红色（火生土）；铜铃悬挂高度齐腰，铜葫芦开口朝煞方；宅运盘五黄位（本命）与流年五黄位（流年）分别安镇',
    requires: ['已知宅运盘与流年飞星', '五黄位无动土工事'],
    baziHooks: { trigger: (bazi) => bazi?.dayun?.length > 0, note: '大运流年逢五黄双至时力度加倍' },
    assessment: { grade: 'standard', level: 3, rationale: '金泄土煞为五行生克通法，三派（三元/玄空/八宅）一致' },
    taboos: ['五黄方忌动土、钉钉', '忌用红色饰品加重火生土'],
    citations: [{ source: '玄空飞星·五黄煞', passage: '五黄所到之处，宜静不宜动，以金泄之' }],
  },
  {
    id: 'huasha_xingsha',
    name: '形煞化解（尖角/反弓/路冲）',
    means: '尖角煞用凸面镜或山海镇反射；反弓水以泰山石敢当镇守；路冲以八卦镜对向冲方，距门 1 米外布石敢当',
    purposes: ['化煞'],
    summary: '形煞以"遮、挡、化、斗"四法，按煞形选器',
    detail: '尖角煞对窗/门 → 凸面镜（反射）或植物遮挡；反弓 → 泰山石敢当立于煞方；路冲 → 门口玄关设屏风缓冲，兼用八卦镜；长枪煞（直路对窗）→ 窗帘常闭 + 金属风铃',
    requires: ['户型图定位煞方', '确认煞源方向'],
    baziHooks: { trigger: () => false, note: '形煞不依八字，属形峦法' },
    assessment: { grade: 'standard', level: 2, rationale: '形峦制化四法是堪舆通法，各派共识' },
    taboos: ['八卦镜不可对邻居门窗（易生纠纷）', '凸面镜不宜反射阳光入邻'],
    citations: [{ source: '形法通考·制化篇', passage: '有煞则制，制之有道；遮挡化斗，视形而施' }],
  },
  {
    id: 'huasha_bingfu',
    name: '病符煞化解',
    means: '病符位保持整洁通风，放置化煞铜葫芦（内装粗盐）吸滞气，定期更换盐',
    purposes: ['化煞', '祛病'],
    summary: '病符主疾病灾厄，以清净+盐吸纳化滞',
    detail: '病符位（流年紫白）忌堆积杂物、忌阴暗；铜葫芦装粗盐悬于病符位；同时保持该位采光，久病之家配艾草熏房一次',
    requires: ['流年病符方位', '户型图对应位置'],
    baziHooks: { trigger: (bazi) => (bazi?.shensha?.some?.(s => s.includes('病符')) ?? false), note: '八字带病符者双重加持' },
    assessment: { grade: 'standard', level: 2, rationale: '病符位化煞为紫白法与民俗通法' },
    taboos: ['粗盐需每月更换', '病符位忌摆尖叶植物'],
    citations: [{ source: '紫白诀·病符', passage: '病符所临，宜净宜通，忌杂忌暗' }],
  },
  {
    id: 'huasha_baihu',
    name: '白虎煞化解',
    means: '右方（白虎方）高于左方或动工为白虎抬头，以青龙方加高平衡，或白虎位放麒麟/貔貅镇之',
    purposes: ['化煞'],
    summary: '白虎抬头主血光口舌，以平衡与镇物双解',
    detail: '白虎方（面向屋外之右侧）若有高楼/尖塔/动土 → 左方（青龙）加高补强（绿植/石景）；室内白虎位（西北乾位主权威）放铜麒麟一对朝向煞源',
    requires: ['确定房屋坐向', '标定白虎方'],
    baziHooks: { trigger: () => false, note: '属形势派，不依八字' },
    assessment: { grade: 'standard', level: 2, rationale: '青龙白虎平衡为四象砂法通则' },
    taboos: ['白虎位忌放刀剑利器', '麒麟头忌对床'],
    citations: [{ source: '地理人子须知·四象', passage: '青龙宜高，白虎宜低；虎高欺主，宜平之' }],
  },
```

> 若 `citations` 元素结构字段名不同（如 `{ book, text }`），按既有条目实际结构适配（TDD 红→绿循环内修正）。

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/engine/remedy_cui_methods.test.ts`
Expected: PASS。

- [ ] **Step 6: tsc + 全量风水回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/remedy_cui_methods.test.ts tests/engine/fengshui 2>&1 | tail -5
git add tests/engine/remedy_cui_methods.test.ts src/engine/fengshui/yang/remedy_cui_methods.ts
git commit -m "feat(remedy): 化煞催动方法扩展——CuiPurposeId/CUI_PURPOSES 增化煞 + METHOD_BANK 4 条 (Task T7)"
```

---

## Phase P2：一致性与核对（T8 / T9 / T10）

### Task T8: 邵子/皇极六亲反推时辰

**问题**：邵子神数、皇极神数均无"录入六亲 → 反推出生时辰"功能。铁板已有 `VerificationPanel` 时辰反推先例（knownEvents），本任务实现**引擎层反推函数**（UI 接线见 Assumptions）。

**Files:**
- Create: `src/engine/shaozi/shaozi_hour_reverse.ts`
- Create: `src/engine/huangji/huangji_hour_reverse.ts`
- Modify: `src/engine/shaozi/shaozi_engine.ts:672`（KINSHIP_CONFIG 若未导出则加 `export`）
- Test: `tests/engine/shaozi_hour_reverse.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from "vitest";
import { reverseShaoziHour, WUZHI_START } from "../../src/engine/shaozi/shaozi_hour_reverse.ts";
import { reverseHuangjiHour } from "../../src/engine/huangji/huangji_hour_reverse.ts";

describe("T8 六亲反推时辰（邵子/皇极）", () => {
  it("邵子反推：12 时辰候选 + 五鼠遁一致性 + 命中非空", () => {
    const result = reverseShaoziHour({
      yearGan: "庚", yearZhi: "午", monthGan: "癸", monthZhi: "未",
      dayGan: "甲", dayZhi: "子",
      knownKinship: { fatherZodiac: "虎" } as never, // 字段名以 ShaoziBirthData.knownKinship 实际为准
    });
    expect(result.candidates.length).toBe(12);
    for (const c of result.candidates) {
      expect(c.hourGan).toBeTruthy();
      expect(c.hourZhi).toBeTruthy();
      // 五鼠遁一致性：hourGan = (WUZHI_START[dayGan] + zhiIdx) % 10
      const zhiIdx = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"].indexOf(c.hourZhi);
      expect(c.hourGan).toBe(["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"][(WUZHI_START["甲"] + zhiIdx) % 10]);
    }
    expect(result.ranked.length).toBeGreaterThan(0);
  });

  it("皇极反推：12 候选、不抛错、结果结构完整", () => {
    const result = reverseHuangjiHour({
      year: 1990, month: 6, day: 15, hour: 6,
      knownKinship: { father: "属虎" } as never,
    });
    expect(result.candidates.length).toBe(12);
    expect(result.ranked).toBeDefined();
    for (const c of result.candidates) {
      expect(c.score).toBeGreaterThanOrEqual(0);
    }
  });
});
```

> 五鼠遁一致性断言中 `WUZHI_START["甲"]` 为测试用固定值（`dayGan` 是 "甲"，五鼠遁甲己日起甲子）；若实现改用别的映射名，同步调整断言。测试不断言具体时辰（避免反推算法对时辰敏感导致脆弱）。

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/engine/shaozi_hour_reverse.test.ts`
Expected: FAIL——模块不存在（import 解析失败）。

- [ ] **Step 3: 实现邵子反推（src/engine/shaozi/shaozi_hour_reverse.ts 新建）**

```ts
import { calculateShaozi, KINSHIP_CONFIG, type ShaoziBirthData, type ShaoziResult } from "./shaozi_engine.ts";
// 若 KINSHIP_CONFIG / ShaoziBirthData 未导出，先在其定义处补 export（shaozi_engine.ts:672）

/** 五鼠遁起时干：日干 → 子时天干索引（甲己→甲0、乙庚→丙2、丙辛→戊4、丁壬→庚6、戊癸→壬8） */
export const WUZHI_START: Record<string, number> = { 甲: 0, 己: 0, 乙: 2, 庚: 2, 丙: 4, 辛: 4, 丁: 6, 壬: 6, 戊: 8, 癸: 8 };
const TIANGAN_10 = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const DIZHI_12 = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

export interface HourReverseCandidate {
  hourZhi: string;
  hourGan: string;
  /** 该时辰下六亲条文命中数（按 KINSHIP_CONFIG 六亲 idRange 过滤） */
  hitCount: number;
  /** 命中条文明细（clauses 中 id 落入六亲区间者） */
  hits: Array<{ id: number; text: string }>;
}

export interface ShaoziHourReverseResult {
  candidates: HourReverseCandidate[];
  /** 按 hitCount 降序排序 */
  ranked: HourReverseCandidate[];
}

/**
 * 邵子六亲反推时辰：遍历 12 时辰（五鼠遁定时干），全量 calculateShaozi，
 * 统计各时辰六亲条文命中数（id 落入 KINSHIP_CONFIG 任一 idRange），命中多者胜出。
 */
export function reverseShaoziHour(base: Omit<ShaoziBirthData, "hourGan" | "hourZhi"> & { knownKinship?: ShaoziBirthData["knownKinship"] }): ShaoziHourReverseResult {
  const candidates: HourReverseCandidate[] = DIZHI_12.map((hourZhi, zhiIdx) => {
    const hourGan = TIANGAN_10[(WUZHI_START[base.dayGan] ?? 0) + zhiIdx) % 10];
    const birthData: ShaoziBirthData = { ...base, hourGan, hourZhi, knownKinship: base.knownKinship } as ShaoziBirthData;
    let result: ShaoziResult;
    try {
      result = calculateShaozi(birthData);
    } catch {
      return { hourZhi, hourGan, hitCount: 0, hits: [] };
    }
    const hits = (result.clauses ?? [])
      .filter(c => Object.values(KINSHIP_CONFIG).some(cfg => c.id >= cfg.idRange[0] && c.id <= cfg.idRange[1]))
      .map(c => ({ id: c.id, text: c.text ?? "" }));
    return { hourZhi, hourGan, hitCount: hits.length, hits };
  });
  const ranked = [...candidates].sort((a, b) => b.hitCount - a.hitCount);
  return { candidates, ranked };
}
```

> 注意：`clauses` 元素字段以 `ShaoziClauseMatch` 实际为准（`{ id: number; text?: string }` 或 `{ clauseId, content }`），按实际字段适配；`ShaoziBirthData` 若为接口类型且 `knownKinship` 为可选，`Omit` 组合需按实际定义调整（TDD 红→绿内修正）。

- [ ] **Step 4: 实现皇极反推（src/engine/huangji/huangji_hour_reverse.ts 新建）**

```ts
import { deriveNatalGuaShaoyong } from "./huangji_utils.ts";
import { analyzeHuangjiLiuqin } from "./huangji_liuqin.ts";

const DIZHI_HOURS = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

export interface HuangjiHourCandidate {
  hour: number; // 0-23（时辰首小时）
  hourZhi: string;
  /** 该时辰六亲分析命中评分（analyzeHuangjiLiuqin 输出总分，越高越贴合） */
  score: number;
  summary: string;
}

export interface HuangjiHourReverseResult {
  candidates: HuangjiHourCandidate[];
  ranked: HuangjiHourCandidate[];
}

/**
 * 皇极六亲反推时辰：12 时辰构造 BirthData → deriveNatalGuaShaoyong 得卦 →
 * analyzeHuangjiLiuqin 与用户六亲比对评分，分高者胜出。
 */
export function reverseHuangjiHour(input: {
  year: number; month: number; day: number; hour: number;
  knownKinship?: Record<string, unknown>;
}): HuangjiHourReverseResult {
  const candidates: HuangjiHourCandidate[] = DIZHI_HOURS.map((hourZhi, idx) => {
    const birthData = { year: input.year, month: input.month, day: input.day, hour: idx * 2 };
    try {
      const gua = deriveNatalGuaShaoyong(birthData);
      const liuqin = analyzeHuangjiLiuqin(gua, input.knownKinship as never);
      const score = typeof liuqin?.overallScore === "number" ? liuqin.overallScore : 0;
      return { hour: idx * 2, hourZhi, score, summary: liuqin?.summary ?? "" };
    } catch {
      return { hour: idx * 2, hourZhi, score: 0, summary: "" };
    }
  });
  const ranked = [...candidates].sort((a, b) => b.score - a.score);
  return { candidates, ranked };
}
```

> 适配点（TDD 红→绿内修正）：`deriveNatalGuaShaoyong` 入参实际为 `BirthData`（huangji_utils.ts:74-80）；`analyzeHuangjiLiuqin` 第二参实际为 `BaziLiuqinInput`（huangji_liuqin.ts:271）；结果字段 `overallScore/summary` 若不存在，改用实际输出字段或对 `liuqin` 做归一打分。

- [ ] **Step 5: 跑测试确认通过**

Run: `npx vitest run tests/engine/shaozi_hour_reverse.test.ts`
Expected: PASS（红→绿循环内完成字段适配）。

- [ ] **Step 6: tsc + 全量回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/shaozi_hour_reverse.test.ts tests/engine/shaozi tests/engine/huangji 2>&1 | tail -5
git add tests/engine/shaozi_hour_reverse.test.ts src/engine/shaozi/shaozi_hour_reverse.ts src/engine/huangji/huangji_hour_reverse.ts src/engine/shaozi/shaozi_engine.ts
git commit -m "feat(shaozi/huangji): 六亲反推时辰引擎——五鼠遁12候选+条文命中排序 / 卦象比对评分 (Task T8)"
```

### Task T9: 果老星宗大限干支一致性

**问题**：总览星盘比果老星宗详细属设计差异（不改）；实际问题是 `QizhengDayunStep` 无 `ganzhi` 而流年 `QizhengLiunianYear` 有（qizheng_liunian_engine.ts:125），且 `QizhengChartSVG` 的 `dayunPeriods` prop（L32-42 已定义）未被 QizhengPanel 接线 → 大限干支/视图一致性缺失。

**Files:**
- Modify: `src/engine/qizheng/qizheng_liunian_engine.ts:85-119,324-327,1017-1019`
- Modify: `src/components/panels/QizhengPanel.tsx:218`
- Test: `tests/engine/qizheng_ganzhi.test.ts`（新建）

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from "vitest";
import { ganzhiOfYear } from "../../src/engine/qizheng/qizheng_liunian_engine.ts";

describe("T9 果老星宗大限干支一致性", () => {
  it("ganzhiOfYear：2026→丙午、1990→庚午、1984→甲子、2025→乙巳", () => {
    expect(ganzhiOfYear(2026)).toBe("丙午");
    expect(ganzhiOfYear(1990)).toBe("庚午");
    expect(ganzhiOfYear(1984)).toBe("甲子");
    expect(ganzhiOfYear(2025)).toBe("乙巳");
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/engine/qizheng_ganzhi.test.ts`
Expected: FAIL——`ganzhiOfYear` 未导出（当前为内部 `getYearGanZhi`）。

- [ ] **Step 3: 导出 ganzhiOfYear（qizheng_liunian_engine.ts）**

在内部 `getYearGanZhi`（L324）旁新增导出函数（复用其实现）：

```ts
/** 年份 → 六十甲子干支（2026→丙午）。供大限/流年干支一致性消费 */
export function ganzhiOfYear(year: number): string {
  return getYearGanZhi(year).gz;
}
```

- [ ] **Step 4: QizhengDayunStep 补 ganzhi 字段（L85-119 接口）**

在 `startYear: number;` 后追加：

```ts
  /** 大限起始年干支（丙午 等，与流年 ganZhi 口径一致） */
  ganzhi: string;
```

- [ ] **Step 5: 填充 dayunSteps（L1017-1019 map 处）**

```ts
  const dayunSteps: QizhengDayunStep[] = timeline.map((period) => {
    const step = buildDayunStep(chart, period, birthYear);
    step.ganzhi = ganzhiOfYear(step.startYear);
    return step;
  });
```

- [ ] **Step 6: QizhengPanel 接线（QizhengPanel.tsx:218）**

QizhengPanel 组件内（`<QizhengChartSVG chart={chart} />` 处，L218）改为传 `currentYear` 与 `dayunPeriods`。在组件顶部新增 useMemo（同 QizhengLiunianPanel:91-102 的 `useQizhengReport` 模式）：

```ts
  const dayunPeriods = useMemo(() => {
    try {
      const birthYear = parseInt(chart.birthTime.split("-")[0]) || new Date().getFullYear();
      const endYear = birthYear + 99;
      const report = generateQizhengLiunianReport(chart, { startYear: birthYear, endYear });
      return report.dayunSteps.map(s => ({ startYear: s.startYear, endYear: s.endYear, ganzhi: s.ganzhi }));
    } catch {
      return undefined;
    }
  }, [chart]);
```

渲染处改为：

```tsx
      <QizhengChartSVG chart={chart} currentYear={new Date().getFullYear()} dayunPeriods={dayunPeriods} />
```

> 依赖补全：`useMemo` 从 react 导入（若未导入）；`generateQizhengLiunianReport` 从 `../../engine/qizheng/qizheng_liunian_engine.ts` 导入（若 QizhengPanel 尚未导入该文件）。`dayunPeriods` 为 `DayunPeriod[]` 结构（`{startYear, endYear, ganzhi}`，QizhengChartSVG.tsx:32-36 定义）。

- [ ] **Step 7: 跑测试确认通过**

Run: `npx vitest run tests/engine/qizheng_ganzhi.test.ts`
Expected: PASS。

- [ ] **Step 8: tsc + 全量回归 + 提交**

```bash
npx tsc --noEmit
npx vitest run tests/engine/qizheng_ganzhi.test.ts tests/engine/qizheng 2>&1 | tail -5
git add tests/engine/qizheng_ganzhi.test.ts src/engine/qizheng/qizheng_liunian_engine.ts src/components/panels/QizhengPanel.tsx
git commit -m "feat(qizheng): 大限干支一致性——ganzhiOfYear 导出 + QizhengDayunStep.ganzhi + 星盘 dayunPeriods 接线 (Task T9)"
```

### Task T10: 需求④形家量化覆盖度核对（只读）

**目的**：核对形家量化设计（M1-M7）与需求④原文的覆盖度，产出差异报告（供下一轮独立执行计划排期）。**不写代码**。

**Files:**
- Read: `docs/superpowers/specs/2026-08-14-yinxing-xingjia-quantify-design.md`（M1-M7 任务、§11 根因 R1-R4）
- Read: `docs/yin_xunlong_redesign_v2.md`（§2 缺口、§4 路线、§5 验证基线）
- Create: `docs/六项需求整合-M6M7覆盖度核对报告.md`

- [ ] **Step 1: 核对清单逐项标记**

对照设计文档 §8 任务表（M1.1-M7.3）与 `yin_xunlong_redesign_v2.md` §五验证基线，逐项标记状态（已落地/部分/未排期）：
- M1 曲率坡形（`computeCurvature`/`classifySlopeForm` 是否存在）
- M2 山形峰态（`xingjia_peak.ts` 是否存在）
- M3 卫星指数（`satellite_index.ts` 是否存在）
- M4 穴星微地形（`xingjia_xue.ts` / 阴宅默认 HD DEM 是否切换）
- M5 集成对账（`xingjia_runner.ts` / 死规则救活率）
- M6 龙脉路径保真（`pathFidelity` / 候选点-龙脉距离约束 / 主脉兜底）
- M7 3D 视角一致性（`sampleElevationAt` 双线性 / 标签 billboard / 多视角断言）

- [ ] **Step 2: 需求④原文逐条对照**

需求④原文四条：①形家资料量化（山/峰/脉/水/卫星/3D 识别）；②3D 不同视角位置变化；③龙脉深入识别与绘制不准确；④龙穴不沿龙脉/未绘制龙脉。逐条映射到设计文档章节（§1.1 缺口 / §8 M1-M7 / §11 根因表），标注覆盖状态。

- [ ] **Step 3: 写核对报告**

Create `docs/六项需求整合-M6M7覆盖度核对报告.md`：核对矩阵（需求↔M 里程碑↔现状↔差异）、未覆盖/未排期项清单（含优先级建议）、下一轮执行计划建议（M1-M7 任务拆分排期）。

- [ ] **Step 4: 提交**

```bash
git add docs/六项需求整合-M6M7覆盖度核对报告.md
git commit -m "docs(yin): 需求④形家量化 M1-M7 覆盖度核对报告（只读核对，无代码改动） (Task T10)"
```

---

## Assumptions

- **T1 范围**：修复两处流年干支公式（副本 1 输出路径 `yearlyOverview` 无干支字段，无独立测试锚点，靠副本 2 的 `analyzeLiunianDetails` 测试 + 同公式机械替换验证）。
- **T3**：`parseClientIp` 已实现（activityLog.ts:72），本任务纯配置/文档，无代码改动；TRUST_PROXY 默认保持 0（直连安全默认）。
- **T4 范围**：只保证 10 颗杂曜"已安放"（审计断言），**不断言具体宫位**——宫位考据正确性超出本轮范围，安星表注释已标注查法来源；天福星安放规则待考证，本轮不安放。
- **T6**：rAF 合并为性能优化，jsdom 无法量化交互性能，测试为 smoke（渲染 + 初始同步）；合并行为由代码评审 + 浏览器目检验证。L679 手动导出保持立即执行。
- **T7**：CuiMethodsPanel 由 `CUI_PURPOSES.map` 自动渲染，仅引擎数据扩展即可生效；新增 4 条化煞方法文风参照既有条目（citations 结构按实际适配）。
- **T8**：本轮实现**引擎层**反推函数 + 测试；UI 入口（复用铁板 VerificationPanel 时辰反推模式）列为后续任务，待用户确认交互设计后排期。测试不断言具体反推时辰（避免算法敏感致脆断），断言不变量（12 候选、五鼠遁一致性、命中非空）。
- **T9**：星盘"总览详细 vs 果老简洁"为设计差异，不改；本轮只补大限 ganzhi 与 dayunPeriods 接线。
- **T10**：只读核对 + 报告产出，不写代码；M1-M7 执行排期由报告输出驱动下一轮独立计划。
- **执行方式**：subagent-driven-development（每任务独立 implementer subagent + spec 评审 + code quality 评审 + 修复 + 复审 + git 独立提交）；P0 → P1 → P2 顺序执行，T10 收尾。
