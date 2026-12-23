# 五维深度优化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一次性解决用户提出的 5 大问题：① 收款码后台配置 UI；② 用户 IP 获取与地域归属展示；③ 龙脉节点稳定性/平滑度 + 点穴/外煞深度优化；④ 301 神煞全量库 + 大运上运下运细分；⑤ 五行生克关系图重设计。

**Architecture:** 按"后端数据层 → 引擎算法 → 前端展示"三层递进。收款码/IP 为纯后端+后台 UI；龙脉/点穴为引擎算法；神煞为数据驱动（新建 301 神煞库 + 统一计算入口）；关系图为前端可视化重设计。

**Tech Stack:** TypeScript、Express、React + Vite、SVG、Leaflet、vitest

---

## 背景评估（T0 已完成，根因已定位）

1. **收款码**：后端 config_store.ts 的 PaymentConfig + 白名单 + admin.ts config 端点已完备；缺 SettingsTab 收款区块 UI。
2. **IP**：activityLog.ts 中间件解析能力完备；缺 UserRow.ip/ipRegion 字段、注册/登录落库、后台列表展示。
3. **龙脉**：节点数随 DEM 分辨率漂移（minPathLength/flowThreshold 自适应导致时多时少）；limitTurns 硬截断 + Catmull-Rom 插值坐标错位导致节点少且不平滑。点穴已有五维评分但缺穿心/天斩/凹风等外煞与 24 山向精确校验。
4. **神煞**：散落 6+ 处共 <40 种，距 301（吉56/中38/灾92/婚恋26/关煞89）差距巨大；majorLucks 10 年一运无上运/下运细分。
5. **关系图**：BaziRelationGraph.tsx 单一大 SVG 堆叠天干地支层/大运/流年/五行环，拥挤且无神煞十神动态关系。

---

## 文件结构

| 文件 | 责任 |
|---|---|
| `server/data_store.ts` | UserRow 增加 ip/ipRegion；sanitize 透传 |
| `server/routes/auth.ts` | register/login 落 IP 与地域 |
| `server/routes/admin.ts` | AdminUserView 增加 ip/ipRegion；用户列表返回 |
| `src/components/admin/SettingsTab.tsx` | 新增"收款配置"区块 |
| `src/components/admin/UsersTab.tsx` | 新增 IP/地域展示（列表列 + 详情） |
| `src/engine/fengshui/yin/dragon_vein.ts` | 龙脉节点稳定性（固定采样/峰值去抖/路径重采样） |
| `src/engine/fengshui/yin/point_selection.ts` | 外煞扩展（穿心/天斩/凹风/路冲分级）+ 向校验 |
| `src/engine/bazi/shensha_lib.ts` | **新建** 301 神煞全量库（统一数据源） |
| `src/engine/bazi/shensha_calc.ts` | **新建** 统一神煞计算入口（原局/大运/流年/小运） |
| `src/engine/bazi/bazi_dayun_detail.ts` | 上运/下运（前5后5）细分 + 十神主管 |
| `src/components/BaziRelationGraph.tsx` | 关系图重设计（多视图分层） |
| `tests/...` | 各任务配套测试 |

---

### Task 1: 收款码后台配置 UI

**Files:**
- Modify: `src/components/admin/SettingsTab.tsx`
- Test: `tests/server/config_store.test.ts`（已有，回归）

- [ ] **Step 1: 在 SettingsTab.tsx 新增"收款配置"区块**

在 license 区块之后插入表单区块，字段与 `PaymentConfig` 对齐：

```tsx
{/* 收款配置（PaymentConfig） */}
<div className="rounded-lg bg-theme-inset/60 border border-theme/60 p-3 space-y-1.5">
  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
    <QrCode className="w-3.5 h-3.5 text-amber-400" /> 收款配置（pay）
    <span className="text-[10px] text-slate-500 ml-auto">前台"收款渠道"页展示 · 敏感字段后台不回显</span>
  </div>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
    <div className="space-y-1">
      <label className="text-[10px] text-slate-400">个人收款码图片地址（personalQrImage，可留空）</label>
      <Input value={form.personalQrImage ?? ''} onChange={e => setForm(f => ({ ...f, personalQrImage: e.target.value }))}
        placeholder="https://.../qr.png 或 /uploads/qr.png" className="w-full text-xs" />
      <label className="text-[10px] text-slate-400">收款备注文案（personalQrText，可留空）</label>
      <Input value={form.personalQrText ?? ''} onChange={e => setForm(f => ({ ...f, personalQrText: e.target.value }))}
        placeholder="如：微信扫码付款后，请备注您的设备ID" className="w-full text-xs" />
    </div>
    <div className="space-y-1">
      <label className="text-[10px] text-slate-400">确认模式（confirmMode）</label>
      <select value={form.confirmMode ?? 'grant'} onChange={e => setForm(f => ({ ...f, confirmMode: e.target.value as 'grant' | 'code' }))} className={inputCls}>
        <option value="grant">直接授权（grant）</option>
        <option value="code">生成兑换码（code）</option>
      </select>
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="text-[10px] text-slate-400">默认天数（defaultDays）</label>
          <Input type="number" min={1} max={3650} value={form.defaultDays ?? 30}
            onChange={e => setForm(f => ({ ...f, defaultDays: Number(e.target.value) }))} className="w-full text-xs" />
        </div>
        <div className="flex-1">
          <label className="text-[10px] text-slate-400">默认次数（defaultQuota）</label>
          <Input type="number" min={1} max={100000} value={form.defaultQuota ?? 100}
            onChange={e => setForm(f => ({ ...f, defaultQuota: Number(e.target.value) }))} className="w-full text-xs" />
        </div>
      </div>
    </div>
  </div>
</div>
```

要求：`save()` 合并进 patch 对象（`payment: { ... }`），与现有 save 逻辑一致；form state 增加 `payment` 子对象，读取时从 `cfg.payment ?? {}` 填充；import QrCode icon。

- [ ] **Step 2: 验证保存链路**

手动/端点验证：`POST /api/admin/config` body 含 `payment.personalQrImage` → `saveConfig` 白名单接受 → `GET /api/admin/config` 返回脱敏视图含 payment 字段 → 前台 `/api/license/pay/info` 返回 enabled:true 且含图/文案。

- [ ] **Step 3: 回归**

Run: `npx vitest run tests/server/config_store.test.ts tests/server/license_pay.test.ts tests/server/admin.test.ts`
Expected: 全部 PASS

- [ ] **Step 4: 提交**

```bash
git add src/components/admin/SettingsTab.tsx
git commit -m "feat(admin): 后台收款配置区块（个人收款码图/文案/确认模式/默认天数次数）"
```

---

### Task 2: 用户 IP 获取与地域归属展示

**Files:**
- Modify: `server/data_store.ts`（UserRow + ip/ipRegion）
- Modify: `server/routes/auth.ts`（register/login 落 IP）
- Modify: `server/routes/admin.ts`（AdminUserView + 列表/详情返回）
- Modify: `src/components/admin/UsersTab.tsx`（展示）
- Test: `tests/server/auth.test.ts`（新增用例）

- [ ] **Step 1: UserRow 扩展**

```ts
/** 注册/最近登录 IP（服务端解析，不采信客户端上报；可选字段，旧数据零迁移） */
ip?: string;
/** IP 归属（服务端解析，县级精度尽力而为；可选字段） */
ipRegion?: string;
/** 最近登录时间 */
lastLoginAt?: number;
```

sanitize 校验 `typeof v.ip === 'string'` 可选。

- [ ] **Step 2: auth.ts register/login 落 IP**

复用 `activityLog.ts` 导出的 `parseClientIp` + `resolveIpRegion`（若未导出则导出）：

```ts
import { parseClientIp, resolveIpRegion } from '../middleware/activityLog.ts';
// register 内 createUser 前：
const ip = parseClientIp(req);
const ipRegion = await resolveIpRegion(ip); // 异步，缓存命中零延迟
const user = createUser(store, { name, phone, email, source, passwordHash: hashPassword(password), ip, ipRegion });
// login 内更新：
user.ip = ip; user.ipRegion = await resolveIpRegion(ip); user.lastLoginAt = Date.now();
```

注意：resolveIpRegion 可能失败返回 ''，需容忍。login 分支需找到用户对象后再写。

- [ ] **Step 3: AdminUserView + 展示**

AdminUserView 增加 `ip?: string; ipRegion?: string; lastLoginAt?: number`；UsersTab 详情区加"IP/地域"行、列表加"地域"列（ipRegion 或 '-'）。

- [ ] **Step 4: 测试**

新增：注册后 `/api/admin/users` 返回 ipRegion；login 后 lastLoginAt 更新。复用 withServer + 测试注入 `setRegionResolverForTest`（活动日志已有）。

- [ ] **Step 5: 回归 + 提交**

Run: `npx vitest run tests/server/auth.test.ts tests/server/admin.test.ts`
```bash
git add server/data_store.ts server/routes/auth.ts server/routes/admin.ts src/components/admin/UsersTab.tsx tests/server/auth.test.ts
git commit -m "feat(auth): 用户注册/登录落 IP 与地域归属，后台用户列表展示"
```

---

### Task 3: 龙脉节点稳定性与平滑度修复

**Files:**
- Modify: `src/engine/fengshui/yin/dragon_vein.ts`
- Test: `tests/engine/dragon_vein_quality.test.ts`（扩展）

- [ ] **Step 1: 峰值去抖 + 固定采样重采样**

根因修复三件套：
1. `findLocalPeaks` 增加"峰值最小间距"约束（如 ≥2 网格单位非极大抑制），消除流动峰值抖动；
2. 提取后统一 `resamplePathByDistance(path, fixedSpacing)`（按固定地理间距重采样，如 250m 一节点），使节点密度与 DEM 分辨率解耦——**这是"时多时少"的核心修复**；
3. `limitTurns` 后改用 `smoothPath` 的**重采样版**（对插值结果再次按固定间距取点），保证绘制节点稳定。

- [ ] **Step 2: 转折点坐标修正**

`renderMainVein` 中关键转折点标记改为"先平滑后标记"：在平滑路径上重新计算 `isTurningPoint`，取平滑后坐标；将 circleMarker 半径从 3.5 提到 5、增加 45° 转折阈值自适应（点数少时阈值降到 30° 保证有标记）。

- [ ] **Step 3: 测试**

新增断言：同一 DEM 不同分辨率（30m/60m/90m 重采样）下主脉节点数波动 < 20%；固定间距重采样后相邻段距离标准差 < 间距的 10%。

- [ ] **Step 4: 提交**

```bash
git add src/engine/fengshui/yin/dragon_vein.ts tests/engine/dragon_vein_quality.test.ts
git commit -m "fix(fengshui): 龙脉节点稳定性——峰值去抖+固定间距重采样+转折点坐标修正"
```

---

### Task 4: 点穴与外煞识别深度优化

**Files:**
- Modify: `src/engine/fengshui/yin/point_selection.ts`
- Modify: `src/components/visualizations/TerrainMap.tsx`（外煞标注层）
- Test: `tests/engine/fengshui/...`（点穴外煞专项）

- [ ] **Step 1: 外煞扩展**

在 `scorePoint` 评分链中新增：
1. **穿心煞**：道路/水线近 90° 垂直穿过穴场前明堂（<100m）；
2. **天斩煞**：两建筑/两崖壁夹缝正对穴场（DEM 陡峭双峰 + 缝隙方向对穴）；
3. **凹风/风口**：穴场四周 8 方位中 ≥2 个方位连续 2 格以上高程显著低于平均（山坳开口）→ 判定凹风，扣分 + 提示"藏风不足"；
4. **路冲分级**：现有直冲改为三级（<50m 重 / 50-150m 中 / 150-300m 轻）；
5. **向校验**：`preciseFacing` 与龙脉入首方向夹角 >45° 时提示"向不合龙"。

输出统一为 `pitfalls` 数组 + 结构化 `shaDetected: { type; name; severity; distance }[]` 供前端标注。

- [ ] **Step 2: 外煞可视化**

TerrainMap 穴位层：将 shaDetected 以红色警示图标（⚠️ + 名称）标注在穴点到煞源连线中点；popup 内列出全部煞类。

- [ ] **Step 3: 测试**

构造合成 DEM 场景：a) 明堂前垂直道路 → 断言命中穿心；b) 双峰夹缝对穴 → 命中天斩；c) 缺口方位 → 命中凹风；d) 龙脉入首与朝向夹角 → 触发向不合龙。

- [ ] **Step 4: 提交**

```bash
git add src/engine/fengshui/yin/point_selection.ts src/components/visualizations/TerrainMap.tsx
git commit -m "feat(fengshui): 外煞扩展（穿心/天斩/凹风/路冲分级/向校验）+ 地图标注"
```

---

### Task 5: 301 神煞全量库与计算排查

**Files:**
- Create: `src/engine/bazi/shensha_lib.ts`（301 条数据）
- Create: `src/engine/bazi/shensha_calc.ts`（统一计算入口）
- Test: `tests/engine/bazi/shensha_lib.test.ts`

- [ ] **Step 1: 新建 301 神煞数据源**

```ts
export interface ShenshaDef {
  id: string;            // 如 's001'
  name: string;          // 如 '天乙贵人'
  category: 'ji' | 'neutral' | 'xiong' | 'marriage' | 'children'; // 吉/中性/灾煞/婚恋/小儿关煞
  scope: 'natal' | 'dayun' | 'liunian' | 'xiaoyun' | 'all';       // 作用范围
  base?: string;         // 推算基准：日干/年支/月支/日支 等
  method: string;        // 推算规则描述（供实现）
  meaning: string;       // 应事释义
  score?: number;        // 基准分值
}
export const SHENSHA_LIB: ShenshaDef[] = [ /* 301 条：吉56/中性38/灾92/婚恋26/关煞89 */ ];
export const SHENSHA_NAMES = new Set(SHENSHA_LIB.map(s => s.name));
```

数据填充按用户指定分类计数，每条含推算 method（地支三合/干禄/对冲/神煞歌诀等）。

- [ ] **Step 2: 统一计算入口**

```ts
export interface ShenshaResult { id: string; name: string; category: ShenshaDef['category']; trigger: string; scope: 'natal' | 'dayun' | 'liunian' | 'xiaoyun'; }
export function calcShensha(opts: {
  scope: 'natal' | 'dayun' | 'liunian' | 'xiaoyun';
  gan?: string; zhi?: string;                    // 待查柱
  year: BaziChart['year']; month: BaziChart['month']; day: BaziChart['day']; hour: BaziChart['hour'];
}): ShenshaResult[]
```

对每个 scope 遍历 SHENSHA_LIB 中 scope 匹配项，按 method 规则计算命中。原局（natal）查四柱干支；大运查运干支；流年查年干支；小运查小运干支。返回结果供各消费方替换现有零散实现（bazi_annual_reading/bazi_dayun_full_report/lifecycle_engine/geju_dayun_interaction 渐进替换）。

- [ ] **Step 3: 计算正确性排查**

对照现有实现差异点逐一核对：
- 天乙贵人（阴阳贵分法：甲戊庚牛羊、乙己鼠猴乡…）与现有 getTianyi 是否一致
- 羊刃映射（阳干顺数 12 位、阴干禄前一位）与 YANG_REN_MAP 核对
- 桃花（咸池）、驿马三合局、华盖、将星、劫煞、灾煞 六组三合局映射核对
- 红鸾/天喜/大耗 对冲公式核对
新增测试：对 60 甲子全量遍历，断言原局神煞命中数落在 [0, 15] 合理区间且无重复 id。

- [ ] **Step 4: 提交**

```bash
git add src/engine/bazi/shensha_lib.ts src/engine/bazi/shensha_calc.ts tests/engine/bazi/shensha_lib.test.ts
git commit -m "feat(bazi): 301 神煞全量库（吉56/中性38/灾92/婚恋26/关煞89）+ 统一计算入口"
```

---

### Task 6: 大运上运下运细分 + 大运流年神煞十神详细评估

**Files:**
- Modify: `src/engine/bazi/bazi_dayun_detail.ts`
- Modify: `src/engine/bazi/bazi_annual_reading.ts`
- Modify: `src/engine/bazi/geju_dayun_interaction.ts`
- Modify: `src/engine/lifecycle_engine.ts`
- Test: `tests/engine/bazi/dayun_split.test.ts`

- [ ] **Step 1: 上运/下运模型**

```ts
export interface DayunHalf {
  half: 'shang' | 'xia';           // 上运=天干主前5年，下运=地支主后5年
  years: [number, number];         // 相对大运起点的年偏移 [0-4] / [5-9]
  gan?: string; zhi?: string;
  dominantTenGod: string;          // 主管十神
  shensha: ShenshaResult[];
}
export function splitDayunHalves(luckGanzhi: string, natal: BaziChart): [DayunHalf, DayunHalf]
```

规则：上运主管天干（其十神、神煞），下运主管地支（地支藏干十神加权、地支神煞）。10 年大运整体结论保留（与流年不冲突），新增 5+5 细分层。

- [ ] **Step 2: 消费方接入**

- `bazi_dayun_detail.ts`：每运详情内嵌 halves 数组，含主管十神、主要神煞、应事重点；
- `bazi_annual_reading.ts`：年度阅读中标注当年所在 half（前5/后5）及对应主管十神；
- `geju_dayun_interaction.ts`：流年-大运交互评分时先判定流年落在哪个 half，用该 half 主管十神参与"大运主导"判定；
- `lifecycle_engine.ts`：大运分析输出 halves。

- [ ] **Step 3: 测试**

断言：每运 halves[0].years=[0,4] 天干为主、halves[1].years=[5,9] 地支为主；某流年 age 落在运内前半 → 该年 tenGod 由天干主导；跨年边界（第 5→6 年）主管十神切换。

- [ ] **Step 4: 提交**

```bash
git add src/engine/bazi/bazi_dayun_detail.ts src/engine/bazi/bazi_annual_reading.ts src/engine/bazi/geju_dayun_interaction.ts src/engine/lifecycle_engine.ts tests/engine/bazi/dayun_split.test.ts
git commit -m "feat(bazi): 大运上运下运细分（天干前5年/地支后5年）+ 主管十神神煞详细评估"
```

---

### Task 7: 五行生克关系图重设计

**Files:**
- Modify: `src/components/BaziRelationGraph.tsx`（或拆分为多组件）
- Test: `tests/` 渲染冒烟（可选）

- [ ] **Step 1: 布局重设计**

废弃单图堆叠，改为**标签页/分栏多视图**（用户诉求：详细全面、容易查看动态逻辑）：

| 视图 | 内容 |
|---|---|
| **原局全景** | 四柱干支 + 十神 + 原局神煞 + 天干五合/地支六合/三合/六冲/三刑/害 关系线 + 五行环（生克） |
| **大运纵览** | 时间轴横排：每运一格（干支 + 十神 + 主管神煞 + 上运/下运分段条），命盘为固定中轴，连线表示运↔命冲合 |
| **流年详析** | 选中某年后：流年干支 ↔ 大运干支 ↔ 命盘四柱 三层关系矩阵（生/克/合/冲/刑/害/破 各色），神煞徽章排列，十神标注 |
| **冲克总览** | 全部大运流年与命盘四柱的冲克矩阵（行=柱位，列=各运年，单元格色块） |

每视图独立 SVG 视口，控制信息密度；顶部 Tab 切换；支持选中联动（选中大运 → 流年视图预填该运范围）。

- [ ] **Step 2: 关系数据增强**

`detectAll` 扩展：增加 地支三合（申子辰/寅午戌/巳酉丑/亥卯未）、三刑（寅巳申/丑戌未/子卯）、六害（子未/丑午/寅巳/卯辰/申亥/酉戌）、破（子酉/卯午/辰丑/巳申/未戌/寅亥）；天干五合/相冲已有。神煞徽章复用 Task 5 的 shensha_calc。

- [ ] **Step 3: 提交**

```bash
git add src/components/BaziRelationGraph.tsx
git commit -m "feat(visual): 五行生克关系图重设计——原局全景/大运纵览/流年详析/冲克总览多视图"
```

---

### Task 8: 全量验证与回归

- [ ] **Step 1**: `npm run typecheck` 无错误
- [ ] **Step 2**: `npx vitest run` 全量 PASS
- [ ] **Step 3**: `npm run build` 构建通过
- [ ] **Step 4**: 五问题逐项人工核验清单（收款码后台可见、用户列表见地域、龙脉节点稳定、301 神煞生效、关系图多视图可切换）
- [ ] **Step 5**: 复盘 + 记忆更新

---

## 测试计划

每任务配套单测（tests/engine 或 tests/server）；T8 全量回归 + 类型检查 + 构建验证。龙脉质量用现有 dragon_vein_quality.test.ts 扩展；神煞用 60 甲子全量遍历断言；大运 split 用边界年龄断言。

## 假设

- 301 神煞按用户指定分类计数填充；推算规则以通行命理歌诀为准，与现有实现冲突处以歌诀为准并修正旧实现。
- IP 归属解析沿用 activityLog 的 parseClientIp + resolveIpRegion（含 ip2region 离线库），客户端零直连约束不变。
- 龙脉固定间距重采样默认 250m（可配置常量）；对平原平洋龙（水龙）同样适用。
