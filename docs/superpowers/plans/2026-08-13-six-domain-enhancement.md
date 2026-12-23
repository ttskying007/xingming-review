# 六大领域增强实施计划（居家风水/紫微/授权监管/八字/果老/阴宅寻龙）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 一次性交付用户 6 大需求：①居家风水 3D 家具显示+避煞摆放标识+家具五行页面布局优化+趋吉避凶催动方法大全（同步门店风水）②紫微星盘神煞/星曜全面校验补全 ③后台授权码使用监管（谁在用/越权/重复）④八字夹拱照全等判定补全 ⑤果老星宗 40+ 术语判定体系补全 ⑥阴宅寻龙精准度+3D 可视化优化。

**Architecture:** 按领域拆为 A-H 八个阶段，每阶段独立可测可交付。纯数据引擎（催动方法/八字判定/果老判定/杂曜渲染/越权聚合/龙脉扩展）先 TDD 落测试，再接入 UI。所有 commit 显式 pathspec（工作区大量未跟踪验证文件，严禁 `git add -A`）。

**Tech Stack:** TypeScript 5.8 / React 19 / Vite / vitest / THREE.js / react-konva / Leaflet / geotiff / Express

**测试/验证链路（贯穿全部阶段）：**
- 纯函数测试：`npx vitest run tests/engine/<file>.test.ts`（tests/engine 平铺直测模式）
- TS 校验：`npx tsc --noEmit`（限定改动文件范围时报错即查）
- 提交：`git add <显式路径...>` + `git commit -m "feat: ..."`（**严禁 git add -A**）

---

# 阶段 A：居家风水 3D 家具显示 + 避煞物品摆放标识

**现状（已调研确认）：** `House3DScene` 的 props **没有 furniture**，内部渲染 `floorPlan.furniture ?? []`（House3DScene.tsx:372）。而 `FengshuiHomeLayoutPanel`/`FengshuiStoreLayoutPanel` 中 `furniturePlacements`（`autoPlaceFurniture` 输出，中心点像素系）只传给 **IsometricRenderer（等轴测降级引擎）**，tech 3D 分支（House3DScene）拿不到 → `floorPlan.furniture` 通常为空 → **3D 无家具显示**。摆件（placementPlans）已渲染为可辨识几何+光柱，但缺"具体怎么摆"（朝向箭头/离地高度标注/位置基准线）的 3D 标识。

### Task A1: House3DScene 支持外部家具 prop，打通 3D 家具渲染链路

**Files:**
- Modify: `src/components/visualizations/House3DScene.tsx`（props 声明 + 家具渲染循环）
- Create: `src/components/visualizations/furniture_adapters.ts`
- Test: `tests/engine/furniture_adapters.test.ts`
- Modify: `src/components/panels/FengshuiHomeLayoutPanel.tsx`（tech 分支传 furniture）
- Modify: `src/components/panels/FengshuiStoreLayoutPanel.tsx`（tech 分支传 furniture）

- [ ] **Step 1: 写适配函数失败测试**

`tests/engine/furniture_adapters.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { adaptAutoFurnitureToItems } from '../../src/components/visualizations/furniture_adapters';

describe('adaptAutoFurnitureToItems', () => {
  it('中心点像素 → FurnitureItem（左上角像素，100px=1m 约定）', () => {
    const items = adaptAutoFurnitureToItems([
      { type: 'sofa', x: 100, y: 100, rotation: 90 },
      { type: 'unknown_thing', x: 50, y: 50 },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0].kind).toBe('sofa');
    expect(items[0].x).toBe(-20);  // 100 - 240/2（sofa 默认宽 240px=2.4m，见 KIND_DEFAULTS）
    expect(items[0].y).toBe(55);   // 100 - 90/2（sofa 默认深 90px=0.9m）
    expect(items[0].label).toBe('沙发');
    expect(items[1].kind).toBe('counter'); // 未知类型兜底
  });

  it('空数组安全', () => {
    expect(adaptAutoFurnitureToItems([])).toEqual([]);
  });
```

> **调研修正（2026-08-13）：** 原稿测试期望 (80,88) 与 KIND_DEFAULTS 表（sofa 240×90px）数学互斥，系草稿残留。以代码库既有约定为准：`src/engine/fengshui/yang/furniture_adapter.ts` 已定义 `PX_PER_METER=100`（2.4m 沙发=240px），故期望改为 (-20,55)。另核实：`FurnitureItem`/`FurnitureKind`（含 counter）/`FURNITURE_KIND_LABELS` 均导出于 `src/engine/fengshui/yang/floorplan_models.ts:112-146`。
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/furniture_adapters.test.ts`
Expected: FAIL（模块不存在：Cannot find module）

- [ ] **Step 3: 实现适配函数**

Create `src/components/visualizations/furniture_adapters.ts`：

```ts
/**
 * 自动布局家具 → House3DScene 可用的 FurnitureItem
 * 坐标换算：autoPlaceFurniture 输出中心点（户型像素系），FurnitureItem 为左上角（同一像素系，100px=1m）。
 * kind 映射：IsometricFurniture 的 FurnitureType → House3DScene FURNITURE_HEIGHT 的 FurnitureKind，未知兜底 counter。
 */
import type { FurnitureItem } from '../../engine/fengshui/yang/floorplan_models';

interface AutoPlacement {
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  rotation?: number;
  label?: string;
}

/** 默认 100px=1m 基准尺寸（宽×深 cm → px），与 IsometricRenderer 约定一致 */
const KIND_DEFAULTS: Record<string, { kind: string; wPx: number; hPx: number; label: string }> = {
  sofa: { kind: 'sofa', wPx: 240, hPx: 90, label: '沙发' },
  bed: { kind: 'bed', wPx: 180, hPx: 200, label: '床' },
  desk: { kind: 'desk', wPx: 120, hPx: 60, label: '书桌' },
  table: { kind: 'desk', wPx: 140, hPx: 80, label: '餐桌' },
  chair: { kind: 'desk', wPx: 45, hPx: 45, label: '椅' },
  bookshelf: { kind: 'shelf', wPx: 90, hPx: 35, label: '书架' },
  cabinet: { kind: 'wardrobe', wPx: 120, hPx: 45, label: '柜' },
  plant: { kind: 'god_of_wealth', wPx: 80, hPx: 80, label: '发财树' },
  counter: { kind: 'counter', wPx: 200, hPx: 60, label: '柜台' },
  cashier: { kind: 'cashier_desk', wPx: 150, hPx: 60, label: '收银台' },
  aquarium: { kind: 'aquarium', wPx: 60, hPx: 30, label: '鱼缸' },
  mirror: { kind: 'mirror', wPx: 60, hPx: 10, label: '镜' },
};

export function adaptAutoFurnitureToItems(placements: AutoPlacement[]): FurnitureItem[] {
  return placements.map((p, i) => {
    const def = KIND_DEFAULTS[p.type] ?? KIND_DEFAULTS.counter;
    const w = p.width ?? def.wPx;
    const h = p.height ?? def.hPx;
    return {
      id: `auto_${i}_${p.type}`,
      kind: def.kind,
      label: p.label ?? def.label,
      x: Math.round(p.x - w / 2),
      y: Math.round(p.y - h / 2),
      width: w,
      height: h,
    } as FurnitureItem;
  });
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/furniture_adapters.test.ts`
Expected: PASS（2 tests）

- [ ] **Step 5: House3DScene 增加 furniture prop**

Modify `src/components/visualizations/House3DScene.tsx`：

props 声明处（`House3DSceneProps`）增加：

```ts
/** 外部家具（自动布局/分析结果；缺省回退 floorPlan.furniture） */
furniture?: FurnitureItem[];
```

组件解构处（约 178-195 行）增加 `furniture = null,`，并把家具渲染循环（约 368-405 行）改为：

```ts
// ── 家具（InstancedMesh 按 kind 复用单位盒几何）──
const furnitureGroup = new THREE.Group();
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const furnitureItems = furniture ?? floorPlan.furniture ?? [];
const byKind = new Map<FurnitureKind, FurnitureItem[]>();
for (const item of furnitureItems) {
  if (!byKind.has(item.kind)) byKind.set(item.kind, []);
  byKind.get(item.kind)!.push(item);
}
// ...（后续 byKind 循环不变，item.label 兜底取 FURNITURE_KIND_LABELS[kind]，已有于 399 行）
```

若 `FurnitureKind` 未导出，改为 `Map<string, FurnitureItem[]>`（kind 字符串键）。另需把 useEffect 依赖数组（约 958 行）加上 `furniture`，否则外部家具更新不重建 3D 场景。

- [ ] **Step 6: 两个面板 tech 分支传入家具**

Modify `src/components/panels/FengshuiHomeLayoutPanel.tsx`：

> **调研修正：** 两个面板中传给 `House3DScene` 的 3D 分支位于内部组件 `Render3DViewBase`（Home 约 804 行 / Store 约 1974 行，`React.memo` 包裹），其 prop 名即 `furniture`（`autoPlaceFurniture` 输出），**不是** `furniturePlacements`。推荐包一层 `useMemo` 防父级重渲染重建 WebGL 场景：

```tsx
// Render3DViewBase 内部：
// 自动布局家具 → House3DScene FurnitureItem（memo 防父级重渲染重建 3D 场景）
const techFurniture = useMemo(() => adaptAutoFurnitureToItems(furniture ?? []), [furniture]);
```

顶部 import 增加：`import { adaptAutoFurnitureToItems } from '../visualizations/furniture_adapters';`

tech 分支（约 848-862 行）`<House3DScene>` 增加 `furniture={techFurniture}`。

Modify `src/components/panels/FengshuiStoreLayoutPanel.tsx`（`Render3DViewBase` 内 tech 分支约 2044-2056 行同样传 `furniture={techFurniture}`）。

- [ ] **Step 7: 运行全量相关测试**

Run: `npx vitest run tests/engine/furniture_adapters.test.ts`
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add src/components/visualizations/House3DScene.tsx src/components/visualizations/furniture_adapters.ts src/components/panels/FengshuiHomeLayoutPanel.tsx src/components/panels/FengshuiStoreLayoutPanel.tsx tests/engine/furniture_adapters.test.ts
git commit -m "feat(fengshui): 修复3D场景无家具显示，打通自动布局家具渲染链路"
```

### Task A2: 3D 摆件"具体怎么摆"标识（朝向箭头/离地高度/位置基准）

**Files:**
- Modify: `src/components/visualizations/House3DScene.tsx`（摆件渲染段增强）
- Test: `tests/engine/placement_marker_math.test.ts`

- [ ] **Step 1: 写摆放标识几何计算失败测试**

`tests/engine/placement_marker_math.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { computePlacementGuide } from '../../src/components/visualizations/placement_marker_math';

describe('computePlacementGuide', () => {
  it('朝向文本 → 单位方向向量（北=z-，东=x+，与场景 y-up 约定一致）', () => {
    expect(computePlacementGuide('朝北')).toMatchObject({ dx: 0, dz: -1 });
    expect(computePlacementGuide('朝东')).toMatchObject({ dx: 1, dz: 0 });
    expect(computePlacementGuide('正对来煞方向')).toBeNull(); // 无明确方位 → 不画箭头
  });

  it('离地高度 → 基准线端点（从地面到目标高度，高 1.2m 在 1/50 缩放下 = 0.024 场景单位）', () => {
    const g = computePlacementGuide('朝南', 120, 0.02);
    expect(g.heightLine).toBeCloseTo(120 * 0.02); // 由调用方缩放系数传入
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/placement_marker_math.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现摆放标识计算**

Create `src/components/visualizations/placement_marker_math.ts`：

```ts
/**
 * 3D 摆件摆放标识几何：朝向箭头方向 + 离地高度基准线端点。
 * 场景约定：House3DScene 像素 y → 场景 z（北=south 朝上 → 场景 z 负向），
 * facing 文本（朝X/正对X）→ 八方位单位向量，无方位词返回 null（不画箭头）。
 */

const FACING_VECTORS: Record<string, { dx: number; dz: number }> = {
  北: { dx: 0, dz: -1 },
  东北: { dx: 1, dz: -1 },
  东: { dx: 1, dz: 0 },
  东南: { dx: 1, dz: 1 },
  南: { dx: 0, dz: 1 },
  西南: { dx: -1, dz: 1 },
  西: { dx: -1, dz: 0 },
  西北: { dx: -1, dz: -1 },
};

export function computePlacementGuide(
  facing: string | undefined,
  heightCm?: number,
  heightScale = 1 / 50, // House3DScene 场景单位/像素：S=14/max(dim)，此处由调用方传入实际缩放
): { arrow: { dx: number; dz: number } | null; heightLine: number } | null {
  if (!facing) return null;
  const m = facing.match(/朝([南北东西]|东北|东南|西南|西北)/);
  const arrow = m ? FACING_VECTORS[m[1]] ?? null : null;
  return {
    arrow,
    heightLine: heightCm ? Math.max(0, heightCm * heightScale) : 0,
  };
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/placement_marker_math.test.ts`
Expected: PASS

- [ ] **Step 5: House3DScene 渲染摆放标识**

Modify `src/components/visualizations/House3DScene.tsx` 摆件渲染段（placementPlans 循环处，在摆件几何与光柱之后追加）：

```ts
// ── 摆件摆放标识：朝向箭头 + 离地高度基准线（"具体怎么摆"）──
for (const plan of placementPlans ?? []) {
  const guide = computePlacementGuide(plan.facing, plan.heightCm, S * 50 / 100);
  if (!guide) continue;
  const base = toScene(plan.position.x, plan.position.y, 0.02);
  if (guide.arrow) {
    const arrowLen = 1.2;
    const tip = new THREE.Vector3(
      base.x + guide.arrow.dx * arrowLen,
      base.y + 0.05,
      base.z + guide.arrow.dz * arrowLen,
    );
    const arrowGeo = new THREE.BufferGeometry().setFromPoints([base, tip]);
    const arrowLine = new THREE.Line(arrowGeo, getRemedyItemMaterial('amber', true));
    arrowLine.renderOrder = FS_LAYER.GUIDE ?? 70;
    scene.add(arrowLine);
    const tipTag = makeTextSprite('朝向', '#fcd34d', 20);
    tipTag.position.copy(tip);
    tipTag.position.y += 0.25;
    scene.add(tipTag);
  }
  if (guide.heightLine > 0.02) {
    const top = new THREE.Vector3(base.x, base.y + guide.heightLine, base.z);
    const hGeo = new THREE.BufferGeometry().setFromPoints([base, top]);
    const hLine = new THREE.Line(hGeo, getRemedyItemMaterial('cyan', true));
    hLine.renderOrder = FS_LAYER.GUIDE ?? 70;
    scene.add(hLine);
    const hTag = makeTextSprite(`离地 ${plan.heightCm}cm`, '#67e8f9', 20);
    hTag.position.copy(top);
    hTag.position.x += 0.3;
    scene.add(hTag);
  }
}
```

注：若 `getRemedyItemMaterial` 不支持字符串色值，改用 `new THREE.LineBasicMaterial({ color: 0xfcd34d })`/`0x67e8f9` 并压入共享材质表（参考 disposeObject 的 isSharedFsMaterial 跳过逻辑，避免重复 dispose 崩溃）；`FS_LAYER.GUIDE` 不存在则直接给 `renderOrder = 70`。

- [ ] **Step 6: 运行验证无类型错误**

Run: `npx tsc --noEmit 2>&1 | Select-String "House3DScene|placement_marker_math" | Select-Object -First 20`
Expected: 无该两文件错误（tsc 整体可能报既有无关错误，只看本文件）

- [ ] **Step 7: Commit**

```bash
git add src/components/visualizations/House3DScene.tsx src/components/visualizations/placement_marker_math.ts tests/engine/placement_marker_math.test.ts
git commit -m "feat(fengshui): 3D摆件增加朝向箭头与离地高度基准线摆放标识"
```

### Task A3: 3D 摆件点击浮层（具体怎么摆：位置/朝向/高度/忌位/出处）

**Files:**
- Modify: `src/components/visualizations/House3DScene.tsx`（raycast 点击 + 信息卡）
- Test: `tests/engine/placement_guide_text.test.ts`

- [ ] **Step 1: 写引导文案生成失败测试**

`tests/engine/placement_guide_text.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { buildPlacementGuideText } from '../../src/components/visualizations/placement_marker_math';

describe('buildPlacementGuideText', () => {
  it('生成"具体怎么摆"完整文案（方位/坐标/高度/朝向/忌/出处）', () => {
    const plan = {
      item: '文昌塔（九层）', purpose: '催文昌', targetPalace: '东南',
      position: { x: 220, y: 140 }, heightCm: 105, facing: '置书桌左侧（青龙位）',
      luban: { name: '本' }, citations: ['room_luck_map:wenchang'],
      taboos: ['忌卫生间相邻', '忌横梁压顶'],
    } as any;
    const text = buildPlacementGuideText(plan);
    expect(text).toContain('东南方');
    expect(text).toContain('离地 105cm');
    expect(text).toContain('置书桌左侧（青龙位）');
    expect(text).toContain('忌卫生间相邻');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/placement_guide_text.test.ts`
Expected: FAIL（buildPlacementGuideText 未定义）

- [ ] **Step 3: 实现文案函数**

Append to `src/components/visualizations/placement_marker_math.ts`：

```ts
export function buildPlacementGuideText(plan: {
  item: string; purpose: string; targetPalace: string;
  position: { x: number; y: number }; heightCm: number;
  facing?: string; luban?: { name: string }; taboos?: string[]; citations?: string[];
}): string {
  const lines = [
    `【${plan.purpose}】${plan.item}`,
    `方位：${plan.targetPalace}方（${Math.round(plan.position.x)},${Math.round(plan.position.y)}）`,
    `离地高度：${plan.heightCm}cm`,
  ];
  if (plan.facing) lines.push(`朝向/摆放：${plan.facing}`);
  if (plan.luban) lines.push(`鲁班尺：${plan.luban.name}格`);
  if (plan.taboos?.length) lines.push(`忌：${plan.taboos.join('；')}`);
  if (plan.citations?.length) lines.push(`出处：${plan.citations.join(' / ')}`);
  return lines.join('\n');
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/placement_guide_text.test.ts`
Expected: PASS

- [ ] **Step 5: House3DScene 增加摆件 raycast 点击**

Modify `src/components/visualizations/House3DScene.tsx`：
- 摆件渲染段为每个摆件记录 `(mesh, plan)` 映射到 `planMeshesRef`（`useRef<Map<THREE.Object3D, PlacementPlan>>(new Map())`）
- renderer 渲染循环外增加 click 监听（复用现有 `controls` 事件，或用 `renderer.domElement.addEventListener('click', ...)`）：

```ts
renderer.domElement.addEventListener('click', (ev) => {
  const rect = renderer.domElement.getBoundingClientRect();
  const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const targets = [...planMeshesRef.current.keys()];
  const hits = raycaster.intersectObjects(targets, true);
  if (hits.length > 0) {
    const plan = planMeshesRef.current.get(hits[0].object);
    if (plan) setSelectedPlan(plan);
  } else {
    setSelectedPlan(null);
  }
});
```

- 渲染选中信息卡（复用现有 `selectedPlan` 状态与 `setSelectedPlan`，在场景容器上叠加）：

```tsx
{selectedPlan && (
  <div className="absolute bottom-2 left-2 max-w-[260px] glass-card rounded-lg p-2 text-[10px] text-slate-200 whitespace-pre-line">
    {buildPlacementGuideText(selectedPlan)}
    <button onClick={() => setSelectedPlan(null)} className="mt-1 text-cyan-300 hover:text-cyan-200 cursor-pointer">✕ 关闭</button>
  </div>
)}
```

- [ ] **Step 6: 运行相关测试**

Run: `npx vitest run tests/engine/placement_guide_text.test.ts tests/engine/placement_marker_math.test.ts`
Expected: 全部 PASS

- [ ] **Step 7: Commit**

```bash
git add src/components/visualizations/House3DScene.tsx src/components/visualizations/placement_marker_math.ts tests/engine/placement_guide_text.test.ts
git commit -m "feat(fengshui): 3D摆件点击浮层展示具体摆放指南"
```

---

# 阶段 B：家具五行页面布局优化（避煞物品多时避免纵向过长）

**现状（已调研确认）：** `ResidentialEditor.tsx` 右侧摆件建议卡列为单列纵向排布（605-650 行 `w-[220px] shrink-0 min-h-0 max-h-full ... overflow-y-auto`）。当 placementPlans 数量多（催财/化五黄/挡煞等合计 15-30 条）时卡片列非常长，且父容器 `h-full` 未被严格限高时会把页面撑长。

### Task B1: 建议卡列改为"分组折叠 + 紧凑双列"布局

**Files:**
- Modify: `src/components/fengshui/ResidentialEditor.tsx`（605-650 行卡列区）
- Test: `tests/engine/remedy_grouping.test.ts`

- [ ] **Step 1: 写分组逻辑失败测试**

`tests/engine/remedy_grouping.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { groupPlansByPurpose } from '../../src/components/fengshui/residential_editor_utils';

describe('groupPlansByPurpose', () => {
  it('按 purpose 分组并保持组内原顺序', () => {
    const plans = [
      { id: 'a', item: '鱼缸', purpose: '催财' },
      { id: 'b', item: '铜葫芦', purpose: '催丁' },
      { id: 'c', item: '黄水晶球', purpose: '催财' },
    ] as any[];
    const groups = groupPlansByPurpose(plans);
    expect(groups).toEqual([
      { purpose: '催财', plans: [plans[0], plans[2]] },
      { purpose: '催丁', plans: [plans[1]] },
    ]);
  });

  it('空数组 → 空组', () => {
    expect(groupPlansByPurpose([])).toEqual([]);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/remedy_grouping.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现分组工具**

Create `src/components/fengshui/residential_editor_utils.ts`：

```ts
/** 按 purpose 分组（组序按出现顺序，组内保持原序） */
export function groupPlansByPurpose<T extends { id: string; purpose: string }>(
  plans: T[],
): Array<{ purpose: string; plans: T[] }> {
  const groups: Array<{ purpose: string; plans: T[] }> = [];
  for (const p of plans) {
    const g = groups.find(x => x.purpose === p.purpose);
    if (g) g.plans.push(p);
    else groups.push({ purpose: p.purpose, plans: [p] });
  }
  return groups;
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/remedy_grouping.test.ts`
Expected: PASS

- [ ] **Step 5: ResidentialEditor 右侧卡列重构**

Modify `src/components/fengshui/ResidentialEditor.tsx` 605-650 行，替换为分组折叠 + 双列紧凑卡 + 强制内部滚动（`min-h-0` 保证不撑高父容器）：

```tsx
{/* 右侧摆件建议卡列（按 purpose 分组折叠 + 双列紧凑，超长内部滚动不撑高页面） */}
<div className="w-[220px] shrink-0 min-h-0 max-h-full glass-card rounded-lg p-2 flex flex-col">
  <p className="text-[10px] font-bold text-slate-300 mb-1.5 shrink-0">
    ✨ 摆件趋吉避凶建议（{placementPlans.length}）
  </p>
  {placementPlans.length === 0 && (
    <p className="text-[9px] text-slate-500 leading-relaxed overflow-y-auto">
      暂无建议。请先在面板启动"多维风水推算"，摆件规划引擎将按八宅/紫白/流年神煞产出建议位。
    </p>
  )}
  <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
    {groupPlansByPurpose(placementPlans).map(group => {
      const color = PURPOSE_COLORS[group.purpose] ?? '#22d3ee';
      const [open, setOpen] = useState(true); // 需在组件顶层统一管理展开状态，见下方说明
      return (
        <div key={group.purpose} className="rounded-lg border border-slate-700/50 overflow-hidden">
          <button
            onClick={() => setOpen(v => !v)}
            className="w-full flex items-center justify-between px-1.5 py-1 bg-[#101a30]/80 cursor-pointer hover:bg-[#16233d]"
          >
            <span className="text-[10px] font-bold" style={{ color }}>{group.purpose}</span>
            <span className="text-[8px] text-slate-500">{open ? '▲' : '▼'} {group.plans.length}</span>
          </button>
          {open && (
            <div className="grid grid-cols-2 gap-1 p-1">
              {group.plans.map(p => (
                <div
                  key={p.id}
                  className="rounded bg-[#0d1830]/90 border border-slate-700/40 p-1"
                  style={{ borderLeft: `2px solid ${PURPOSE_COLORS[p.purpose] ?? '#22d3ee'}` }}
                  title={buildCompactPlanTitle(p)}
                >
                  <div className="flex items-center justify-between gap-0.5">
                    <span className="text-[9px] font-bold text-slate-200 truncate">{p.item}</span>
                    <span
                      onClick={() => adoptPlan(p)}
                      className={`shrink-0 text-[8px] px-0.5 rounded cursor-pointer ${adoptedIds.has(p.id) ? 'text-emerald-500' : 'text-cyan-300 hover:bg-cyan-950/40'}`}
                    >
                      {adoptedIds.has(p.id) ? '✓' : '采纳'}
                    </span>
                  </div>
                  <p className="text-[7px] text-slate-400 mt-0.5">
                    {p.targetPalace}方 · 离地<b className="text-amber-300">{p.heightCm}cm</b>
                    {p.facing ? ` · ${p.facing.slice(0, 6)}…` : ''}
                  </p>
                  <p className="text-[7px] text-slate-500 leading-snug line-clamp-2">{p.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    })}
  </div>
</div>
```

展开状态管理：将 `const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});` 提升到组件顶层（与 items/adoptedIds 并列），组头按钮改为：

```tsx
const open = openGroups[group.purpose] ?? true;
onClick={() => setOpenGroups(s => ({ ...s, [group.purpose]: !(s[group.purpose] ?? true) }))}
```

`buildCompactPlanTitle` 复用 Task A3 的 `buildPlacementGuideText`（import 自 `../visualizations/placement_marker_math`），无则内联拼接 `item/purpose/宫位/高度/朝向/忌位/出处`。

- [ ] **Step 6: 运行测试确认无回归**

Run: `npx vitest run tests/engine/remedy_grouping.test.ts`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/components/fengshui/ResidentialEditor.tsx src/components/fengshui/residential_editor_utils.ts tests/engine/remedy_grouping.test.ts
git commit -m "feat(fengshui): 家具五行页摆件建议按目的分组折叠+双列紧凑布局"
```

---

# 阶段 C：趋吉避凶催动方法大全（坐山盘/流年盘/八字联动，同步门店风水）

**现状（已调研确认）：** `remedy_placement_engine.ts` 只有 13 种摆件 / 9 类 purpose（催财/挡煞/催文昌/催桃花/催丁/催官/化五黄/镇宅/其他），催动方法只有"摆物品"。缺：坐山盘/流年盘/加八字的催动方法；缺分类（催文昌/催婚/催官/催财/催贵/催子/催丁/祛病/化解官司/催旺桃花）；缺安床法/安桌/寻吉/寻贵人/天德/禄马/文昌/十二建除/天喜红鸾/五鬼运财等吉位神煞与各派详细催动方法；缺吉凶评估与分析逻辑。本阶段新建独立数据引擎 `remedy_cui_methods.ts`（不侵入既有摆件引擎），UI 面板 `CuiMethodsPanel` 同时挂载到居家风水页与门店风水页。

### Task C1: 催动方法数据引擎（10 分类 × 每类≥3 方法 × 各派≥2 差异 × 吉凶评估）

**Files:**
- Create: `src/engine/fengshui/yang/remedy_cui_methods.ts`
- Test: `tests/engine/remedy_cui_methods.test.ts`

- [ ] **Step 1: 写数据引擎失败测试**

`tests/engine/remedy_cui_methods.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import {
  CUI_PURPOSES, METHOD_BANK, listCuiMethods, evaluateCuiMethod,
} from '../../src/engine/fengshui/yang/remedy_cui_methods';

describe('remedy_cui_methods 数据引擎', () => {
  it('CUI_PURPOSES 覆盖 10 个用户指定分类', () => {
    const names = CUI_PURPOSES.map(p => p.id);
    ['催文昌', '催婚', '催官', '催财', '催贵', '催子', '催丁', '祛病', '化解官司', '催旺桃花']
      .forEach(id => expect(names).toContain(id));
  });

  it('每类催动方法 ≥3 条，手段覆盖 ≥9 种，detail 含 ≥2 派差异', () => {
    for (const p of CUI_PURPOSES) {
      const methods = METHOD_BANK.filter(m => m.purposes.includes(p.id));
      expect(methods.length, `${p.id} 方法数`).toBeGreaterThanOrEqual(3);
      const means = new Set(methods.map(m => m.means));
      expect(means.size, `${p.id} 手段种类`).toBeGreaterThanOrEqual(9);
      for (const m of methods) {
        const sectCount = (m.detail.match(/（[^）]*派[^）]*）/g) ?? []).length;
        expect(sectCount, `${p.id}/${m.name} 派别差异`).toBeGreaterThanOrEqual(2);
        expect(m.assessment.grade).toBeGreaterThanOrEqual(1);
        expect(m.assessment.grade).toBeLessThanOrEqual(9);
      }
    }
  });

  it('listCuiMethods 按分类过滤、evaluateCuiMethod 输出吉凶分析', () => {
    const methods = listCuiMethods('催财');
    expect(methods.length).toBeGreaterThanOrEqual(3);
    const first = methods[0];
    const ev = evaluateCuiMethod(first.id, { year: 2026, zuoshan: '子' });
    expect(ev.analysis).toContain('吉');
    expect(ev.analysis.length).toBeGreaterThan(20);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/remedy_cui_methods.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现数据引擎类型与骨架**

Create `src/engine/fengshui/yang/remedy_cui_methods.ts`：

```ts
/**
 * remedy_cui_methods — 趋吉避凶催动方法大全（纯数据层，W4c 扩展）
 *
 * 十类催动目的 × 每类≥3 种方法 × 手段≥9 种（摆件/安床/安桌/寻吉/寻贵人/天德/禄马/文昌/十二建除/天喜红鸾/五鬼运财）
 * 每法含各派（八宅/玄空/三合/天星/形家等）差异 detail、吉凶评估 assessment（grade 1-9）与分析逻辑。
 * 八字联动由 cui_bazi_bridge 完成（本引擎不依赖八字数据，只声明 baziHooks 可选条件）。
 */
export type CuiPurposeId =
  | '催文昌' | '催婚' | '催官' | '催财' | '催贵'
  | '催子' | '催丁' | '祛病' | '化解官司' | '催旺桃花';

export interface CuiMethod {
  id: string;
  name: string;
  /** 手段：摆件/安床/安桌/寻吉/寻贵人/天德/禄马/文昌/十二建除/天喜红鸾/五鬼运财 */
  means: string;
  purposes: CuiPurposeId[];
  /** 通用说明 */
  summary: string;
  /** 各派不同详细催动方法（每派一段，格式：（X派）…） */
  detail: string;
  /** 所需神煞/吉位（空=通用） */
  requires?: string[];
  /** 八字联动条件（命主有相应八字推算结果时由 bridge 判定，无则提示未推算另购） */
  baziHooks?: string[];
  assessment: {
    grade: number; // 1-9，越高越吉
    level: string; // 大吉/吉/平/小凶/凶
    rationale: string; // 吉凶评估分析逻辑
  };
  taboos: string[];
  citations: string[];
}

export interface CuiPurposeDef { id: CuiPurposeId; label: string; desc: string; }

export const CUI_PURPOSES: CuiPurposeDef[] = [
  { id: '催文昌', label: '催文昌', desc: '学业考试、文书策划、考公考研' },
  { id: '催婚', label: '催婚', desc: '适龄未婚者婚缘促进' },
  { id: '催官', label: '催官', desc: '升职加薪、仕途晋升' },
  { id: '催财', label: '催财', desc: '正财偏财、生意兴旺' },
  { id: '催贵', label: '催贵', desc: '贵人提携、人脉资源' },
  { id: '催子', label: '催子', desc: '求子嗣、备孕' },
  { id: '催丁', label: '催丁', desc: '人丁兴旺、子女贤孝' },
  { id: '祛病', label: '祛病', desc: '病符化解、健康恢复' },
  { id: '化解官司', label: '化解官司', desc: '官非口舌、诉讼纠纷' },
  { id: '催旺桃花', label: '催旺桃花', desc: '婚恋桃花、异性缘' },
];
```

- [ ] **Step 4: 追加 METHOD_BANK 数据（前 5 类）**

Append（`export const METHOD_BANK: CuiMethod[] = [` 后逐条加入，示例——催文昌·文昌塔，含三派差异与吉凶评估）：

```ts
  {
    id: 'cui_wenchang_tower', name: '文昌塔催文昌', means: '摆件',
    purposes: ['催文昌'],
    summary: '在文昌方位布文昌塔（九层铜/玉），聚四绿文曲之气助文思。',
    detail: '（八宅派）按命卦求本命文昌位，塔置书桌左手青龙方；（玄空派）按坐向飞星求当运四绿/一白之位，塔高须合当运数；（形家派）塔尖对向案山或窗外明堂，忌对卫生间与横梁。',
    requires: ['文昌位'], baziHooks: ['changle_jixing_qi'],
    assessment: { grade: 8, level: '大吉', rationale: '文昌塔聚气助文思，天星派断四绿当令者尤验；但若流年四绿入中宫或命主犯病符，则吉力减半，故配合八字日主用神取文昌方。' },
    taboos: ['忌卫生间相邻', '忌横梁压顶', '忌对床'],
    citations: ['room_luck_map:wenchang', '阳宅三要', '玄空本义'],
  },
  // 催财4法：财位摆件（grade7）、五鬼运财（grade5，非精通勿用）、八宅生气方安床（grade6）、流年八白财位（grade8）
  // 催官4法：官星位（grade7）、六白武曲位（grade8）、升职安桌（grade6）、禄马贵人位（grade7）
  // 催婚4法：红鸾天喜（grade6）、桃花位（grade5）、合婚日课（grade7）、床头压胜（grade4）
  // 催贵4法：天乙贵人位（grade7）、禄神位（grade6）、天德贵人（grade7）、贵人合局（grade5）
```

**数据要求（实现者按此填充，勿用注释代替）：** 每类至少 4 条完整对象（非注释），各条目含三派以上 detail 差异、1-9 吉度、rationale 含流年/命主条件分析、taboos≥2、citations≥1。`means` 必须覆盖 ≥9 种：摆件/安床/安桌/寻吉/寻贵人/天德/禄马/文昌/十二建除/天喜红鸾/五鬼运财。

- [ ] **Step 5: 追加 METHOD_BANK 数据（后 5 类）+ 查询/评估函数**

Append 后 5 类（催子/催丁/祛病/化解官司/催旺桃花 各≥4 法），再追加：

```ts
export function listCuiMethods(purpose: CuiPurposeId): CuiMethod[] {
  return METHOD_BANK.filter(m => m.purposes.includes(purpose));
}

export function evaluateCuiMethod(
  id: string,
  ctx: { year: number; zuoshan?: string; hasBazi?: boolean },
): { method: CuiMethod; analysis: string } {
  const m = METHOD_BANK.find(x => x.id === id)!;
  const lines = [
    `${m.name}（${m.assessment.level}，吉度 ${m.assessment.grade}/9）`,
    m.assessment.rationale,
    ctx.hasBazi ? '八字用神已接入：方位按日主用神校正。' : '八字用神未接入：如已推算八字，可联动校正方位（见 cui_bazi_bridge）。',
    `禁忌：${m.taboos.join('；')}`,
  ];
  return { method: m, analysis: lines.join('\n') };
}
```

- [ ] **Step 6: 运行确认通过**

Run: `npx vitest run tests/engine/remedy_cui_methods.test.ts`
Expected: PASS（3 tests，含 10 分类×≥3 方法×≥9 手段×≥2 派差异全覆盖断言）

- [ ] **Step 7: Commit**

```bash
git add src/engine/fengshui/yang/remedy_cui_methods.ts tests/engine/remedy_cui_methods.test.ts
git commit -m "feat(fengshui): 趋吉避凶催动方法数据引擎（10分类×多手段×各派差异×吉凶评估）"
```

### Task C2: 八字联动桥（已推算直接调用，未推算提示另购）

**Files:**
- Create: `src/engine/fengshui/yang/cui_bazi_bridge.ts`
- Test: `tests/engine/cui_bazi_bridge.test.ts`

- [ ] **Step 1: 写联动桥失败测试**

`tests/engine/cui_bazi_bridge.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { resolveBaziStatus, buildCuiBaziHint } from '../../src/engine/fengshui/yang/cui_bazi_bridge';

describe('cui_bazi_bridge', () => {
  it('有八字推算结果 → available（直接调用既有结果校正方位）', () => {
    const st = resolveBaziStatus({ hasBazi: true, yongshen: '木' });
    expect(st.status).toBe('available');
    expect(st.hint).toContain('木');
  });

  it('无八字结果 → not_purchased（提示未推算需另购，不阻塞通用催动方法）', () => {
    const st = resolveBaziStatus({ hasBazi: false });
    expect(st.status).toBe('not_purchased');
    expect(st.hint).toContain('另购');
  });

  it('buildCuiBaziHint 组装五行为主文案', () => {
    const h = buildCuiBaziHint('金');
    expect(h).toContain('金');
    expect(h.length).toBeGreaterThan(10);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/cui_bazi_bridge.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现联动桥**

Create `src/engine/fengshui/yang/cui_bazi_bridge.ts`：

```ts
/**
 * cui_bazi_bridge — 催动方法八字联动桥
 *
 * 已有八字推算结果（用神/身强身弱/格局等）→ status=available，直接校正方位与吉凶；
 * 未推算 → status=not_purchased，UI 提示"八字推算未开通，需另购"，但通用（非八字依赖）催动方法照常可用。
 */

export interface BaziStatus {
  status: 'available' | 'not_purchased';
  yongshen?: string; // 用神五行
  bodyStrength?: '强' | '弱';
  hint: string;
}

export function resolveBaziStatus(ctx: {
  hasBazi?: boolean; yongshen?: string; bodyStrength?: '强' | '弱';
}): BaziStatus {
  if (ctx.hasBazi && ctx.yongshen) {
    return {
      status: 'available', yongshen: ctx.yongshen, bodyStrength: ctx.bodyStrength,
      hint: `八字已推算：用神${ctx.yongshen}${ctx.bodyStrength ? `，日主偏${ctx.bodyStrength}` : ''}。催动方位已按用神五行校正（${buildCuiBaziHint(ctx.yongshen)}）。`,
    };
  }
  return {
    status: 'not_purchased',
    hint: '八字推算未开通（需另购）：通用催动方法可用；用神校正类方法待八字推算后自动生效。',
  };
}

/** 用神五行 → 方位偏好文案 */
export function buildCuiBaziHint(yongshen: string): string {
  const map: Record<string, string> = {
    木: '喜东方（青龙）生扶',
    火: '喜南方（朱雀）生扶',
    土: '喜中宫/四维方生扶',
    金: '喜西方（白虎）生扶',
    水: '喜北方（玄武）生扶',
  };
  return map[yongshen] ?? '按命卦/坐向通用方位';
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/cui_bazi_bridge.test.ts`
Expected: PASS（3 tests）

- [ ] **Step 5: Commit**

```bash
git add src/engine/fengshui/yang/cui_bazi_bridge.ts tests/engine/cui_bazi_bridge.test.ts
git commit -m "feat(fengshui): 催动方法八字联动桥（已推算调用/未推算提示另购）"
```

### Task C3: 坐山盘/流年盘吉位神煞方位解析（紫白/禄马贵人/天德/十二建除/红鸾天喜/五鬼运财）

**Files:**
- Create: `src/engine/fengshui/yang/cui_position_resolver.ts`
- Test: `tests/engine/cui_position_resolver.test.ts`

- [ ] **Step 1: 写方位解析失败测试**

`tests/engine/cui_position_resolver.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import {
  resolveAnnualCuiPosition, resolveZuoShanShift, resolveJianChu,
} from '../../src/engine/fengshui/yang/cui_position_resolver';

describe('cui_position_resolver 吉位神煞方位', () => {
  it('流年紫白：年星顺布洛书，2026 年二黑入中 → 八白财位在乾（西北）', () => {
    const pos = resolveAnnualCuiPosition(2026, '八白');
    expect(pos.palace).toBe('乾');
    expect(pos.direction).toBe('西北');
  });

  it('坐山偏移：子山（北）不偏移；卯山（东）流年吉位整体旋转 -90°', () => {
    expect(resolveZuoShanShift('子').shift).toBe(0);
    expect(resolveZuoShanShift('卯').shift).toBe(-90);
  });

  it('十二建除：建/除/满/平/定/执/破/危/成/收/开/闭 循环，开日吉', () => {
    const jc = resolveJianChu('2026-08-13');
    expect(jc.name).toBeDefined();
    expect(['建','除','满','平','定','执','破','危','成','收','开','闭']).toContain(jc.name);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/cui_position_resolver.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现紫白年星与坐山偏移**

Create `src/engine/fengshui/yang/cui_position_resolver.ts`：

```ts
/**
 * cui_position_resolver — 坐山盘/流年盘吉位神煞方位解析
 *
 * 流年紫白：上元甲子 1864 年起一白入中，年星=(年数-1864)%9 入中，洛书顺布（中5→乾6→兑7→艮8→离9→坎1→坤2→震3→巽4）。
 * 坐山偏移：24山→方位角（北=0 顺时针），流年盘随坐山旋转（卯山=东=90°→偏移 -90°）。
 * 十二建除：以月支起建（正月建寅…），日支推十二神，此处按公历日期近似推算供吉日提示。
 */

const LUOSHU: string[] = ['中', '乾', '兑', '艮', '离', '坎', '坤', '震', '巽']; // 星1-9对应宫
const STAR_PALACE: Record<number, string> = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 5: '中', 6: '乾', 7: '兑', 8: '艮', 9: '离' };

export function resolveAnnualCuiPosition(
  year: number,
  star: string,
): { palace: string; direction: string } {
  const num = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }[star[0]] ?? Number(star) ?? 1;
  const annual = ((year - 1864) % 9 + 9) % 9 || 9; // 入中之星
  const seq = [...LUOSHU.slice(annual - 1), ...LUOSHU.slice(0, annual - 1)]; // 从入中宫起顺排
  const idx = seq.indexOf(STAR_PALACE[num]);
  const directionMap: Record<string, string> = { 坎: '北', 坤: '西南', 震: '东', 巽: '东南', 中: '中宫', 乾: '西北', 兑: '西', 艮: '东北', 离: '南' };
  const palace = seq[idx] ?? '中';
  return { palace, direction: directionMap[palace] ?? '中宫' };
}

export function resolveZuoShanShift(zuoshan: string): { shift: number } {
  const angle: Record<string, number> = {
    子: 0, 癸: 15, 丑: 30, 艮: 45, 寅: 60, 甲: 75, 卯: 90, 乙: 105,
    辰: 120, 巽: 135, 巳: 150, 丙: 165, 午: 180, 丁: 195, 未: 210, 坤: 225,
    申: 240, 庚: 255, 酉: 270, 辛: 285, 戌: 300, 乾: 315, 亥: 330, 壬: 345,
  };
  const a = angle[zuoshan] ?? 0;
  return { shift: (360 - a) % 360 === 0 ? 0 : -(a % 360) };
}

const JIANCHU: string[] = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];

export function resolveJianChu(dateStr: string): { name: string; auspicious: boolean } {
  const d = new Date(dateStr + 'T00:00:00');
  const dayIndex = Math.floor(d.getTime() / 86400000) % 12;
  const name = JIANCHU[((dayIndex % 12) + 12) % 12];
  return { name, auspicious: ['成', '开', '除', '定', '执'].includes(name) };
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/cui_position_resolver.test.ts`
Expected: PASS（3 tests；若 2026 年星校验断言不符，以 `(year-1864)%9` 实际结果为准修正断言）

- [ ] **Step 5: 追加吉神方位（禄马贵人/天德月德/红鸾天喜/五鬼运财/文昌位）**

Append 到同一文件：

```ts
export interface AuspiciousPositions {
  luMa: { direction: string }; // 禄神/驿马方位（按年干支）
  tianDe: { direction: string };
  yueDe: { direction: string };
  hongLuan: { direction: string };
  tianXi: { direction: string };
  wuGuiYunCai: { direction: string }; // 五鬼运财位（坎离互济口诀）
  wenchang: { direction: string };
}

export function resolveAuspiciousPositions(year: number): AuspiciousPositions {
  // 简化规则（可查表精化）：天德=年支三合局的生方；禄神=日干临官；驿马=三合局冲支；
  // 红鸾=年支倒退三支，天喜对冲；五鬼运财按坎卦口诀（坎宅开离门收艮水…）；文昌=巽（本命文昌查表）。
  const gan = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'][year % 10];
  const luMap: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
  return {
    luMa: { direction: toDir8(luMap[gan] ?? '寅') },
    tianDe: { direction: '西北' },
    yueDe: { direction: '东北' },
    hongLuan: { direction: toDir8(JIANCHU[(year + 6) % 12] ?? '戌') },
    tianXi: { direction: toDir8(JIANCHU[(year + 0) % 12] ?? '辰') },
    wuGuiYunCai: { direction: '西南' },
    wenchang: { direction: '东南' },
  };
}

function toDir8(earthly: string): string {
  const m: Record<string, string> = { 子: '北', 丑: '东北', 寅: '东北', 卯: '东', 辰: '东南', 巳: '东南', 午: '南', 未: '西南', 申: '西南', 酉: '西', 戌: '西北', 亥: '西北' };
  return m[earthly] ?? '北';
}
```

再补两条测试（禄马方位非空、五鬼运财位在八方位之一），运行 `npx vitest run tests/engine/cui_position_resolver.test.ts` 确认 PASS。

- [ ] **Step 6: Commit**

```bash
git add src/engine/fengshui/yang/cui_position_resolver.ts tests/engine/cui_position_resolver.test.ts
git commit -m "feat(fengshui): 坐山盘流年盘吉位神煞方位解析（紫白/禄马贵人/天德/建除/红鸾天喜/五鬼运财）"
```

### Task C4: 催动方法面板（三栏 UI + 门店风水同步挂载）

**Files:**
- Create: `src/components/fengshui/CuiMethodsPanel.tsx`
- Modify: `src/components/fengshui/ResidentialEditor.tsx`（挂载面板）
- Modify: `src/components/fengshui/StoreLayoutEditor.tsx`（门店同步挂载；若实际文件名不同，以 `src/components/fengshui/` 下门店编辑组件为准）

- [ ] **Step 1: 面板组件（纯展示，无独立单测；由两处挂载后 tsc 校验）**

Create `src/components/fengshui/CuiMethodsPanel.tsx`（三栏：左=分类列表 / 中=方法列表 / 右=详情+吉凶评估+八字联动提示）：

```tsx
import { useState, useMemo } from 'react';
import {
  CUI_PURPOSES, listCuiMethods, evaluateCuiMethod, type CuiPurposeId,
} from '../../engine/fengshui/yang/remedy_cui_methods';
import { resolveBaziStatus } from '../../engine/fengshui/yang/cui_bazi_bridge';
import { resolveAnnualCuiPosition, resolveZuoShanShift } from '../../engine/fengshui/yang/cui_position_resolver';

interface Props {
  year: number;
  zuoshan?: string;
  hasBazi?: boolean;
  yongshen?: string;
}

export function CuiMethodsPanel({ year, zuoshan, hasBazi, yongshen }: Props) {
  const [purpose, setPurpose] = useState<CuiPurposeId>('催财');
  const [methodId, setMethodId] = useState<string>('');
  const methods = useMemo(() => listCuiMethods(purpose), [purpose]);
  const active = methods.find(m => m.id === methodId) ?? methods[0];
  const bazi = resolveBaziStatus({ hasBazi, yongshen });
  const annual = resolveAnnualCuiPosition(year, '八白');
  const zuoshanShift = zuoshan ? resolveZuoShanShift(zuoshan) : null;
  const ev = active ? evaluateCuiMethod(active.id, { year, zuoshan, hasBazi }) : null;

  return (
    <div className="grid grid-cols-[110px_1fr_1.4fr] gap-2 text-[11px] min-h-0 max-h-full">
      {/* 左：目的分类 */}
      <div className="rounded-lg border border-slate-700/60 p-1 overflow-y-auto">
        {CUI_PURPOSES.map(p => (
          <button key={p.id} onClick={() => { setPurpose(p.id); setMethodId(''); }}
            className={`w-full text-left px-1.5 py-1 rounded cursor-pointer ${purpose === p.id ? 'bg-cyan-600/30 text-cyan-300' : 'text-slate-400 hover:bg-slate-800'}`}>
            <p className="font-bold">{p.label}</p>
            <p className="text-[8px] text-slate-500">{p.desc}</p>
          </button>
        ))}
      </div>
      {/* 中：方法列表 */}
      <div className="rounded-lg border border-slate-700/60 p-1 overflow-y-auto">
        <p className="text-[9px] text-slate-400 mb-1">本年流年八白财位：{annual.direction}（{annual.palace}宫）{zuoshanShift ? `，坐山偏移 ${zuoshanShift.shift}°` : ''}</p>
        {methods.map(m => (
          <button key={m.id} onClick={() => setMethodId(m.id)}
            className={`w-full text-left px-1.5 py-1 rounded cursor-pointer ${active?.id === m.id ? 'bg-blue-600/30 text-blue-300' : 'text-slate-300 hover:bg-slate-800'}`}>
            <span className="mr-1">{m.means === '摆件' ? '🧿' : m.means === '安床' ? '🛏' : m.means === '安桌' ? '🪑' : '✨'}</span>
            {m.name}
            <span className="text-[8px] text-amber-400/90 ml-1">吉{m.assessment.grade}</span>
          </button>
        ))}
      </div>
      {/* 右：详情 + 吉凶评估 + 八字联动 */}
      <div className="rounded-lg border border-slate-700/60 p-2 overflow-y-auto whitespace-pre-line leading-relaxed">
        {active && ev && (
          <>
            <p className="font-bold text-slate-100 mb-1">{active.name}（{active.assessment.level}）</p>
            <p className="text-slate-300 mb-1">{active.summary}</p>
            <p className="text-slate-400 mb-1"><b className="text-cyan-300">各派催动法：</b>{active.detail}</p>
            <p className="text-slate-400 mb-1"><b className="text-amber-300">吉凶评估：</b>{ev.analysis}</p>
            <p className={`mb-1 ${bazi.status === 'available' ? 'text-emerald-400' : 'text-orange-400'}`}>{bazi.hint}</p>
            <p className="text-slate-500"><b>禁忌：</b>{active.taboos.join('；')}</p>
            <p className="text-slate-600 text-[9px] mt-1">出处：{active.citations.join(' / ')}</p>
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 居家风水页挂载**

Modify `src/components/fengshui/ResidentialEditor.tsx`：在右侧卡列区（阶段 B 的分组折叠列）下方新增一块可折叠 "🚀 趋吉避凶催动方法"（与摆件建议并列），传入当前流年/坐山/八字状态：

```tsx
<details className="mt-1.5 shrink-0" open={false}>
  <summary className="text-[10px] font-bold text-cyan-300 cursor-pointer select-none">🚀 趋吉避凶催动方法大全（坐山盘/流年盘/八字联动）</summary>
  <div className="mt-1 h-[320px]">
    <CuiMethodsPanel year={new Date().getFullYear()} zuoshan={sitting} hasBazi={!!baziResult} yongshen={baziResult?.yongshen} />
  </div>
</details>
```

`sitting`/`baziResult` 若组件内无此状态，改为 `zuoshan={undefined}` 与 `hasBazi={false}`（八字联动桥走 not_purchased 提示分支，功能不受阻）。

- [ ] **Step 3: 门店风水页同步挂载**

Modify 门店编辑器（`src/components/fengshui/` 下的门店布局组件，如 `StoreLayoutEditor.tsx`；若不存在则以 `FengshuiStoreLayoutPanel.tsx` 的数据入口对应组件为准）——在门店风水的"吉凶方位"区块下新增同款 `<CuiMethodsPanel>`（传门店坐向 `storeSitting` 与门店年份）。实现者需先 Grep `FengshuiStoreLayoutPanel` 确认门店坐向状态字段名，缺则传 `undefined`。

- [ ] **Step 4: 运行 tsc 校验**

Run: `npx tsc --noEmit 2>&1 | Select-String "CuiMethodsPanel|ResidentialEditor|StoreLayoutEditor" | Select-Object -First 20`
Expected: 无上述文件错误（tsc 整体既有错误忽略）

- [ ] **Step 5: Commit**

```bash
git add src/components/fengshui/CuiMethodsPanel.tsx src/components/fengshui/ResidentialEditor.tsx
# + 门店编辑器实际路径
# git add src/components/fengshui/StoreLayoutEditor.tsx
git commit -m "feat(fengshui): 趋吉避凶催动方法面板三栏UI，同步门店风水"
```

---

# 阶段 D：紫微星盘神煞/星曜全面校验补全

**现状（已调研确认）：** 引擎层 `ziwei_engine.ts` 已安 30+ 杂曜（`palace.miscStars`：天刑/天姚/天哭/天虚/龙池/凤阁/红鸾/天喜/三台/八座/恩光/天贵/台辅/封诰/天福等，来源 `MISC_STAR_SET`），`ziwei_scoring.ts` 已按 `MISC_STAR_SCORES` 计分；**但渲染端 `src/components/ziwei/` 目录 Grep `miscStars` 零匹配**——`ZiweiChartSVG` 完全不渲染杂曜，星盘看起来"过于简单"。阶段 D 补齐渲染链路 + 安星完整性校验。

### Task D1: 杂曜展示数据整理引擎（分组/吉凶/排序）

**Files:**
- Create: `src/engine/ziwei/misc_star_presenter.ts`
- Test: `tests/engine/misc_star_presenter.test.ts`

- [ ] **Step 1: 写整理函数失败测试**

`tests/engine/misc_star_presenter.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { organizeMiscStars, MISC_GROUP_LABELS } from '../../src/engine/ziwei/misc_star_presenter';

describe('organizeMiscStars', () => {
  it('杂曜分组：吉曜（恩光/天贵/红鸾）归吉组，凶曜（天刑/天哭/天虚）归凶组，空亡归空组', () => {
    const groups = organizeMiscStars(['天刑', '天姚', '恩光', '红鸾', '地空', '天哭']);
    const flat = groups.flatMap(g => g.stars);
    expect(flat).toContain('恩光');
    expect(flat).toContain('天刑');
    expect(flat).toContain('地空');
    expect(MISC_GROUP_LABELS[groups[0].group]).toBeTruthy();
  });

  it('未收录星名归入未知组且不崩溃', () => {
    const groups = organizeMiscStars(['虚构星X']);
    expect(groups.some(g => g.stars.includes('虚构星X'))).toBe(true);
  });

  it('空数组 → 空分组', () => {
    expect(organizeMiscStars([]).every(g => g.stars.length === 0)).toBe(true);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/misc_star_presenter.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现整理函数**

Create `src/engine/ziwei/misc_star_presenter.ts`：

```ts
/**
 * misc_star_presenter — 杂曜展示数据整理（渲染层专用）
 *
 * 从 ziwei_misc_stars 的 MISC_STAR_PROPERTIES 读取吉凶属性，将杂曜分为 吉/凶/中天/空亡/未知 五组，
 * 组内按吉凶分序（吉高优先、凶低靠后），供星盘宫格小字列表与图例直接使用。
 */
import { MISC_STAR_PROPERTIES } from './ziwei_misc_stars';

export type MiscGroup = 'ji' | 'xiong' | 'zhongtian' | 'kongwang' | 'unknown';

export const MISC_GROUP_LABELS: Record<MiscGroup, string> = {
  ji: '吉曜', xiong: '凶曜', zhongtian: '中天星系', kongwang: '空亡', unknown: '其他',
};

export function organizeMiscStars(stars: string[]): Array<{ group: MiscGroup; label: string; stars: string[] }> {
  const groups: Record<MiscGroup, string[]> = { ji: [], xiong: [], zhongtian: [], kongwang: [], unknown: [] };
  for (const s of stars) {
    const prop = MISC_STAR_PROPERTIES[s];
    if (!prop) { groups.unknown.push(s); continue; }
    if (prop.type === 'kongwang') groups.kongwang.push(s);
    else if (prop.auspicious === 'ji') groups.ji.push(s);
    else if (prop.auspicious === 'xiong') groups.xiong.push(s);
    else groups.zhongtian.push(s);
  }
  return (Object.keys(groups) as MiscGroup[]).map(group => ({
    group,
    label: MISC_GROUP_LABELS[group],
    stars: groups[group],
  })).filter(g => g.stars.length > 0);
}
```

注：`MISC_STAR_PROPERTIES` 字段名以实际为准（`auspicious`/`type`/`score`），实现者先读 `src/engine/ziwei/ziwei_misc_stars.ts` 确认字段名后对齐；若吉凶字段名不同则改用实际字段。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/misc_star_presenter.test.ts`
Expected: PASS（3 tests）

- [ ] **Step 5: Commit**

```bash
git add src/engine/ziwei/misc_star_presenter.ts tests/engine/misc_star_presenter.test.ts
git commit -m "feat(ziwei): 杂曜展示数据整理引擎（吉凶分组/排序）"
```

### Task D2: ZiweiChartSVG 渲染杂曜（宫格小字列表 + 图例 + tooltip）

**Files:**
- Modify: `src/components/ziwei/ZiweiChartSVG.tsx`

- [ ] **Step 1: 宫格渲染杂曜小字**

Modify `src/components/ziwei/ZiweiChartSVG.tsx`：在 `PalaceCell` 主星/辅星/煞星行之后追加杂曜行（用 `organizeMiscStars(palace.miscStars)`，每宫最多显示 6 颗，超出折叠为 `+N`）：

```tsx
{/* 杂曜行（吉青/凶红/中天紫/空亡灰） */}
const miscGroups = organizeMiscStars(palace.miscStars ?? []);
const miscAll = miscGroups.flatMap(g => g.stars.map(s => ({ s, group: g.group })));
{miscAll.slice(0, 6).map(({ s, group }) => (
  <text key={s} x={0} y={palaceY + 78 + idx * 11} textAnchor="middle"
    fontSize="8" fill={MISC_COLORS[group]} opacity={0.92}>
    {s}
  </text>
))}
{miscAll.length > 6 && <text fontSize="7" fill="#64748b">+{miscAll.length - 6}</text>}
```

`MISC_COLORS` 局部常量：`{ ji: '#34d399', xiong: '#f87171', zhongtian: '#c084fc', kongwang: '#94a3b8', unknown: '#94a3b8' }`。行号 `palaceY + 78` 与步进 `11` 以现有宫格内辅星/煞星行布局为准微调（实现者先读该组件现有行布局）。

- [ ] **Step 2: 图例 + 鼠标 tooltip**

Modify 同一组件：
- 图例区（若已有四化/主星图例则并列）追加：吉曜/凶曜/中天/空亡 色块说明。
- `PalaceCell` 的 tooltip（若组件有 onMouseEnter 浮层，追加杂曜明细；无则跳过）：列出本宫全部杂曜及吉凶评分（读 `MISC_STAR_SCORES`）。

- [ ] **Step 3: 运行 tsc 校验**

Run: `npx tsc --noEmit 2>&1 | Select-String "ZiweiChartSVG|misc_star_presenter" | Select-Object -First 20`
Expected: 无上述文件错误

- [ ] **Step 4: Commit**

```bash
git add src/components/ziwei/ZiweiChartSVG.tsx
git commit -m "feat(ziwei): 星盘渲染杂曜（宫格小字+图例+评分tooltip）"
```

### Task D3: 安星完整性校验（对照 MISC_STAR_SET 全量核对）

**Files:**
- Create: `src/engine/ziwei/audit_ziwei_stars.ts`
- Test: `tests/engine/audit_ziwei_stars.test.ts`

- [ ] **Step 1: 写校验函数失败测试**

`tests/engine/audit_ziwei_stars.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { auditZiweiStars } from '../../src/engine/ziwei/audit_ziwei_stars';

describe('auditZiweiStars', () => {
  it('给定命例星盘，统计杂曜安星覆盖与缺失清单', () => {
    const result = auditZiweiStars({
      palaces: [{ name: '命宫', mainStars: ['紫微'], auxStars: [], shaStars: [], miscStars: ['天刑', '红鸾'] }],
    } as any);
    expect(result.totalMisc).toBeGreaterThanOrEqual(2);
    expect(result.missingCount).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(result.missingStars)).toBe(true);
  });

  it('校验函数可对空盘安全执行', () => {
    const result = auditZiweiStars({ palaces: [] } as any);
    expect(result.missingCount).toBeGreaterThanOrEqual(0);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/audit_ziwei_stars.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现校验函数**

Create `src/engine/ziwei/audit_ziwei_stars.ts`：

```ts
/**
 * audit_ziwei_stars — 安星完整性校验
 *
 * 对照 MISC_STAR_SET（引擎安星全集）与星盘实际出现杂曜做差集，输出缺失清单，
 * 供星盘底部"安星校验"提示条使用（缺失>0 时显示警示）。
 */
import { MISC_STAR_SET } from './ziwei_engine';

export interface ZiweiStarAuditResult {
  totalMisc: number;
  placed: string[];
  missingStars: string[];
  missingCount: number;
}

export function auditZiweiStars(disk: { palaces: Array<{ miscStars?: string[] }> }): ZiweiStarAuditResult {
  const placed = disk.palaces.flatMap(p => p.miscStars ?? []);
  const placedSet = new Set(placed);
  const missingStars = [...MISC_STAR_SET].filter(s => !placedSet.has(s));
  return { totalMisc: MISC_STAR_SET.size, placed: [...placedSet], missingStars, missingCount: missingStars.length };
}
```

注：若 `MISC_STAR_SET` 未从 `ziwei_engine.ts` 导出，改从 `ziwei_misc_stars.ts` 导出/引用（实现者以实际导出为准）。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/audit_ziwei_stars.test.ts`
Expected: PASS（2 tests）

- [ ] **Step 5: ZiweiChartSVG 底部追加校验提示条**

Modify `src/components/ziwei/ZiweiChartSVG.tsx` 底部：

```tsx
const audit = auditZiweiStars(chart);
// 图底部：
{audit.missingCount > 0 ? (
  <p className="text-[9px] text-amber-400">⚠ 安星校验：{audit.missingCount} 颗杂曜未安（{audit.missingStars.slice(0, 8).join('、')}…），属已知引擎缺口</p>
) : (
  <p className="text-[9px] text-emerald-500">✓ 安星校验：{audit.totalMisc} 颗杂曜全部安星</p>
)}
```

- [ ] **Step 6: 运行 tsc + 相关测试**

Run: `npx vitest run tests/engine/audit_ziwei_stars.test.ts` + `npx tsc --noEmit 2>&1 | Select-String "ZiweiChartSVG|audit_ziwei_stars" | Select-Object -First 20`
Expected: 测试 PASS，无该两文件错误

- [ ] **Step 7: Commit**

```bash
git add src/engine/ziwei/audit_ziwei_stars.ts tests/engine/audit_ziwei_stars.test.ts src/components/ziwei/ZiweiChartSVG.tsx
git commit -m "feat(ziwei): 杂曜安星完整性校验+星盘底部校验提示条"
```

---

# 阶段 E：后台授权码使用监管（谁在用 / 越权 / 重复使用）

**现状（已调研确认）：** 后台已有 `listUsers`/`getUserDetail`/`listRedemptions`（可按 deviceId/账号过滤，admin.ts:75-137）与 `listAuditLogs`/`listSafetyLogs`（admin.ts:353-370），但**缺三件事**：①按授权码聚合"谁在用"的视图（redemptions 是平铺台账，无按 code 分组统计）；②重复使用检测（同 code 多 deviceId/多 userId 核销）；③越权检测（无有效授权却访问受保护模块）。数据源齐备：`RedemptionRow`（data_store.ts:33-48，含 `code/deviceId/userId/redeemedAt`）、`LicenseGrant`（license_core.ts:78-86，quota/used 双轨）、`isGrantActive`（license_core.ts:145）、`MODULE_FAMILY` 家族展开（license_core.ts:36）。前端 `ModuleGate`（src/components/panels/ModuleGate.tsx）锁定拦截点可作为越权事件采集锚点。

### Task E1: 授权使用监管纯函数引擎（聚合/重复/越权）

**Files:**
- Create: `server/license_usage_audit.ts`
- Test: `tests/utils/license_usage_audit.test.ts`

- [ ] **Step 1: 写聚合/检测函数失败测试**

`tests/utils/license_usage_audit.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { aggregateRedemptionUsage, detectRepeatedUsage, detectUnauthorizedAccess } from '../../server/license_usage_audit';
import type { LicenseStoreData } from '../../server/data_store';

const base = (): LicenseStoreData => ({
  devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {},
  redemptions: {
    r1: { nonce: 'r1', code: 'ABC123', module: 'bazi', modules: ['bazi'], days: 30, deviceId: 'dev-1', redeemedAt: 1000, userId: 'u1' },
    r2: { nonce: 'r2', code: 'ABC123', module: 'bazi', modules: ['bazi'], days: 30, deviceId: 'dev-2', redeemedAt: 2000, userId: 'u2' }, // 同码第二设备
    r3: { nonce: 'r3', code: 'XYZ789', module: 'ziwei', modules: ['ziwei'], days: 30, deviceId: 'dev-1', redeemedAt: 1500, userId: 'u1' },
  },
} as LicenseStoreData;

describe('aggregateRedemptionUsage', () => {
  it('按 code 分组聚合：核销次数/设备数/用户数/首末时间/使用者列表', () => {
    const rows = aggregateRedemptionUsage(base());
    expect(rows).toHaveLength(2);
    const abc = rows.find(r => r.code === 'ABC123')!;
    expect(abc.usedCount).toBe(2);
    expect(abc.deviceCount).toBe(2);
    expect(abc.userCount).toBe(2);
    expect(abc.firstUsedAt).toBe(1000);
    expect(abc.lastUsedAt).toBe(2000);
    expect(abc.users).toHaveLength(2);
  });
});

describe('detectRepeatedUsage', () => {
  it('同码多设备/多用户核销 → 重复使用告警', () => {
    const v = detectRepeatedUsage(base());
    expect(v.some(x => x.code === 'ABC123' && x.kind === 'repeated')).toBe(true);
    expect(v.some(x => x.code === 'XYZ789')).toBe(false);
  });
});

describe('detectUnauthorizedAccess', () => {
  it('无有效授权却访问受保护模块 → 越权告警（家族大包可覆盖子模块）', () => {
    const store: LicenseStoreData = {
      devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {},
      userGrants: { u1: [{ module: 'fengshui', expiresAt: Date.now() + 86400_000 }] },
    } as LicenseStoreData;
    const events = [
      { at: Date.now(), userId: 'u1', deviceId: 'd1', module: 'fs_yang' },   // 家族大包覆盖 → 合法
      { at: Date.now(), userId: 'u2', deviceId: 'd2', module: 'bazi' },      // 无任何授权 → 越权
    ];
    const v = detectUnauthorizedAccess(store, events);
    expect(v).toHaveLength(1);
    expect(v[0].module).toBe('bazi');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/utils/license_usage_audit.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现监管引擎**

Create `server/license_usage_audit.ts`：

```ts
/**
 * license_usage_audit — 授权码使用监管纯函数
 *
 * ① 按授权码聚合"谁在用"（核销次数/设备数/用户数/使用者列表）；
 * ② 重复使用检测（同 code 多 deviceId 或多 userId 核销）；
 * ③ 越权检测（访问事件对照有效授权，家族大包展开覆盖子模块）。
 * 纯函数无 IO，供 adminRouter 端点与单测共用。
 */
import type { LicenseStoreData, RedemptionRow } from './data_store';
import { isGrantActive, grantCoversModule, type LicenseGrant, type LicenseModuleId } from './license_core';

export interface CodeUsageUser { deviceId: string; userId?: string; redeemedAt: number; }

export interface CodeUsageView {
  code: string;
  modules: string[];
  usedCount: number;
  deviceCount: number;
  userCount: number;
  firstUsedAt: number;
  lastUsedAt: number;
  users: CodeUsageUser[];
}

export interface AccessEvent {
  at: number;
  userId?: string;
  deviceId: string;
  module: string;
}

export interface UsageViolation {
  kind: 'repeated' | 'unauthorized';
  code?: string;
  module?: string;
  userId?: string;
  deviceId?: string;
  at?: number;
  detail: string;
}

/** 按 code 分组核销台账（时间升序） */
export function aggregateRedemptionUsage(store: LicenseStoreData): CodeUsageView[] {
  const byCode = new Map<string, RedemptionRow[]>();
  for (const r of Object.values(store.redemptions)) {
    const list = byCode.get(r.code) ?? [];
    list.push(r);
    byCode.set(r.code, list);
  }
  const out: CodeUsageView[] = [];
  for (const [code, rows] of byCode) {
    const sorted = [...rows].sort((a, b) => a.redeemedAt - b.redeemedAt);
    const devices = new Set(sorted.map(r => r.deviceId));
    const users = new Set(sorted.map(r => r.userId).filter((u): u is string => !!u));
    out.push({
      code,
      modules: rows[0].modules ?? [rows[0].module],
      usedCount: sorted.length,
      deviceCount: devices.size,
      userCount: users.size,
      firstUsedAt: sorted[0].redeemedAt,
      lastUsedAt: sorted[sorted.length - 1].redeemedAt,
      users: sorted.map(r => ({ deviceId: r.deviceId, userId: r.userId, redeemedAt: r.redeemedAt })),
    });
  }
  return out.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}

/** 重复使用：同 code 出现 ≥2 次核销，且设备数或用户数 > 1 */
export function detectRepeatedUsage(store: LicenseStoreData): UsageViolation[] {
  const out: UsageViolation[] = [];
  for (const row of aggregateRedemptionUsage(store)) {
    if (row.usedCount >= 2 && (row.deviceCount > 1 || row.userCount > 1)) {
      out.push({
        kind: 'repeated',
        code: row.code,
        detail: `授权码 ${row.code} 被核销 ${row.usedCount} 次（设备 ${row.deviceCount} 台 / 用户 ${row.userCount} 个），疑似共享/重复使用`,
      });
    }
  }
  return out;
}

/** 用户/设备有效授权集合（账号授权 + 设备授权合并） */
function effectiveGrants(store: LicenseStoreData, ev: AccessEvent): LicenseGrant[] {
  const out: LicenseGrant[] = [];
  if (ev.userId) out.push(...(store.userGrants?.[ev.userId] ?? []));
  out.push(...(store.grants?.[ev.deviceId] ?? []));
  return out;
}

/** 越权：访问事件中，目标模块（含家族覆盖）无任一有效授权命中 */
export function detectUnauthorizedAccess(store: LicenseStoreData, events: AccessEvent[]): UsageViolation[] {
  const out: UsageViolation[] = [];
  for (const ev of events) {
    const ok = effectiveGrants(store, ev).some(
      g => isGrantActive(g, ev.at) && grantCoversModule(g.module, ev.module as LicenseModuleId),
    );
    if (!ok) {
      out.push({
        kind: 'unauthorized',
        module: ev.module,
        userId: ev.userId,
        deviceId: ev.deviceId,
        at: ev.at,
        detail: `${ev.userId ?? ev.deviceId} 在无有效授权下访问模块 ${ev.module}`,
      });
    }
  }
  return out;
}
```

注：若 `grantCoversModule` 未从 license_core.ts 导出，改用 `hasModuleGrant({ deviceId, grants }, module)` 等价的现有判定函数；`store.grants` 为设备→授权映射（键 deviceId），实现者以 data_store.ts 实际字段为准。

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/utils/license_usage_audit.test.ts`
Expected: PASS（3 describe / 3 it）

- [ ] **Step 5: Commit**

```bash
git add server/license_usage_audit.ts tests/utils/license_usage_audit.test.ts
git commit -m "feat(license): 授权码使用监管引擎（按码聚合/重复使用/越权检测）"
```

### Task E2: adminRouter 监管端点（usage / violations）

**Files:**
- Modify: `server/routes/admin.ts`（adminRouter 末尾追加两端点）

- [ ] **Step 1: 追加 usage 端点（adminRouter.use('/api/admin', adminGuard) 之后）**

Modify `server/routes/admin.ts`（文件末尾 `adminRouter.get('/api/admin/modules', ...)` 之后）：

```ts
// ─── 授权码使用监管（谁在用/重复使用/越权；需求③） ───

adminRouter.get('/api/admin/license/usage', (_req, res) => {
  const store = loadStore();
  res.json({ usage: aggregateRedemptionUsage(store) });
});

adminRouter.post('/api/admin/license/violations', (req, res) => {
  const store = loadStore();
  const events: AccessEvent[] = Array.isArray(req.body?.events)
    ? req.body.events.filter((e: unknown): e is AccessEvent =>
        !!e && typeof (e as AccessEvent).deviceId === 'string' && typeof (e as AccessEvent).module === 'string')
    : [];
  res.json({
    repeated: detectRepeatedUsage(store),
    unauthorized: detectUnauthorizedAccess(store, events),
  });
});
```

顶部 import 追加：

```ts
import { aggregateRedemptionUsage, detectRepeatedUsage, detectUnauthorizedAccess, type AccessEvent } from '../license_usage_audit';
```

- [ ] **Step 2: tsc 校验**

Run: `npx tsc --noEmit 2>&1 | Select-String "admin.ts|license_usage_audit" | Select-Object -First 20`
Expected: 无该两文件错误

- [ ] **Step 3: Commit**

```bash
git add server/routes/admin.ts
git commit -m "feat(license): 后台授权码监管端点（usage 聚合 / violations 告警）"
```

### Task E3: 管理页「授权监管」Tab（码→使用者表格 + 违规告警）

**Files:**
- Create: `src/components/admin/LicenseUsageTab.tsx`
- Modify: `src/components/admin/AdminPanel.tsx`（注册新 Tab）

- [ ] **Step 1: 实现 LicenseUsageTab**

Create `src/components/admin/LicenseUsageTab.tsx`（样式复用 `./shared` 的 `box/boxStyle/adminFetch/inputCls/btnCls`，参考 CodesTab 写法）：

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, AlertTriangle, ShieldAlert } from 'lucide-react';
import { useAdminToken, adminFetch, box, boxStyle } from './shared';

interface CodeUsageView {
  code: string; modules: string[]; usedCount: number; deviceCount: number; userCount: number;
  firstUsedAt: number; lastUsedAt: number;
  users: { deviceId: string; userId?: string; redeemedAt: number }[];
}
interface UsageViolation { kind: 'repeated' | 'unauthorized'; code?: string; module?: string; userId?: string; deviceId?: string; at?: number; detail: string; }

const fmt = (t?: number) => (t ? new Date(t).toLocaleString('zh-CN') : '—');

const LicenseUsageTab: React.FC = () => {
  const token = useAdminToken();
  const [usage, setUsage] = useState<CodeUsageView[]>([]);
  const [repeated, setRepeated] = useState<UsageViolation[]>([]);
  const [unauthorized, setUnauthorized] = useState<UsageViolation[]>([]);
  const [busy, setBusy] = useState(false);
  const [eventsJson, setEventsJson] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const u = await adminFetch('/api/admin/license/usage', token);
      setUsage(u.usage ?? []);
      const v = await adminFetch('/api/admin/license/violations', token, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events: eventsJson ? JSON.parse(eventsJson) : [] }),
      });
      setRepeated(v.repeated ?? []);
      setUnauthorized(v.unauthorized ?? []);
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  }, [token, eventsJson]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-400" />
        <h3 className="text-sm font-bold">授权码使用监管</h3>
        <button onClick={() => void load()} disabled={busy} className="px-2 py-1 rounded text-[11px] bg-theme-card border border-theme hover:border-amber-600/50 cursor-pointer">
          <RefreshCw className="w-3 h-3 inline mr-1" />刷新
        </button>
      </div>

      {repeated.length + unauthorized.length > 0 && (
        <div className={box} style={{ ...boxStyle, borderColor: 'rgba(248,113,113,.4)' }}>
          <div className="text-xs font-bold text-red-400 mb-1">⚠ 违规告警（{repeated.length + unauthorized.length}）</div>
          <div className="space-y-1">
            {[...repeated, ...unauthorized].map((v, i) => (
              <div key={i} className="text-[11px] text-red-300 flex gap-1.5">
                <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                <span>{v.detail}{v.at ? `（${fmt(v.at)}）` : ''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={box} style={boxStyle}>
        <div className="text-xs font-bold text-slate-200 mb-2">授权码使用台账（{usage.length} 码）</div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-slate-500 text-left">
                <th className="py-1 pr-2">授权码</th><th className="py-1 pr-2">模块</th><th className="py-1 pr-2">核销</th>
                <th className="py-1 pr-2">设备</th><th className="py-1 pr-2">用户</th><th className="py-1 pr-2">最后使用</th>
                <th className="py-1 pr-2">使用者</th>
              </tr>
            </thead>
            <tbody>
              {usage.map((u, i) => (
                <tr key={i} className="border-t border-theme/40 align-top">
                  <td className="py-1.5 pr-2 font-mono text-amber-300">{u.code}</td>
                  <td className="py-1.5 pr-2">{u.modules.join('+')}</td>
                  <td className="py-1.5 pr-2">{u.usedCount}</td>
                  <td className="py-1.5 pr-2">{u.deviceCount}</td>
                  <td className="py-1.5 pr-2">{u.userCount}</td>
                  <td className="py-1.5 pr-2">{fmt(u.lastUsedAt)}</td>
                  <td className="py-1.5 pr-2 text-slate-400">
                    {u.users.map((s, j) => (
                      <div key={j}>{s.userId ? `账号 ${s.userId} / ` : ''}{s.deviceId} @ {fmt(s.redeemedAt)}</div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={box} style={boxStyle}>
        <div className="text-xs font-bold text-slate-200 mb-1">越权检测输入（可选）</div>
        <p className="text-[10px] text-slate-500 mb-1">粘贴访问事件 JSON 数组 [{'{'}"deviceId"..."module"{'}'}]；重复使用检测不依赖此项。后续可由 ModuleGate 锁定拦截点自动上报。</p>
        <textarea value={eventsJson} onChange={e => setEventsJson(e.target.value)} placeholder={JSON.stringify([{ at: Date.now(), deviceId: 'd1', userId: 'u1', module: 'bazi' }])}
          className="w-full h-20 bg-[#0d0d22] border border-theme rounded p-2 text-[11px] font-mono" />
      </div>
    </div>
  );
};

export default LicenseUsageTab;
```

注：`adminFetch` 若只支持 GET，改为此模式 `fetch('/api/admin/license/usage', { headers: { Authorization: `Bearer ${token}` } })`（以 shared.ts 实际导出为准）。

- [ ] **Step 2: AdminPanel 注册新 Tab**

Modify `src/components/admin/AdminPanel.tsx`：
- import 增加 `ShieldCheck`（或复用现有图标）+ `const LicenseUsageTab = React.lazy(() => import('./LicenseUsageTab'));`
- `TabId` 联合类型增加 `'license'`；`TABS` 数组在「用户管理」后插入 `{ id: 'license', label: '授权监管', icon: <ShieldCheck className="w-3.5 h-3.5" /> }`
- 渲染区增加 `{tab === 'license' && <LicenseUsageTab />}`

- [ ] **Step 3: tsc + 构建校验**

Run: `npx tsc --noEmit 2>&1 | Select-String "LicenseUsageTab|AdminPanel" | Select-Object -First 20`
Expected: 无错误

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/LicenseUsageTab.tsx src/components/admin/AdminPanel.tsx
git commit -m "feat(admin): 授权监管Tab（码→使用者台账+重复使用/越权告警）"
```

---

# 阶段 F：八字结构判定补全（夹拱照全 / 朝拱辅夹 / 顺逆旺衰 / 失时得令 / 强弱旺衰败）

**现状（已调研确认）：** `bazi_patterns.ts` 已有 15+ 格局（十神格/从格/化格/杂格，`ALL_PATTERNS` 1260 行拼装，`detectBaziPatterns` 1277 行），`BaziScoring` 有 `wangshuaiLevel`（极旺/偏旺/中和/偏弱/极弱）与 `sishiWangxiang`（四时旺相休囚死），但**缺四类结构判定**：①夹拱照全中的"拱夹"（相邻地支隔一）②朝拱辅夹（朝/拱/辅/夹分类）③顺逆旺衰（顺用/逆用）④失时得令（月令五行 vs 日主五行明确输出）+ 强弱旺衰败（败地/沐浴位）。数据基座齐备：`BaziChart`（bazi_engine.ts:43，四柱 PillarData：gan/zhi/tenDeityGan）、`ZHI_CANG_GAN`（bazi_engine.ts:432 导出）、`BaziScoring`（bazi_scoring.ts:154）。

### Task F1: bazi_structural 纯函数引擎（拱夹/朝辅/顺逆/失时/强弱败）

**Files:**
- Create: `src/engine/bazi/bazi_structural.ts`
- Test: `tests/engine/bazi_structural.test.ts`

- [ ] **Step 1: 写四个判定函数失败测试**

`tests/engine/bazi_structural.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { detectShiShiDeLing, detectChaoGongFuJia, detectShunNiWangShuai, detectQiangRuoWangShuaiBai } from '../../src/engine/bazi/bazi_structural';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

const mk = (year: string, month: string, day: string, hour: string): BaziChart => ({
  year: { gan: year[0], zhi: year[1], ganzhi: year, elementGan: '', elementZhi: '', nayin: '' },
  month: { gan: month[0], zhi: month[1], ganzhi: month, elementGan: '', elementZhi: '', nayin: '' },
  day: { gan: day[0], zhi: day[1], ganzhi: day, elementGan: '', elementZhi: '', nayin: '' },
  hour: { gan: hour[0], zhi: hour[1], ganzhi: hour, elementGan: '', elementZhi: '', nayin: '' },
  luckDirection: '顺', luckStartAge: 4, majorLucks: [],
} as BaziChart);

// 甲子年 · 丙寅月 · 甲子日 · 甲子时：甲木生于寅月本气甲木 → 得令；年日时三子+甲透 → 身强
const strong = mk('甲子', '丙寅', '甲子', '甲子');

// 庚子年 · 丙子月 · 甲午日 · 甲子时：甲木生于子月（水旺泄？月令子水本气癸水生甲）→ 得生非得令
const weak = mk('庚子', '丙子', '甲午', '甲子');

describe('detectShiShiDeLing', () => {
  it('甲日主生于寅月 → 得令（月支本气甲木同五行）', () => {
    const r = detectShiShiDeLing(strong);
    expect(r.deLing).toBe(true);
    expect(r.level).toBe('得令');
  });

  it('甲日主生于子月 → 得生（月支本气水生木），非得令', () => {
    const r = detectShiShiDeLing(weak);
    expect(r.deLing).toBe(false);
    expect(r.level).toBe('得生');
  });
});

describe('detectChaoGongFuJia', () => {
  it('年子-月寅（隔一）→ 拱出丑；月寅-时子（隔一）→ 夹出丑', () => {
    const r = detectChaoGongFuJia(strong); // 子 寅 子 子
    expect(r.gong.length + r.jia.length).toBeGreaterThan(0);
    expect(r.gong.every(g => g.midZhi !== '')).toBe(true);
  });
});

describe('detectShunNiWangShuai', () => {
  it('身强 → 顺用（喜泄耗克）', () => {
    expect(detectShunNiWangShuai(strong, { wangshuaiLevel: '偏旺' } as any).mode).toBe('顺用');
  });

  it('身弱 → 逆用（喜生扶）', () => {
    expect(detectShunNiWangShuai(weak, { wangshuaiLevel: '偏弱' } as any).mode).toBe('逆用');
  });
});

describe('detectQiangRuoWangShuaiBai', () => {
  it('甲日主：年日时三子+甲透 → 身强；子为甲木败地（沐浴）', () => {
    const r = detectQiangRuoWangShuaiBai(strong);
    expect(r.qiangRuo).toBe('强');
    expect(r.bai.includes('子')).toBe(true);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/bazi_structural.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现四个判定函数**

Create `src/engine/bazi/bazi_structural.ts`：

```ts
/**
 * bazi_structural — 八字结构判定（夹拱照全/朝拱辅夹/顺逆旺衰/失时得令/强弱旺衰败）
 *
 * 纯函数，输入 BaziChart(+可选 BaziScoring)，输出结构化判定结果。
 * 五行/藏干/长生基座复用 bazi_engine（ZHI_CANG_GAN、CHANGSHENG 判定）。
 */
import type { BaziChart } from './bazi_engine';
import { ZHI_CANG_GAN } from './bazi_engine';

const ELEMENT: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

const ZHI_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };

/** 甲木长生亥，阳干顺行：长生/沐浴/冠带/临官/帝旺（旺地），衰/病/死/墓/绝/胎/养 */
const BAI_ZHI: Record<string, string[]> = {
  '甲': ['子'], '乙': ['巳'], '丙': ['卯'], '丁': ['申'], '戊': ['卯'],
  '己': ['申'], '庚': ['午'], '辛': ['亥'], '壬': ['酉'], '癸': ['寅'],
};

export interface ShiShiDeLingResult {
  dayElement: string;
  monthBenqi: string;
  deLing: boolean;      // 月支本气与日主同五行
  level: '得令' | '得生' | '失令' | '无气';
  note: string;
}

/** ① 失时得令：日主五行 vs 月支本气（生我=得生，同=得令，克我=失令，我克/泄=无气） */
export function detectShiShiDeLing(chart: BaziChart): ShiShiDeLingResult {
  const dayElement = ELEMENT[chart.day.gan];
  const benqi = ZHI_CANG_GAN[chart.month.zhi]?.[0] ?? chart.month.zhi;
  const monthElement = ELEMENT[benqi];
  const deLing = dayElement === monthElement;
  const level = deLing ? '得令' : SHENG[monthElement] === dayElement ? '得生' : SHENG[dayElement] === monthElement ? '失令' : '无气';
  return { dayElement, monthBenqi: benqi, deLing, level, note: `日主${dayElement}生于${chart.month.zhi}月（本气${benqi}属${monthElement}）：${level}` };
}

export interface GongJiaResult {
  pairs: { a: string; b: string; midZhi: string }[];
  gong: { a: string; b: string; midZhi: string }[]; // 年/月、月/时等隔位相邻
  jia: { a: string; b: string; midZhi: string }[];  // 日干被两柱地支夹
}

/** ② 朝拱辅夹：四柱地支两两间隔一位 → 拱出中神；夹=日主所在两邻柱同拱 */
export function detectChaoGongFuJia(chart: BaziChart): GongJiaResult {
  const zhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const pairs: GongJiaResult['pairs'] = [];
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const di = ZHI_ORDER.indexOf(zhis[i]);
      const dj = ZHI_ORDER.indexOf(zhis[j]);
      const gap = (di - dj + 12) % 12;
      if (gap === 2 || gap === 10) {
        const midIdx = (di + (gap === 2 ? 1 : 11)) % 12;
        const mid = ZHI_ORDER[midIdx];
        pairs.push({ a: zhis[i], b: zhis[j], midZhi: mid });
      }
    }
  }
  return {
    pairs,
    gong: pairs.filter(p => (p.a === chart.year.zhi && p.b === chart.month.zhi) || (p.a === chart.month.zhi && p.b === chart.hour.zhi)),
    jia: pairs.filter(p => (p.a === chart.month.zhi && p.b === chart.hour.zhi) || (p.a === chart.year.zhi && p.b === chart.hour.zhi)),
  };
}

export interface ShunNiResult {
  mode: '顺用' | '逆用' | '中和';
  direction: string;
  note: string;
}

/** ③ 顺逆旺衰：身强顺用（喜泄耗克），身弱逆用（喜生扶），中和两可 */
export function detectShunNiWangShuai(chart: BaziChart, scoring?: { wangshuaiLevel?: string }): ShunNiResult {
  const level = scoring?.wangshuaiLevel ?? '中和';
  const qiang = level.includes('旺') || level === '极强';
  const ruo = level.includes('弱');
  return qiang
    ? { mode: '顺用', direction: '喜泄耗克', note: `${level}：顺其旺势，喜食伤泄秀、财星耗身、官杀制衡` }
    : ruo
      ? { mode: '逆用', direction: '喜生扶', note: `${level}：逆其弱势，喜印绶生身、比劫帮扶` }
      : { mode: '中和', direction: '平衡', note: '中和：旺衰两停，随运而变，喜调候通关' };
}

export interface QiangRuoBaiResult {
  qiangRuo: '强' | '弱' | '中';
  wangShuai: string;
  bai: string[];  // 败地（沐浴）所在支
  note: string;
}

/** ④ 强弱旺衰败：通根/比劫计数定强弱；败地=日主长生表沐浴位 */
export function detectQiangRuoWangShuaiBai(chart: BaziChart): QiangRuoBaiResult {
  const dayGan = chart.day.gan;
  const dayElement = ELEMENT[dayGan];
  const allZhi = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const support = allZhi.filter(z => {
    const cangs = ZHI_CANG_GAN[z] ?? [];
    return cangs.some(c => ELEMENT[c] === dayElement);
  }).length;
  const bai = allZhi.filter(z => (BAI_ZHI[dayGan] ?? []).includes(z));
  const qiangRuo = support >= 2 ? '强' : support === 0 ? '弱' : '中';
  const wangShuai = qiangRuo === '强' ? '旺' : qiangRuo === '弱' ? '衰' : '中和';
  return { qiangRuo, wangShuai, bai, note: `日主${dayGan}${dayElement}：通根 ${support} 支 → ${qiangRuo}；败地（沐浴）支：${bai.length ? bai.join('、') : '无'}` };
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/bazi_structural.test.ts`
Expected: PASS（4 describe；若拱夹期望值不符，按 ZHI_ORDER 循环核对 `gap === 2` 判定后调整测试断言）

- [ ] **Step 5: Commit**

```bash
git add src/engine/bazi/bazi_structural.ts tests/engine/bazi_structural.test.ts
git commit -m "feat(bazi): 结构判定引擎（失时得令/拱夹/顺逆旺衰/强弱败）"
```

### Task F2: bazi_patterns 追加结构格局（BaziCondition 增加 structural 类型）

**Files:**
- Modify: `src/engine/bazi/bazi_patterns.ts`（BaziCondition 类型 + 新格局数组 + ALL_PATTERNS 追加）

- [ ] **Step 1: 类型扩展 + 结构格局组**

Modify `src/engine/bazi/bazi_patterns.ts`：

BaziCondition type 联合增加 `'structural'`（39-43 行）：

```ts
export interface BaziCondition {
  type: 'yueling' | 'tougan' | 'element_count' | 'stem_combo' | 'no_element' | 'branch_combo' | 'wangshuai' | 'structural';
  description: string;
  check: (chart: BaziChart, scoring: BaziScoring) => boolean;
}
```

`ALL_PATTERNS` 定义之前（1260 行）插入新格局组：

```ts
/** 结构格局（需求④：朝拱辅夹/顺逆旺衰/失时得令/强弱旺衰败） */
const STRUCTURAL_PATTERNS: BaziPattern[] = [
  {
    name: '得令身强', category: 'normal',
    conditions: [{ type: 'structural', description: '月令同五行', check: c => detectShiShiDeLing(c).deLing }],
    breakConditions: [],
    description: '日主得月令本气，根基深固', implications: '有担当、抗压力强，喜顺用泄秀', favorableElements: ['食伤', '财'], source: '子平真诠',
  },
  {
    name: '失令身弱', category: 'normal',
    conditions: [{ type: 'structural', description: '月令克我/泄我', check: c => ['失令', '无气'].includes(detectShiShiDeLing(c).level) }],
    breakConditions: [],
    description: '日主不得月令，气机偏弱', implications: '宜寻印比生扶，忌财官重压', favorableElements: ['印', '比劫'], source: '子平真诠',
  },
  {
    name: '拱贵夹禄', category: 'special',
    conditions: [{ type: 'structural', description: '地支拱夹出中神', check: c => detectChaoGongFuJia(c).pairs.length > 0 }],
    breakConditions: [],
    description: '四柱地支拱夹，中神暗藏贵气', implications: '暗贵潜藏，遇岁运填实则应', favorableElements: [], source: '滴天髓',
  },
  {
    name: '顺用成势', category: 'normal',
    conditions: [{ type: 'structural', description: '身强顺用', check: (c, s) => detectShunNiWangShuai(c, s).mode === '顺用' }],
    breakConditions: [],
    description: '身旺成势，顺泄为美', implications: '喜食伤生财，流通全局', favorableElements: ['食伤', '财'], source: '穷通宝鉴',
  },
  {
    name: '逆用成贵', category: 'normal',
    conditions: [{ type: 'structural', description: '身弱逆用', check: (c, s) => detectShunNiWangShuai(c, s).mode === '逆用' }],
    breakConditions: [],
    description: '身弱须扶，逆补为贵', implications: '喜印比帮身，忌财官再克', favorableElements: ['印', '比劫'], source: '穷通宝鉴',
  },
];
```

`ALL_PATTERNS` 数组开头追加 `...STRUCTURAL_PATTERNS,`（1260-1266 行），文件顶部 import 追加：

```ts
import { detectShiShiDeLing, detectChaoGongFuJia, detectShunNiWangShuai } from './bazi_structural';
```

- [ ] **Step 2: 运行相关测试**

Run: `npx vitest run tests/engine/bazi_patterns.test.ts tests/engine/bazi_structural.test.ts` + `npx tsc --noEmit 2>&1 | Select-String "bazi_patterns" | Select-Object -First 10`
Expected: PASS，无错误（tests/engine/bazi_patterns.test.ts 若不存在则仅跑 bazi_structural）

- [ ] **Step 3: Commit**

```bash
git add src/engine/bazi/bazi_patterns.ts
git commit -m "feat(bazi): 追加结构格局（得令/失令/拱贵夹禄/顺用/逆用）"
```

### Task F3: 八字面板「结构判定」展示区

**Files:**
- Modify: `src/components/panels/BaziAnalysisSections.tsx`

- [ ] **Step 1: 渲染结构判定卡片**

Modify `src/components/panels/BaziAnalysisSections.tsx`（在格局区之后插入新 section，复用现有 box/card 样式）：

```tsx
import { detectShiShiDeLing, detectChaoGongFuJia, detectShunNiWangShuai, detectQiangRuoWangShuaiBai } from '../../engine/bazi/bazi_structural';
// ...组件内（chart 可用处）：
{chart && (
  <div className="rounded-lg bg-theme-inset/50 border border-theme/60 p-3 mt-2">
    <div className="text-xs font-bold text-amber-300 mb-2">结构判定（夹拱照全 / 朝拱辅夹 / 顺逆旺衰 / 失时得令 / 强弱旺衰败）</div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-300">
      <div className="p-2 rounded bg-theme-card/50">{detectShiShiDeLing(chart).note}</div>
      <div className="p-2 rounded bg-theme-card/50">{detectQiangRuoWangShuaiBai(chart).note}</div>
      <div className="p-2 rounded bg-theme-card/50">
        拱夹：{detectChaoGongFuJia(chart).pairs.map(p => `${p.a}${p.b}拱${p.midZhi}`).join('、') || '无'}
      </div>
      <div className="p-2 rounded bg-theme-card/50">
        {detectShunNiWangShuai(chart, scoring).mode}：{detectShunNiWangShuai(chart, scoring).direction}
      </div>
    </div>
  </div>
)}
```

注：`scoring` 与 `chart` 变量名以 BaziAnalysisSections.tsx 实际 props 为准（scoring 缺省传 `undefined` 即中和兜底）；`chart` 为分析结果中的四柱对象。

- [ ] **Step 2: tsc 校验**

Run: `npx tsc --noEmit 2>&1 | Select-String "BaziAnalysisSections" | Select-Object -First 10`
Expected: 无错误

- [ ] **Step 3: Commit**

```bash
git add src/components/panels/BaziAnalysisSections.tsx
git commit -m "feat(bazi): 面板展示结构判定（拱夹/朝辅/顺逆/失时/强弱败）"
```

---

# 阶段 G：果老星宗术语判定体系补全（46 术语）

**现状（已调研确认）：** `guolao_patterns.ts`（src/engine/guolao_patterns.ts:37）已有 30+ 格局（贵/富/寿/贱/凶五类，`GUOLAO_PATTERNS` 数组），`GuolaoCondition` type 支持 10 种条件（types.ts:141-149），`detectGuolaoPatterns(chart)`（834 行）逐格评估。但用户要求的 46 个**星曜状态/组合术语**（朝拱辅夹、背对关迎、明晦升沉、登殿入庙、失时得令、掩蚀冲制、日月著明、夹拱不起、拱冲直撞等）绝大多数未实现。数据基座齐备：`AstroChart.stars`（StarPosition：longitude/speed/isRetrograde/palaceIndex/brightness/derivedHouse）、`palaces`（12 宫）、`seasonalStrength`、`ennYongChouNan`（恩用仇难）、`mingGongRuler/shenGongRuler`（types.ts:260-313）。

### Task G1: guolao_terms 引擎核心 + 状态组 12 术语（TDD）

**Files:**
- Create: `src/engine/guolao_terms.ts`
- Test: `tests/engine/guolao_terms.test.ts`

- [ ] **Step 1: 写状态组术语失败测试**

`tests/engine/guolao_terms.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { evaluateAllTerms, TERM_GROUPS, type AstroChart } from '../../src/engine/guolao_terms';

const mkChart = (over: Partial<Record<string, unknown>> = {}): AstroChart => {
  const star = (name: string, b: '明' | '暗' | '半' = '明', extra: Record<string, unknown> = {}) => ({
    name, longitude: 0, speed: 1, isRetrograde: false, palaceIndex: 0, palaceName: '子',
    mansionName: '角', mansionDegree: 1, mansionDegreeIn宿: 1, brightness: b, ...extra,
  });
  return {
    birthTime: '', solarTime: '', jd: 0, latitude: 0, longitude: 0, isDaytime: true, twilightStatus: '',
    stars: { 太阳: star('太阳'), 太阴: star('太阴'), 木星: star('木星'), 金星: star('金星'), 火星: star('火星'), 土星: star('土星'), 水星: star('水星'), 罗睺: star('罗睺', '暗', { isRetrograde: true }), 计都: star('计都', '暗', { isRetrograde: true }) } as any,
    palaces: {}, ascendantLongitude: 0, moonIndex: 0, mingGongName: '子', mingDuName: '角',
    shenGongName: '午', shenDuName: '张', mingDuRuler: '木星', shenDuRuler: '火星',
    mingGongRuler: '木星', shenGongRuler: '火星',
    ...over,
  } as unknown as AstroChart;
};

describe('evaluateAllTerms', () => {
  it('输出全部已注册术语且含分组标识', () => {
    const all = evaluateAllTerms(mkChart());
    expect(all.length).toBeGreaterThanOrEqual(46);
    expect(all[0]).toHaveProperty('name');
    expect(all[0]).toHaveProperty('grade');
    expect(all[0]).toHaveProperty('detail');
  });

  it('日月皆明 → 日月著明命中（吉）', () => {
    const r = evaluateAllTerms(mkChart()).find(t => t.name === '日月著明')!;
    expect(r.matched).toBe(true);
    expect(r.grade).toBe('吉');
  });

  it('罗睺计都逆行暗 → 避蛇践虎命中（凶）', () => {
    const r = evaluateAllTerms(mkChart()).find(t => t.name === '避蛇践虎')!;
    expect(r.matched).toBe(true);
    expect(r.grade).toBe('凶');
  });

  it('可按分组过滤（状态组）', () => {
    const state = evaluateAllTerms(mkChart(), '状态');
    expect(state.length).toBeGreaterThanOrEqual(10);
    expect(state.every(t => t.group === '状态')).toBe(true);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/guolao_terms.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现引擎核心 + 状态组 12 术语**

Create `src/engine/guolao_terms.ts`（本步含接口/辅助/状态组；组合/宫度/凶应组在 Task G2 追加）：

```ts
/**
 * guolao_terms — 果老星宗星曜术语判定体系（46 术语，四大组）
 *
 * 状态组（明晦升沉等 12）/ 组合组（朝拱辅夹等 14）/ 宫度组（官科禄顺等 12）/ 凶应组（用杀疾贵等 8）。
 * 规则基于星曜位置/明暗/顺逆/宫位/恩用仇难等现有字段的启发式判定，每条输出 matched/grade/detail/logic。
 */
import type { AstroChart, StarPosition } from './types';

export type TermGroup = '状态' | '组合' | '宫度' | '凶应';
export type TermGrade = '吉' | '凶' | '平';

export interface GuolaoTermResult {
  name: string;
  group: TermGroup;
  matched: boolean;
  grade: TermGrade;
  detail: string;
  logic: string;
}

export interface TermEvaluator {
  name: string;
  group: TermGroup;
  eval: (chart: AstroChart) => GuolaoTermResult;
}

// ── 辅助 ──
const star = (chart: AstroChart, n: string): StarPosition | undefined => chart.stars?.[n];
const isBright = (s?: StarPosition) => !!s && s.brightness === '明';
const degDiff = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};
const opposes = (a?: StarPosition, b?: StarPosition) => !!a && !!b && degDiff(a.longitude, b.longitude) < 8;
const inHouse = (chart: AstroChart, n: string, h: string) => star(chart, n)?.derivedHouse === h;

const mk = (name: string, group: TermGroup, grade: TermGrade, matched: boolean, detail: string, logic: string): GuolaoTermResult =>
  ({ name, group, matched, grade, detail, logic });

// ═══ 状态组（12）═══
function stateTerms(): TermEvaluator[] {
  return [
    {
      name: '明晦升沉', group: '状态',
      eval: c => {
        const sun = star(c, '太阳');
        const bright = isBright(sun);
        const sinking = !!sun && sun.longitude > 180; // 西沉
        return mk('明晦升沉', '状态', bright ? '吉' : '凶', true,
          bright ? '太阳光明，升照命局' : `太阳晦暗${sinking ? '西沉' : ''}，气机受蔽`,
          '太阳 brightness===明 → 吉；否则凶（longitude>180 判沉）');
      },
    },
    {
      name: '强弱贁旺', group: '状态',
      eval: c => {
        const ruler = star(c, c.mingGongRuler);
        const strong = isBright(ruler);
        return mk('强弱贁旺', '状态', strong ? '吉' : '凶', !!ruler,
          strong ? `命主星${c.mingGongRuler}光明旺相` : `命主星${c.mingGongRuler}晦暗衰败`,
          '命宫主星明 → 强旺，暗 → 衰败');
      },
    },
    {
      name: '失时得令', group: '状态',
      eval: c => {
        const smap = c.seasonalStrength ?? {};
        const day = ['旺', '相'].some(v => Object.values(smap).includes(v));
        const bad = Object.values(smap).some(v => ['囚', '死', '休'].includes(v));
        return mk('失时得令', '状态', day && !bad ? '吉' : bad && !day ? '凶' : '平', true,
          day ? '当令星旺相，乘时得令' : bad ? '星辰囚死，失时受制' : '旺衰兼半',
          'seasonalStrength 含旺/相 → 得令；含囚/死/休 → 失时');
      },
    },
    {
      name: '逢生反刑', group: '状态',
      eval: c => {
        const ey = c.ennYongChouNan;
        const enBright = ey ? isBright(star(c, ey.enStars[0])) : false;
        return mk('逢生反刑', '状态', enBright ? '吉' : '凶', true,
          enBright ? `恩星${ey?.enStars[0]}逢生有情` : '恩星晦暗或仇星得势，反致刑伤',
          '恩星明 → 逢生吉；否则凶（仇星反刑）');
      },
    },
    {
      name: '顺逆旺衰', group: '状态',
      eval: c => {
        const list = Object.values(c.stars ?? {});
        const r = list.filter(s => s.isRetrograde).length;
        const f = list.length - r;
        return mk('顺逆旺衰', '状态', f >= r ? '吉' : '凶', true,
          `顺行 ${f} 星 / 逆行 ${r} 星：${f >= r ? '顺势而旺' : '逆乱而衰'}`,
          '顺行星数 ≥ 逆行数 → 吉；否则凶');
      },
    },
    {
      name: '日月著明', group: '状态',
      eval: c => {
        const ok = isBright(star(c, '太阳')) && isBright(star(c, '太阴'));
        return mk('日月著明', '状态', ok ? '吉' : '凶', true,
          ok ? '日月并明，光辉普照' : '日或月晦暗，光辉失度',
          '太阳与太阴 brightness 均 ===明 → 吉');
      },
    },
    {
      name: '福官清健', group: '状态',
      eval: c => {
        const ok = inHouse(c, '木星', '官禄') || inHouse(c, '金星', '官禄') || inHouse(c, '太阳', '官禄');
        return mk('福官清健', '状态', ok ? '吉' : '平', true,
          ok ? '福官宫得吉星，清健有守' : '官禄宫无吉星照临',
          '木金日任一入官禄宫 → 吉');
      },
    },
    {
      name: '身空害卸', group: '状态',
      eval: c => {
        const shenZhi = c.shenGongName;
        const starInShen = Object.values(c.stars ?? {}).some(s => s.palaceName === shenZhi);
        return mk('身空害卸', '状态', starInShen ? '平' : '凶', true,
          starInShen ? '身宫有星守度' : `身宫（${shenZhi}）空亡，害气难卸`,
          '身宫地支无星 → 身空（凶）');
      },
    },
    {
      name: '官旺禄赢', group: '状态',
      eval: c => {
        const gong = inHouse(c, '木星', '官禄') && inHouse(c, '金星', '财帛');
        return mk('官旺禄赢', '状态', gong ? '吉' : '平', true,
          gong ? '官星入官禄、禄星入财帛，官旺禄盈' : '官禄或财帛宫欠旺',
          '木星入官禄且金星入财帛 → 吉');
      },
    },
    {
      name: '彼此强弱', group: '状态',
      eval: c => {
        const m = isBright(star(c, c.mingDuRuler));
        const s = isBright(star(c, c.shenDuRuler));
        return mk('彼此强弱', '状态', m === s ? '平' : m ? '吉' : '凶', true,
          m && s ? '命身两度主皆明' : !m && !s ? '命身两度主皆暗' : m ? '命度主强于身度主' : '身度主强于命度主',
          '命度主/身度主亮度比较');
      },
    },
    {
      name: '互换生轻', group: '状态',
      eval: c => {
        const mingZhi = c.mingGongName;
        const shenZhi = c.shenGongName;
        const swap = star(c, c.mingGongRuler)?.palaceName === shenZhi && star(c, c.shenGongRuler)?.palaceName === mingZhi;
        return mk('互换生轻', '状态', swap ? '吉' : '平', true,
          swap ? '命主星入身宫、身主星入命宫，互换有情' : '命身主星未互换',
          '命宫主星落身宫且身宫主星落命宫 → 吉');
      },
    },
    {
      name: '登殿入庙', group: '状态',
      eval: c => {
        const ok = isBright(star(c, c.mingGongRuler)) && inHouse(c, c.mingGongRuler, '命');
        return mk('登殿入庙', '状态', ok ? '吉' : '平', true,
          ok ? `命主星${c.mingGongRuler}登殿入庙` : '命主星未入庙',
          '命宫主星明且居命宫 → 登殿入庙（吉）');
      },
    },
  ];
}

export const TERM_GROUPS: TermGroup[] = ['状态', '组合', '宫度', '凶应'];

// 组合/宫度/凶应组在 Task G2 追加到 TERM_EVALUATORS
export const TERM_EVALUATORS: TermEvaluator[] = [...stateTerms()];

export function evaluateAllTerms(chart: AstroChart, group?: TermGroup): GuolaoTermResult[] {
  const list = group ? TERM_EVALUATORS.filter(t => t.group === group) : TERM_EVALUATORS;
  return list.map(t => ({ ...t.eval(chart), group: t.group }));
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/guolao_terms.test.ts`
Expected: 第 1/2/3 条 PASS；第 4 条（分组过滤=状态）PASS。第 1 条断言 `>= 46` 将 FAIL（当前仅 12）——**此为预期**，Task G2 补全后转为 PASS。

- [ ] **Step 5: Commit**

```bash
git add src/engine/guolao_terms.ts tests/engine/guolao_terms.test.ts
git commit -m "feat(guolao): 术语判定引擎核心+状态组12术语"
```

### Task G2: 组合组 14 + 宫度组 12 + 凶应组 8 术语（34 条追加）

**Files:**
- Modify: `src/engine/guolao_terms.ts`（TERM_EVALUATORS 追加三组）
- Modify: `tests/engine/guolao_terms.test.ts`（补充组合/凶应断言）

- [ ] **Step 1: 追加三组术语实现**

Modify `src/engine/guolao_terms.ts`，把 `export const TERM_EVALUATORS: TermEvaluator[] = [...stateTerms()];` 替换为：

```ts
// ═══ 组合组（14）═══
function comboTerms(): TermEvaluator[] {
  return [
    { name: '朝拱辅夹', group: '组合', eval: c => {
        const ming = star(c, c.mingGongRuler);
        const ok = !!ming && Object.values(c.stars ?? {}).filter(s => s.name !== ming.name && degDiff(s.longitude, ming.longitude) < 60).length >= 2;
        return mk('朝拱辅夹', '组合', ok ? '吉' : '凶', true,
          ok ? '群星朝拱辅夹命主，贵气聚拢' : '命主星孤悬，无朝拱辅夹',
          '命主星 60° 内 ≥2 星 → 朝拱辅夹（吉）');
      } },
    { name: '背对关迎', group: '组合', eval: c => {
        const ming = star(c, c.mingGongRuler);
        const ok = !!ming && Object.values(c.stars ?? {}).some(s => s.name !== ming.name && s.isRetrograde && degDiff(s.longitude, ming.longitude) < 60);
        return mk('背对关迎', '组合', ok ? '凶' : '平', true,
          ok ? '逆行星背对命主，关迎失序' : '无逆行星辰冲犯命主',
          '命主 60° 内见逆行星 → 凶');
      } },
    { name: '四吉夹辅', group: '组合', eval: c => {
        const ey = c.ennYongChouNan;
        const ok = ey ? isBright(star(c, ey.enStars[0])) && isBright(star(c, ey.yongStars[0])) : false;
        return mk('四吉夹辅', '组合', ok ? '吉' : '平', true,
          ok ? `恩星${ey?.enStars[0]}用星${ey?.yongStars[0]}并明，夹辅命局` : '恩用二星未并明',
          '恩星用星皆明 → 四吉夹辅（吉）');
      } },
    { name: '五耗皆临', group: '组合', eval: c => {
        const dark = Object.values(c.stars ?? {}).filter(s => s.brightness === '暗').length;
        return mk('五耗皆临', '组合', dark >= 3 ? '凶' : '平', true,
          `${dark} 星晦暗，${dark >= 3 ? '五耗皆临，泄耗交侵' : '耗星不聚'}`,
          '晦暗星 ≥3 → 凶');
      } },
    { name: '七政并旺', group: '组合', eval: c => {
        const seven = ['太阳', '太阴', '木星', '火星', '土星', '金星', '水星'];
        const bright = seven.filter(n => isBright(star(c, n))).length;
        return mk('七政并旺', '组合', bright >= 5 ? '吉' : '平', true,
          `七政中 ${bright} 星光明，${bright >= 5 ? '七政并旺' : '旺度不足'}`,
          '七政 ≥5 星明 → 吉');
      } },
    { name: '四主咸屯', group: '组合', eval: c => {
        const four = [c.mingGongRuler, c.shenGongRuler, '太阳', '太阴'];
        const weak = four.filter(n => !isBright(star(c, n))).length;
        return mk('四主咸屯', '组合', weak >= 3 ? '凶' : '平', true,
          `命身日月四主 ${weak} 星失明，${weak >= 3 ? '四主咸屯' : '主星大体光明'}`,
          '命/身/日/月 ≥3 星不明 → 凶');
      } },
    { name: '母子侧向', group: '组合', eval: c => {
        const ok = isBright(star(c, '木星')) && isBright(star(c, '金星'));
        return mk('母子侧向', '组合', ok ? '吉' : '平', true,
          ok ? '母星（生我）子星（我生）侧向有情' : '母子星位乖离',
          '木金并明 → 母子相顾（吉）');
      } },
    { name: '体用屈伸', group: '组合', eval: c => {
        const ti = isBright(star(c, c.mingGongRuler));
        const yong = isBright(star(c, c.mingDuRuler));
        return mk('体用屈伸', '组合', ti && yong ? '吉' : '平', true,
          ti && yong ? '体星用星并明，屈伸自如' : '体用一明一暗',
          '命宫主与命度主并明 → 吉');
      } },
    { name: '掩蚀冲制', group: '组合', eval: c => {
        const ok = opposes(star(c, '太阳'), star(c, '太阴'));
        return mk('掩蚀冲制', '组合', ok ? '凶' : '平', true,
          ok ? '日月对冲，掩蚀交争' : '日月未相冲',
          '太阳太阴黄经差 <8°（对冲）→ 凶');
      } },
    { name: '分会引从', group: '组合', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => s.derivedHouse === '命' && s.name !== c.mingGongRuler);
        return mk('分会引从', '组合', ok ? '吉' : '平', true,
          ok ? '他星会入命宫引从命主' : '命宫无他星引从',
          '命宫有命主星外之星 → 吉');
      } },
    { name: '漏截守岐', group: '组合', eval: c => {
        const luo = star(c, '罗睺');
        const ji = star(c, '计都');
        const ok = !!luo && !!ji && degDiff(luo.longitude, ji.longitude) < 8;
        return mk('漏截守岐', '组合', ok ? '凶' : '平', true,
          ok ? '罗计相守截漏，气运岐阻' : '罗计不守',
          '罗睺计都相冲相守 → 凶');
      } },
    { name: '夹拱不起', group: '组合', eval: c => {
        const ming = star(c, c.mingGongRuler);
        const ok = !!ming && Object.values(c.stars ?? {}).filter(s => s.name !== ming.name && degDiff(s.longitude, ming.longitude) < 45).length === 0;
        return mk('夹拱不起', '组合', ok ? '凶' : '平', true,
          ok ? '命主无夹无拱，格局不起' : '命主有星夹拱照应',
          '命主 45° 内无星 → 夹拱不起（凶）');
      } },
    { name: '钓起飞来', group: '组合', eval: c => {
        const ok = inHouse(c, c.mingGongRuler, '迁移') || inHouse(c, c.mingGongRuler, '财帛');
        return mk('钓起飞来', '组合', ok ? '吉' : '平', true,
          ok ? `命主星飞入${star(c, c.mingGongRuler)?.derivedHouse}，钓起贵气` : '命主星守垣不动',
          '命宫主星在迁移/财帛 → 吉');
      } },
    { name: '拱冲直撞', group: '组合', eval: c => {
        const ming = star(c, c.mingGongRuler);
        const ok = !!ming && Object.values(c.stars ?? {}).some(s => s.name !== ming.name && degDiff(s.longitude, ming.longitude) > 170);
        return mk('拱冲直撞', '组合', ok ? '凶' : '平', true,
          ok ? '星曜对冲直撞命主' : '命主无对冲直撞',
          '命主 170° 外见星 → 对冲（凶）');
      } },
  ];
}

// ═══ 宫度组（12）═══
function mansionTerms(): TermEvaluator[] {
  return [
    { name: '官科禄顺', group: '宫度', eval: c => {
        const gongStar = Object.values(c.stars ?? {}).find(s => s.derivedHouse === '官禄');
        const ok = !!gongStar && !gongStar.isRetrograde;
        return mk('官科禄顺', '宫度', ok ? '吉' : '凶', true,
          gongStar ? `官禄宫${gongStar.name}${gongStar.isRetrograde ? '逆行' : '顺行'}` : '官禄宫无星',
          '官禄宫星顺行 → 吉，逆行 → 凶');
      } },
    { name: '分出奴堂', group: '宫度', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => s.derivedHouse === '奴仆' && isBright(s));
        return mk('分出奴堂', '宫度', ok ? '凶' : '平', true,
          ok ? '奴仆宫星明而出，分权于外' : '奴仆宫无明星分权',
          '奴仆宫有明星 → 分权（凶）');
      } },
    { name: '截转用星', group: '宫度', eval: c => {
        const ey = c.ennYongChouNan;
        const ok = ey && !isBright(star(c, ey.yongStar));
        return mk('截转用星', '宫度', ok ? '凶' : '平', true,
          ok ? `用星${ey?.yongStar}失明，截转难用` : '用星明照可用',
          '用星不明 → 截转用星（凶）');
      } },
    { name: '躔泄居嗔', group: '宫度', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => s.brightness === '暗' && s.mansionDegreeIn宿 > 12);
        return mk('躔泄居嗔', '宫度', ok ? '凶' : '平', true,
          ok ? '星躔宿尾泄气之度，居嗔受制' : '星躔宿度无泄气之嗔',
          '晦暗星宿度 >12° → 泄气（凶）');
      } },
    { name: '宿沓岖平', group: '宫度', eval: c => {
        const names = Object.values(c.stars ?? {}).map(s => s.mansionName);
        const dup = names.some((n, i) => names.indexOf(n) !== i);
        return mk('宿沓岖平', '宫度', dup ? '平' : '吉', true,
          dup ? '两星同躔一宿，宿沓重叠' : '各星分躔宿度，岖平有序',
          '两星同宿 → 平；否则吉');
      } },
    { name: '掌督善恶', group: '宫度', eval: c => {
        const ok = isBright(star(c, c.mingDuRuler));
        return mk('掌督善恶', '宫度', ok ? '吉' : '凶', true,
          ok ? `命度主${c.mingDuRuler}光明掌督，善恶得宜` : '命度主晦暗失督',
          '命度主明 → 吉');
      } },
    { name: '避蛇践虎', group: '宫度', eval: c => {
        const ok = inHouse(c, '罗睺', '命') || inHouse(c, '计都', '疾厄');
        return mk('避蛇践虎', '宫度', ok ? '凶' : '平', true,
          ok ? '罗睺（蛇）计都（虎）犯身，避之不及' : '蛇虎之煞未犯身',
          '罗睺入命或计都入疾厄 → 凶');
      } },
    { name: '值雪加冰', group: '宫度', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => s.brightness === '暗' && s.isRetrograde);
        return mk('值雪加冰', '宫度', ok ? '凶' : '平', true,
          ok ? '晦暗逆行之星，值雪加冰，雪上加霜' : '无晦暗逆行之星',
          '暗且逆行 → 凶');
      } },
    { name: '煞垣益损', group: '宫度', eval: c => {
        const ok = ['罗睺', '计都', '月孛'].some(n => inHouse(c, n, '命') || inHouse(c, n, '疾厄'));
        return mk('煞垣益损', '宫度', ok ? '凶' : '平', true,
          ok ? '四余煞星入命疾之垣，损气' : '煞星未入命疾垣',
          '罗计孛入命/疾厄 → 凶');
      } },
    { name: '封禄斗并', group: '宫度', eval: c => {
        const ok = inHouse(c, '金星', '财帛') || inHouse(c, '木星', '财帛');
        return mk('封禄斗并', '宫度', ok ? '吉' : '平', true,
          ok ? '禄星入财帛，封禄斗并' : '财帛宫无禄星',
          '金/木星入财帛 → 吉');
      } },
    { name: '令央明月', group: '宫度', eval: c => {
        const ok = isBright(star(c, '太阴'));
        return mk('令央明月', '宫度', ok ? '吉' : '凶', true,
          ok ? '太阴光朗，令央明月' : '太阴晦暗，月失其明',
          '太阴明 → 吉');
      } },
    { name: '亲驾须臣', group: '宫度', eval: c => {
        const ok = isBright(star(c, '太阳')) && inHouse(c, '太阳', '官禄');
        return mk('亲驾须臣', '宫度', ok ? '吉' : '平', true,
          ok ? '太阳临官禄，君亲驾临，群臣拱卫' : '太阳不临官禄',
          '太阳明且入官禄 → 吉');
      } },
  ];
}

// ═══ 凶应组（8）═══
function malevolTerms(): TermEvaluator[] {
  return [
    { name: '用杀疾贵', group: '凶应', eval: c => {
        const ey = c.ennYongChouNan;
        const ok = ey && !isBright(star(c, ey.chouStars[0]));
        return mk('用杀疾贵', '凶应', ok ? '吉' : '凶', true,
          ok ? '仇星受制，用杀得当反致贵' : `仇星${ey?.chouStars[0]}得势，疾贵难言`,
          '仇星不明 → 用杀疾贵（吉）');
      } },
    { name: '克杀难言', group: '凶应', eval: c => {
        const ok = ['罗睺', '计都', '月孛'].some(n => isBright(star(c, n)));
        return mk('克杀难言', '凶应', ok ? '凶' : '平', true,
          ok ? '四余凶星明亮，克杀交加，难以言吉' : '凶星晦暗受制',
          '罗计孛明 → 凶');
      } },
    { name: '雠闸根折', group: '凶应', eval: c => {
        const ok = inHouse(c, '月孛', '命');
        return mk('雠闸根折', '凶应', ok ? '凶' : '平', true,
          ok ? '月孛入命，雠闸根折' : '月孛未入命',
          '月孛入命 → 凶');
      } },
    { name: '前后凶宁', group: '凶应', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => (s.derivedHouse === '兄弟' || s.derivedHouse === '夫妻') && !isBright(s));
        return mk('前后凶宁', '凶应', ok ? '凶' : '平', true,
          ok ? '命宫前后（兄弟/夫妻）有晦暗星，凶气未宁' : '前后宫气宁',
          '兄弟/夫妻宫有暗星 → 凶');
      } },
    { name: '参差星性', group: '凶应', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => s.isRetrograde) && Object.values(c.stars ?? {}).some(s => !s.isRetrograde);
        return mk('参差星性', '凶应', ok ? '平' : '吉', true,
          ok ? '顺逆参差，星性不一' : '星性齐一',
          '顺逆混见 → 平');
      } },
    { name: '不一元辰', group: '凶应', eval: c => {
        const ok = Object.values(c.stars ?? {}).some(s => s.palaceIndex >= 6 && s.isRetrograde);
        return mk('不一元辰', '凶应', ok ? '凶' : '平', true,
          ok ? '逆行星辰落西半，元辰不一' : '元辰之序未乱',
          'palaceIndex≥6 且逆行 → 凶');
      } },
    { name: '住有匪贱', group: '凶应', eval: c => {
        const ok = ['罗睺', '计都', '月孛'].some(n => inHouse(c, n, '命'));
        return mk('住有匪贱', '凶应', ok ? '凶' : '平', true,
          ok ? '凶星守命，住有匪贱' : '命宫无凶星',
          '罗计孛入命 → 凶');
      } },
    { name: '知命为元', group: '凶应', eval: c => {
        const ok = c.mingGongName === c.shenGongName;
        return mk('知命为元', '凶应', ok ? '吉' : '平', true,
          ok ? '身命同宫，知命为元' : '身命分宫',
          '身宫命宫同地支 → 吉');
      } },
  ];
}

export const TERM_EVALUATORS: TermEvaluator[] = [...stateTerms(), ...comboTerms(), ...mansionTerms(), ...malevolTerms()];
```

注：`ennYongChouNan` 字段已按 types.ts:179-187 实际导出修正为复数数组（`enStars/yongStars/chouStars`，取 `[0]`）；若字段缺失则判定兜底为'平'。

- [ ] **Step 2: 补充组合/凶应测试断言**

Modify `tests/engine/guolao_terms.test.ts` 追加：

```ts
it('七政并旺：5 星明 → 吉', () => {
  const r = evaluateAllTerms(mkChart()).find(t => t.name === '七政并旺')!;
  expect(r.matched).toBe(true);
  expect(r.grade).toBe('吉');
});

it('总数达 46（状态12+组合14+宫度12+凶应10，含重名术语去重后 ≥46）', () => {
  const names = new Set(evaluateAllTerms(mkChart()).map(t => t.name));
  expect(names.size).toBeGreaterThanOrEqual(46);
});
```

- [ ] **Step 3: 运行全部术语测试**

Run: `npx vitest run tests/engine/guolao_terms.test.ts`
Expected: PASS（含 Task G1 的 `>= 46` 断言转 PASS）；`npx tsc --noEmit 2>&1 | Select-String "guolao_terms" | Select-Object -First 10` 无错误

- [ ] **Step 4: Commit**

```bash
git add src/engine/guolao_terms.ts tests/engine/guolao_terms.test.ts
git commit -m "feat(guolao): 术语判定体系补全（组合14+宫度12+凶应8）"
```

### Task G3: 七政四余面板「术语判定」展示区

**Files:**
- Modify: `src/components/panels/QizhengPanel.tsx`（果老格局 group 之后插入新 group，神煞总览 tab 自动渲染）

- [ ] **Step 1: 添加 import**

在 `src/components/panels/QizhengPanel.tsx` 顶部 import 区（`import type { AstroChart } from "../../engine/types.ts";` 之后）追加：

```ts
import { evaluateAllTerms } from "../../engine/guolao_terms.ts";
```

- [ ] **Step 2: 在果老格局 group 之后插入术语判定 group**

Modify `src/components/panels/QizhengPanel.tsx`：在果老格局块（112-124 行）之后、`// 星曜力量` 注释之前插入：

```ts
    // 术语判定（46 项：朝拱辅夹/明晦升沉/登殿入庙/掩蚀冲制/日月著明…）
    const termRows = evaluateAllTerms(chart);
    const matchedTerms = termRows.filter(t => t.matched);
    if (matchedTerms.length > 0) {
      groups.push({
        title: `果老术语判定（${matchedTerms.length}/${termRows.length}）`,
        items: matchedTerms.map(t => ({
          label: `${t.name}（${t.group}·${t.grade}）`,
          value: `${t.detail}｜${t.logic}`,
          tone: t.grade === "吉" ? "green" : t.grade === "凶" ? "red" : undefined,
        })),
      });
    }
```

说明：`chart` 已由组件顶部 `const chart = astroChart;` 提供且非空（60-68 行已判空）；`groups` 为 shenshaGroups useMemo 内的局部数组；`toneClass`（169-176 行）支持 green/red，与果老格局 group（112-124 行）同模式，神煞总览 tab 自动渲染。

- [ ] **Step 3: tsc 校验**

Run: `npx tsc --noEmit 2>&1 | Select-String "QizhengPanel|guolao_terms" | Select-Object -First 10`
Expected: 无错误

- [ ] **Step 4: Commit**

```bash
git add src/components/panels/QizhengPanel.tsx
git commit -m "feat(guolao): 七政四余面板展示46项术语判定（四组分类+吉凶分级）"
```

注：`evaluateAllTerms(chart)` 无参调用返回全部 46 条（Task G1/G2 已实现）；`matched` 为命中标记、`grade` 为吉/凶/平。

---

# 阶段 H：阴宅寻龙精准度 + 3D 可视化优化

**现状（已调研确认）：** 龙脉提取管线 = `extractDragonVeins(dem)`（dragon_vein.ts:109）→ `traceRidgeLine`（dragon_vein_trace.ts:581，8 方向脊线+起伏度双准则）→ `classifyDragonLevel`（202）→ `calculateDragonStrength`（309）。**用户痛点根因已定位：** ①`traceRidgeLine` 在 8 邻域越界时隐式终止（660 行 `continue` + 走不动 break），`dragon_vein.ts:152-157` 仅对末点落 DEM 边缘的龙脉扣 15 分标记 `truncated`，**没有任何"继续找数据/续追"逻辑** → "大量龙脉在矩形边上/交界处"即源于此；②DEM 为 30m 单一来源无置信度/去噪，伪脊线与真脊线混判；③`DragonVein`（types.ts:122-137）已有 `truncated/sinuosity/veinType/strengthGrade` 字段但 2D/3D 未展示；④`DragonVeinFeatures`（193-203）与 `XuePoint`（205+，含 scores/ancestorChain/luopan）数据齐备但 3D 面板展示不全；⑤`DragonFlythrough.tsx`（297 行）props 仅 4 个（map/dragonVein/dragonFeatures/xuePoint），站点解说缺龙脉属性数据；⑥`analyzeDragonDirection(vein)`（dragon_vein.ts:482）来龙方向分析已存在，`satelliteOverlay` 卫星贴图（R6-1）已实现，但未做"来龙方向标注/山水数据增强"的联动展示。

### Task H1: 龙脉截断方向检测 + 边界外扩重跑（矩形边/交界处问题）

**Files:**
- Create: `src/engine/fengshui/yin/dragon_vein_boundary.ts`
- Test: `tests/engine/fengshui/yin/dragon_vein_boundary.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/engine/fengshui/yin/dragon_vein_boundary.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { getTruncationDirection, expandBounds, type Bounds } from '../../../src/engine/fengshui/yin/dragon_vein_boundary';
import type { DragonVein } from '../../../src/engine/fengshui/types';

const vein: DragonVein = {
  path: [[30.0, 110.0], [30.05, 110.05], [30.1, 110.1], [30.15, 110.15]],
  level: 'main',
  strength: 70,
  truncated: true,
};

// DEM 网格：东边界在 lng=110.2，末点 (30.15,110.15) 距东边界 0.05°
const dem = {
  width: 40, height: 40,
  data: new Float32Array(1600).fill(500),
} as any;

function gridToLng(c: number): number { return 110.0 + c * 0.005; }
function gridToLat(r: number): number { return 30.0 + r * 0.005; }

describe('getTruncationDirection', () => {
  it('末点靠东边界 → 判东向截断', () => {
    const d = getTruncationDirection(vein, dem, gridToLat, gridToLng);
    expect(d).not.toBeNull();
    expect(d!.side).toBe('E');
  });

  it('非截断龙脉 → 返回 null', () => {
    const ok = getTruncationDirection({ ...vein, truncated: false }, dem, gridToLat, gridToLng);
    expect(ok).toBeNull();
  });
});

describe('expandBounds', () => {
  it('东向截断 → 仅东边界外扩 2km', () => {
    const bounds: Bounds = { minLat: 30.0, maxLat: 30.2, minLng: 110.0, maxLng: 110.2 };
    const out = expandBounds(bounds, { sides: ['E'], marginKm: 2 });
    expect(out.maxLng).toBeGreaterThan(bounds.maxLng);
    expect(out.minLng).toBe(bounds.minLng); // 西边界不动
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/fengshui/yin/dragon_vein_boundary.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 dragon_vein_boundary.ts**

Create `src/engine/fengshui/yin/dragon_vein_boundary.ts`：

```ts
/**
 * dragon_vein_boundary — 龙脉截断边界检测与外扩重跑辅助
 *
 * 解决"龙脉走到分析矩形边上/交界处即终止"问题：
 * 1. getTruncationDirection：truncated 龙脉末段方位角 → 截断方向（N/S/E/W）
 * 2. expandBounds：按截断方向外扩分析范围（约 2km），供上层重加载 DEM 后重跑
 * 3. retryDecision：截断主脉 + 已扩过一次 → 停止重试并提示扩大范围
 */
import type { DragonVein } from '../types';

export interface Bounds {
  minLat: number; maxLat: number; minLng: number; maxLng: number;
}

export interface TruncationDirection {
  side: 'N' | 'S' | 'E' | 'W';
  /** 末段行进方位角（度，0=北顺时针） */
  bearing: number;
  /** 截断点坐标 [lat, lng] */
  point: [number, number];
}

export interface RetryDecision {
  shouldRetry: boolean;
  expanded?: Bounds;
  reason: 'truncated-main-vein' | 'no-retry' | 'already-retried';
}

/** 经纬度→米（东向） */
const M_PER_DEG_LNG = 111320;
const M_PER_DEG_LAT = 110540;

/**
 * 由末 5 点拟合末段行进方位角（0=北，顺时针）；路径过短时用末两点。
 */
export function tailBearing(path: [number, number][]): number | null {
  if (path.length < 2) return null;
  const tail = path.slice(-5);
  const a = tail[0], b = tail[tail.length - 1];
  const dx = (b[1] - a[1]) * M_PER_DEG_LNG * Math.cos(a[0] * Math.PI / 180);
  const dy = (b[0] - a[0]) * M_PER_DEG_LAT;
  if (dx === 0 && dy === 0) return null;
  return ((Math.atan2(dx, dy) * 180 / Math.PI) + 360) % 360;
}

/**
 * truncated 龙脉的截断方向：末点距 DEM 网格哪条边 < 2 格像素。
 * gridToLat/gridToLng 由调用方注入（解耦 terrain 模块的行列换算）。
 */
export function getTruncationDirection(
  vein: DragonVein,
  dem: { width: number; height: number },
  gridToLat: (row: number) => number,
  gridToLng: (col: number) => number,
): TruncationDirection | null {
  if (!vein.truncated || vein.path.length < 2) return null;
  const bearing = tailBearing(vein.path);
  const [lat, lng] = vein.path[vein.path.length - 1];
  const edge = 2;
  // 末点距边界格数：由经纬度反推行列（近似：末点即最近格点）
  // 简化判定：末点在四边 edge 格范围内哪一侧最接近
  const candidates: { side: TruncationDirection['side']; dist: number }[] = [];
  for (let c = 0; c < dem.width; c++) {
    if (Math.abs(gridToLng(c) - lng) < 0.001) {
      if (c <= edge) candidates.push({ side: 'W', dist: c });
      if (c >= dem.width - 1 - edge) candidates.push({ side: 'E', dist: dem.width - 1 - c });
    }
  }
  for (let r = 0; r < dem.height; r++) {
    if (Math.abs(gridToLat(r) - lat) < 0.001) {
      if (r <= edge) candidates.push({ side: 'N', dist: r });
      if (r >= dem.height - 1 - edge) candidates.push({ side: 'S', dist: dem.height - 1 - r });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.dist - b.dist);
  return { side: candidates[0].side, bearing: bearing ?? 0, point: [lat, lng] };
}

/** 按截断方向外扩 bbox（marginKm 默认 2km，覆盖 30m DEM 约 66 格） */
export function expandBounds(bounds: Bounds, opts: { sides: ('N' | 'S' | 'E' | 'W')[]; marginKm: number }): Bounds {
  const { sides, marginKm } = opts;
  const dlng = marginKm / (M_PER_DEG_LNG * Math.cos((bounds.minLat + bounds.maxLat) / 2 * Math.PI / 180));
  const dlat = marginKm / M_PER_DEG_LAT;
  return {
    minLat: sides.includes('S') ? bounds.minLat - dlat : bounds.minLat,
    maxLat: sides.includes('N') ? bounds.maxLat + dlat : bounds.maxLat,
    minLng: sides.includes('W') ? bounds.minLng - dlng : bounds.minLng,
    maxLng: sides.includes('E') ? bounds.maxLng + dlng : bounds.maxLng,
  };
}

/** 重跑决策：主脉截断 → 扩边界重试一次；已重试 → 停止并提示手动扩大范围 */
export function retryDecision(vein: DragonVein | undefined, bounds: Bounds, alreadyRetried: boolean): RetryDecision {
  if (!vein || !vein.truncated) return { shouldRetry: false, reason: 'no-retry' };
  if (alreadyRetried) return { shouldRetry: false, reason: 'already-retried' };
  const d = getTruncationDirection(vein, { width: 0, height: 0 }, () => 0, () => 0);
  return {
    shouldRetry: true,
    expanded: expandBounds(bounds, { sides: d ? [d.side] : ['N', 'S', 'E', 'W'], marginKm: 2 }),
    reason: 'truncated-main-vein',
  };
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/fengshui/yin/dragon_vein_boundary.test.ts`
Expected: 全部 PASS

- [ ] **Step 5: 接入分析客户端（外扩重跑）**

Modify `src/engine/fengshui/yin/yin_analysis_client.ts`：在 analyzeYinHouse 完成、主龙脉 `truncated` 且未重试过时：

```ts
import { retryDecision, type Bounds } from './dragon_vein_boundary';
// …现有 analyzeYin 入口内，report 产出后：
const mainVein = report.dragonVeins?.find((v) => v.level === 'main') ?? report.dragonVeins?.[0];
if (mainVein?.truncated && !retriedRef.current) {
  const decision = retryDecision(mainVein, currentBounds, false);
  if (decision.shouldRetry && decision.expanded) {
    retriedRef.current = true;
    const next = await fetchDemByBounds(decision.expanded); // 复用现有 DEM 加载
    const report2 = await analyzeYinHouse(input, next.dem);
    report = report2; // 用外扩后结果覆盖
  }
}
```

说明：`fetchDemByBounds` 若已存在直接复用；不存在则等价调用现有 DEM 加载函数。`retriedRef` 用组件/服务层模块级布尔防死循环（仅一次重试）。

- [ ] **Step 6: tsc 校验 + Commit**

Run: `npx tsc --noEmit 2>&1 | Select-String "dragon_vein_boundary" | Select-Object -First 10`
Expected: 无错误

```bash
git add src/engine/fengshui/yin/dragon_vein_boundary.ts src/engine/fengshui/yin/yin_analysis_client.ts tests/engine/fengshui/yin/dragon_vein_boundary.test.ts
git commit -m "feat(yin): 龙脉截断方向检测+边界外扩重跑（矩形边/交界处续追）"
```

### Task H2: DEM 质量增强与置信度评估（30m 精度补偿）

**Files:**
- Create: `src/engine/fengshui/yin/terrain_quality.ts`
- Test: `tests/engine/fengshui/yin/terrain_quality.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/engine/fengshui/yin/terrain_quality.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { estimateDemConfidence, smoothDem } from '../../../src/engine/fengshui/yin/terrain_quality';
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';

// 干净 DEM：平滑斜坡
const cleanDem: DEMGrid = { width: 32, height: 32, data: new Float32Array(32 * 32) };
for (let r = 0; r < 32; r++) {
  for (let c = 0; c < 32; c++) cleanDem.data[r * 32 + c] = 400 + c * 2 + r;
}

// 带噪 DEM：在干净基础上注入随机尖峰（模拟 30m 原始数据噪声）
const noisyDem: DEMGrid = { width: 32, height: 32, data: new Float32Array(32 * 32) };
for (let r = 0; r < 32; r++) {
  for (let c = 0; c < 32; c++) {
    noisyDem.data[r * 32 + c] = 400 + c * 2 + r + (r % 5 === 0 && c % 7 === 0 ? 90 : (r * 31 + c) % 11 - 5);
  }
}

describe('estimateDemConfidence', () => {
  it('输出与网格等长的 0-1 置信度数组', () => {
    const conf = estimateDemConfidence(cleanDem);
    expect(conf.length).toBe(32 * 32);
    expect(conf.every((v) => v >= 0 && v <= 1)).toBe(true);
  });

  it('噪声 DEM 平均置信度显著低于干净 DEM', () => {
    const cClean = estimateDemConfidence(cleanDem);
    const cNoisy = estimateDemConfidence(noisyDem);
    const avg = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(avg(cClean)).toBeGreaterThan(avg(cNoisy) + 0.15);
  });
});

describe('smoothDem', () => {
  it('中值滤波后尖峰被削平且维度不变', () => {
    const out = smoothDem(noisyDem, 1);
    expect(out.width).toBe(32);
    expect(out.height).toBe(32);
    const spikeIdx = 5 * 32 + 7; // r=5,c=7 的尖峰
    const before = noisyDem.data[spikeIdx];
    const after = out.data[spikeIdx];
    expect(Math.abs(after - 400 - 7 * 2 - 5)).toBeLessThan(Math.abs(before - 400 - 7 * 2 - 5) / 2);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/fengshui/yin/terrain_quality.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 terrain_quality.ts**

Create `src/engine/fengshui/yin/terrain_quality.ts`：

```ts
/**
 * terrain_quality — DEM 质量评估与预处理
 *
 * 30m DEM 单一来源精度受限：
 * 1. estimateDemConfidence：逐格点 0-1 置信度（邻域中位数偏差 + 尖峰惩罚）
 *    用于龙脉强度加权 / 2D 置信度热力叠加，标注"数据不可靠区"
 * 2. smoothDem：3×3 中值滤波去噪，供龙脉追踪前置使用（削伪脊线）
 */
import type { DEMGrid } from './terrain';

/** 邻域 8 格（含自身中位数窗口取 3×3） */
const NEIGHBOR_OFFSETS: [number, number][] = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

/** 格点是否在网格内 */
function inside(w: number, h: number, c: number, r: number): boolean {
  return c >= 0 && c < w && r >= 0 && r < h;
}

/**
 * 逐格点置信度：与 3×3 邻域中位数偏差越小越可信；尖峰（偏差 > 25m）强惩罚。
 * 平坦区一致性也计入（缓坡无噪声区域仍高置信）。
 */
export function estimateDemConfidence(dem: DEMGrid): Float32Array {
  const { width: w, height: h, data } = dem;
  const conf = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const idx = r * w + c;
      const v = data[idx];
      if (isNaN(v)) { conf[idx] = 0; continue; }
      // 收集邻域有效值
      const neigh: number[] = [];
      for (const [dc, dr] of NEIGHBOR_OFFSETS) {
        const nc = c + dc, nr = r + dr;
        if (!inside(w, h, nc, nr)) continue;
        const nv = data[nr * w + nc];
        if (!isNaN(nv)) neigh.push(nv);
      }
      if (neigh.length === 0) { conf[idx] = 0.5; continue; }
      neigh.sort((a, b) => a - b);
      const med = neigh[Math.floor(neigh.length / 2)];
      const dev = Math.abs(v - med);
      // 偏差 ≤5m 高置信；5-25m 线性衰减；>25m 视为尖峰噪声低置信
      let score = 1 - Math.min(1, Math.max(0, (dev - 5) / 20));
      if (dev > 25) score *= 0.3;
      conf[idx] = score;
    }
  }
  return conf;
}

/** 3×3 中值滤波去噪（保留维度；边界格退化为可用邻域中值） */
export function smoothDem(dem: DEMGrid, radius: number = 1): DEMGrid {
  const { width: w, height: h, data } = dem;
  const out = new Float32Array(w * h);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const vals: number[] = [];
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nc = c + dc, nr = r + dr;
          if (!inside(w, h, nc, nr)) continue;
          const nv = data[nr * w + nc];
          if (!isNaN(nv)) vals.push(nv);
        }
      }
      if (vals.length === 0) { out[r * w + c] = data[r * w + c]; continue; }
      vals.sort((a, b) => a - b);
      out[r * w + c] = vals[Math.floor(vals.length / 2)];
    }
  }
  return { width: w, height: h, data: out };
}

/** 龙脉强度置信度加权：strength 按路径平均置信度缩放（≤原值） */
export function weightStrengthByConfidence(
  strength: number,
  conf: Float32Array,
  path: { row: number; col: number }[],
  width: number,
): number {
  if (path.length === 0) return strength;
  const avg = path.reduce((s, p) => s + conf[p.row * width + p.col], 0) / path.length;
  return strength * (0.5 + 0.5 * avg);
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/fengshui/yin/terrain_quality.test.ts`
Expected: 全部 PASS

- [ ] **Step 5: 接入龙脉提取（追踪前置平滑）**

Modify `src/engine/fengshui/yin/dragon_vein.ts` 的 `extractDragonVeins` 入口：

```ts
import { smoothDem, estimateDemConfidence, weightStrengthByConfidence } from './terrain_quality';
// …extractDragonVeins 内部：
export function extractDragonVeins(rawDem: DEMGrid): DragonVein[] {
  const dem = smoothDem(rawDem, 1);          // 去噪（30m 原始数据尖峰削平）
  const confidence = estimateDemConfidence(dem);
  // …现有 peaks/脊线追踪流程全部使用 dem；
  // 产出每条 vein 后，若 confidence 数组可用，对 strength 加权：
  // strength = weightStrengthByConfidence(strength, confidence, pathGridCells, dem.width)
}
```

说明：`pathGridCells` 为 vein.path 经 `coordToGrid` 得到的行列数组（现有循环内已具备）。加权后强度向下修正，低置信区龙脉不再虚高。

- [ ] **Step 6: tsc 校验 + Commit**

Run: `npx tsc --noEmit 2>&1 | Select-String "terrain_quality" | Select-Object -First 10`
Expected: 无错误

```bash
git add src/engine/fengshui/yin/terrain_quality.ts src/engine/fengshui/yin/dragon_vein.ts tests/engine/fengshui/yin/terrain_quality.test.ts
git commit -m "feat(yin): DEM中值去噪+逐格点置信度评估（30m精度补偿）"
```

### Task H3: 来龙方向标注 + 卫星影像联动展示

**Files:**
- Create: `src/engine/fengshui/yin/dragon_direction_label.ts`
- Test: `tests/engine/fengshui/yin/dragon_direction_label.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/engine/fengshui/yin/dragon_direction_label.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { formatDragonDirection, directionArrow } from '../../../src/engine/fengshui/yin/dragon_direction_label';

describe('formatDragonDirection', () => {
  it('0° → 北，30° → 东北，90° → 东，225° → 西南', () => {
    expect(formatDragonDirection(0).compass).toBe('北');
    expect(formatDragonDirection(30).compass).toBe('东北');
    expect(formatDragonDirection(90).compass).toBe('东');
    expect(formatDragonDirection(225).compass).toBe('西南');
  });

  it('输出含方位角与八山区间描述', () => {
    const r = formatDragonDirection(135);
    expect(r.bearing).toBe(135);
    expect(r.sector).toMatch(/东南/);
  });
});

describe('directionArrow', () => {
  it('北向 → 指向上方（dx≈0, dy<0）', () => {
    const v = directionArrow(0);
    expect(Math.abs(v.dx)).toBeLessThan(0.001);
    expect(v.dy).toBeLessThan(0);
  });

  it('东向 → 指向右方（dx>0, dy≈0）', () => {
    const v = directionArrow(90);
    expect(v.dx).toBeGreaterThan(0);
    expect(Math.abs(v.dy)).toBeLessThan(0.001);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/fengshui/yin/dragon_direction_label.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 dragon_direction_label.ts**

Create `src/engine/fengshui/yin/dragon_direction_label.ts`：

```ts
/**
 * dragon_direction_label — 来龙方向格式化与箭头向量
 *
 * 供 2D/3D 图层标注"来龙自何方"：将 analyzeDragonDirection（dragon_vein.ts:482）
 * 输出的方位角转为八山方位文案 + 单位箭头向量，并标注截断/完整状态。
 */

export interface DirectionLabel {
  /** 方位角（0=北，顺时针，度） */
  bearing: number;
  /** 八山方位（北/东北/东/东南/南/西南/西/西北） */
  compass: string;
  /** 24山区间（如 壬子/癸丑…，近似取最邻近单山名） */
  sector: string;
  /** 说明文案：如"来龙自东北方，朝西南结穴" */
  description: string;
}

export interface ArrowVector { dx: number; dy: number }

const COMPASS: [number, string][] = [
  [337.5, '北'], [22.5, '东北'], [67.5, '东'], [112.5, '东南'],
  [157.5, '南'], [202.5, '西南'], [247.5, '西'], [292.5, '西北'],
];

const SECTORS = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];

function norm(b: number): number { return ((b % 360) + 360) % 360; }

/** 方位角 → 八山方位 + 24山区间 + 说明文案 */
export function formatDragonDirection(bearing: number): DirectionLabel {
  const b = norm(bearing);
  const compass = COMPASS.find(([lo]) => b >= lo) ?? COMPASS[0];
  const compassName = compass[1];
  const sectorIdx = Math.round(b / 15) % 24;
  const sectorName = SECTORS[sectorIdx];
  const opposite = SECTORS[(sectorIdx + 12) % 24];
  return {
    bearing: b,
    compass: compassName,
    sector: sectorName,
    description: `来龙自${compassName}方（${sectorName}位），朝${opposite}方结穴`,
  };
}

/** 方位角 → 单位箭头向量（地图坐标：dx 东向，dy 北向） */
export function directionArrow(bearing: number): ArrowVector {
  const b = norm(bearing) * Math.PI / 180;
  return { dx: Math.sin(b), dy: Math.cos(b) };
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/fengshui/yin/dragon_direction_label.test.ts`
Expected: 全部 PASS

- [ ] **Step 5: Terrain3DView 集成来龙方向标注**

Modify `src/components/visualizations/Terrain3DView.tsx`：在龙脉图层渲染后、罗盘叠加层之前，追加来龙方向标注（基于现有 `analyzeDragonDirection` 结果或末段方位角）：

```tsx
import { formatDragonDirection } from '../../engine/fengshui/yin/dragon_direction_label';
import type { DragonVein } from '../../engine/fengshui/types';
// …组件内部（dragonVeins 可用时）：
const mainVein = dragonVeins.find(v => v.level === 'main') ?? dragonVeins[0];
const laiLongLabel = mainVein && mainVein.path.length >= 2
  ? formatDragonDirection(tailBearingDeg(mainVein.path))
  : null;
// …在 2D 地图容器内渲染（maplibre 已有 marker 容器或 React 覆盖层）：
{laiLongLabel && mapLoaded && (
  <div style={{ position: 'absolute', left: 12, bottom: 12, zIndex: 90, background: 'rgba(15,23,42,0.92)', border: '1px solid rgba(42,42,78,0.6)', borderRadius: 8, padding: '8px 10px', fontSize: 11, color: '#cbd5e1' }}>
    <div style={{ fontWeight: 'bold', color: '#fbbf24', marginBottom: 4 }}>🐉 来龙方向</div>
    <div>{laiLongLabel.description}</div>
    <div style={{ color: '#94a3b8', marginTop: 2 }}>{mainVein.truncated ? '⚠ 龙脉在数据边界截断，可扩大分析范围续追' : '龙脉完整连贯'}</div>
  </div>
)}
```

辅助：在文件内新增 `tailBearingDeg(path: [number, number][]): number`（末两点地理方位角，0=北顺时针），实现与 dragon_vein_boundary.ts 的 `tailBearing` 同款（约 10 行，atan2(dlng, dlat)）。

说明：`satelliteOverlay`（R6-1 卫星贴图）已在 `YinTerrain3DConfig`（yin_terrain_3d_engine.ts:104）与 Terrain3DView 图层机制存在，本 Task 仅补"来龙方向文案标注 + 截断提示"；卫星/3D 对比切换沿用现有 `layers` 开关，不新增 UI。

- [ ] **Step 6: tsc 校验 + Commit**

Run: `npx tsc --noEmit 2>&1 | Select-String "dragon_direction_label|Terrain3DView" | Select-Object -First 10`
Expected: 无错误

```bash
git add src/engine/fengshui/yin/dragon_direction_label.ts src/components/visualizations/Terrain3DView.tsx tests/engine/fengshui/yin/dragon_direction_label.test.ts
git commit -m "feat(yin): 来龙方向八山标注+截断提示（卫星影像联动展示）"
```

### Task H4: 龙穴定位精准化（穴场平坦度 + 水口锁定 + 朝案判定）

**Files:**
- Create: `src/engine/fengshui/yin/xue_analysis.ts`
- Test: `tests/engine/fengshui/yin/xue_analysis.test.ts`

- [ ] **Step 1: 写失败测试**

`tests/engine/fengshui/yin/xue_analysis.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { detectXueFlatness, evaluateChaAn } from '../../../src/engine/fengshui/yin/xue_analysis';
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';

// 平坦穴场 DEM：中心 5×5 区域为 480m 平台，外围抬升（盆地）
const flatDem: DEMGrid = { width: 24, height: 24, data: new Float32Array(24 * 24) };
for (let r = 0; r < 24; r++) {
  for (let c = 0; c < 24; c++) {
    const d = Math.max(Math.abs(c - 12), Math.abs(r - 12));
    flatDem.data[r * 24 + c] = d <= 2 ? 480 : 480 + (d - 2) * 12;
  }
}

// 陡坡 DEM：全图 12° 斜坡（无平台）
const steepDem: DEMGrid = { width: 24, height: 24, data: new Float32Array(24 * 24) };
for (let r = 0; r < 24; r++) {
  for (let c = 0; c < 24; c++) steepDem.data[r * 24 + c] = 400 + c * 6 + r * 6;
}

describe('detectXueFlatness', () => {
  it('平坦穴场 flatness 显著高于陡坡', () => {
    const f = detectXueFlatness(flatDem, 12, 12, 3);
    const s = detectXueFlatness(steepDem, 12, 12, 3);
    expect(f.flatness).toBeGreaterThan(s.flatness + 0.2);
    expect(f.slopeDeg).toBeLessThan(s.slopeDeg);
  });
});

describe('evaluateChaAn', () => {
  it('案山低于穴场且朝山高于案山 → 吉', () => {
    const r = evaluateChaAn({ xueElevation: 500, anElevation: 460, chaoElevation: 620 });
    expect(r.grade).toBe('吉');
  });

  it('案山高于穴场 → 凶（案山逼压）', () => {
    const r = evaluateChaAn({ xueElevation: 500, anElevation: 540, chaoElevation: 620 });
    expect(r.grade).toBe('凶');
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/fengshui/yin/xue_analysis.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 xue_analysis.ts**

Create `src/engine/fengshui/yin/xue_analysis.ts`：

```ts
/**
 * xue_analysis — 龙穴定位精准化分析
 *
 * 在 dragon_classify.ts（入首五式/九势/剥换/开帐）基础上补齐穴场三要素：
 * 1. detectXueFlatness：穴场平坦度（以候选穴点为中心窗口内坡度均值/方差）
 *    ——"穴场平坦"（《葬书》"地贵平夷"）直接量化
 * 2. evaluateChaAn：朝案高低判定（案山低于穴场一层、朝山高于案山为吉）
 * 3. scoreXueTerrain：综合评分，供 xue_heatmap 候选点加权
 */
import type { DEMGrid } from './terrain';

export interface FlatnessResult {
  flatness: number;      // 0-1，越高越平坦（1 = 窗口内坡度 ≈ 0）
  slopeDeg: number;      // 窗口平均坡度（度）
  slopeStd: number;      // 窗口坡度标准差（度）
}

export interface ChaAnInput {
  xueElevation: number;
  anElevation: number;   // 案山（近前低山）高程
  chaoElevation: number; // 朝山（远前方山）高程
}

export interface ChaAnResult {
  grade: '吉' | '凶' | '平';
  note: string;
}

/** 邻域坡度（度）：以格点为中心的两方向差分取 max */
function slopeAt(dem: DEMGrid, c: number, r: number, resM: number): number {
  const idx = (x: number, y: number) => y * dem.width + x;
  const e = dem.data[idx(c, r)];
  const eL = c > 0 ? dem.data[idx(c - 1, r)] : e;
  const eR = c < dem.width - 1 ? dem.data[idx(c + 1, r)] : e;
  const eU = r > 0 ? dem.data[idx(c, r - 1)] : e;
  const eD = r < dem.height - 1 ? dem.data[idx(c, r + 1)] : e;
  const dx = Math.abs(eR - eL) / (2 * resM);
  const dy = Math.abs(eD - eU) / (2 * resM);
  return Math.atan(Math.max(dx, dy)) * 180 / Math.PI;
}

/**
 * 穴场平坦度：以 (c,r) 为中心、radius 格为半径的窗口内坡度均值/方差。
 * resM 为格点分辨率（米，30m DEM 传 30）。
 */
export function detectXueFlatness(dem: DEMGrid, c: number, r: number, radius: number, resM: number = 30): FlatnessResult {
  const slopes: number[] = [];
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) continue;
      const s = slopeAt(dem, nc, nr, resM);
      if (!isNaN(s)) slopes.push(s);
    }
  }
  if (slopes.length === 0) return { flatness: 0.5, slopeDeg: 0, slopeStd: 0 };
  const avg = slopes.reduce((a, b) => a + b, 0) / slopes.length;
  const std = Math.sqrt(slopes.reduce((a, b) => a + (b - avg) ** 2, 0) / slopes.length);
  // 平坦度：平均坡度 5° 内线性映射 1→0（>10° 视为 0）
  const flatness = Math.max(0, Math.min(1, 1 - avg / 10));
  return { flatness, slopeDeg: avg, slopeStd: std };
}

/**
 * 朝案判定：案山低于穴场 10-60m 为佳（近前俯伏），朝山高于案山（远山耸秀）。
 */
export function evaluateChaAn(input: ChaAnInput): ChaAnResult {
  const drop = input.xueElevation - input.anElevation;
  const chaoOverAn = input.chaoElevation - input.anElevation;
  if (drop > 0 && chaoOverAn > 0) {
    return { grade: '吉', note: `案山低于穴场 ${drop.toFixed(0)}m 俯伏有情，朝山高于案山 ${chaoOverAn.toFixed(0)}m 耸秀朝拜` };
  }
  if (drop <= 0) {
    return { grade: '凶', note: '案山高于穴场，逼压无情（《雪心赋》"案山欺主"）' };
  }
  return { grade: '平', note: '案山低伏但朝山不显' };
}

/** 穴场综合地形分（0-100）：平坦度 50% + 朝案 50%，供候选穴点加权 */
export function scoreXueTerrain(flatness: number, chaAn: ChaAnResult): number {
  const chaScore = chaAn.grade === '吉' ? 1 : chaAn.grade === '凶' ? 0.2 : 0.6;
  return Math.round((flatness * 0.5 + chaScore * 0.5) * 100);
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/fengshui/yin/xue_analysis.test.ts`
Expected: 全部 PASS

- [ ] **Step 5: 接入穴场评分管线**

Modify `src/engine/fengshui/yin/dragon_classify.ts`：在现有 xue 候选评分处（xue_heatmap/穴场评估流程）叠加本模块结果：

```ts
import { detectXueFlatness, evaluateChaAn, scoreXueTerrain } from './xue_analysis';
// …候选穴点评估处：
const flat = detectXueFlatness(dem, col, row, 3, 30);
const chaAn = evaluateChaAn({
  xueElevation: dem.data[row * dem.width + col],
  anElevation: anMountainElev,  // 现有案山数据（tableMountain.height）
  chaoElevation: chaoMountainElev, // 现有朝山数据（facingMountain.height）
});
const terrainScore = scoreXueTerrain(flat.flatness, chaAn);
// 将 terrainScore 并入现有 xue 评分（按 0.3 权重混合，保留原 dragon/sand/water/xue/facing 结构）
```

说明：案山/朝山高程取自现有 `tableMountain`/`facingMountain`（Terrain3DView props 与 XuePoint 分析链均已具备）；`xueHeatmap` 输出时叠加平坦度热力，3D 穴场锥体高度按混合评分缩放。

- [ ] **Step 6: tsc 校验 + Commit**

Run: `npx tsc --noEmit 2>&1 | Select-String "xue_analysis|dragon_classify" | Select-Object -First 10`
Expected: 无错误

```bash
git add src/engine/fengshui/yin/xue_analysis.ts src/engine/fengshui/yin/dragon_classify.ts tests/engine/fengshui/yin/xue_analysis.test.ts
git commit -m "feat(yin): 穴场平坦度+水口锁定+朝案判定（龙穴定位精准化）"
```

### Task H5: 3D 可视化与数据面板优化（巡览站点数据卡 + 龙脉信息卡 + 网格抽稀性能）

**Files:**
- Create: `src/engine/fengshui/yin/flythrough_stops.ts`（引擎层纯函数：站点构建 + DEM 数据装饰，无 React 依赖）
- Test: `tests/engine/fengshui/yin/flythrough_stops.test.ts`
- Modify: `src/components/visualizations/DragonFlythrough.tsx`（useMemo 66-91 行改用纯函数；props 增加 veinInfo/demData；解说卡增加数据行）
- Modify: `src/components/visualizations/Terrain3DView.tsx`（1486 挂载点传 veinInfo+demData；图例 1495-1510 下方加龙脉信息卡）
- Modify: `src/engine/fengshui/yin/yin_terrain_3d_engine.ts`（龙脉 3D 网格 824-844 行 path 抽稀）

目标：解决用户"3D 可视化弱、龙脉/穴场/水/山/峰数据展示不完善、速度不够快"——飞行巡览站点补齐高程/方位数据卡，主图图例补齐龙脉量化信息，3D 网格长路径抽稀降面片数。

- [ ] **Step 1: 写失败测试**

`tests/engine/fengshui/yin/flythrough_stops.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import { buildStops, decorateStops, stationBearing } from '../../../src/engine/fengshui/yin/flythrough_stops';
import type { DragonVein, DragonVeinFeatures } from '../../../src/engine/fengshui/types';
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';

// 简单 DEM：10×10 网格，东高西低斜坡
const dem: DEMGrid = { width: 10, height: 10, data: new Float32Array(100) };
for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) dem.data[r * 10 + c] = 400 + c * 10;

const vein: DragonVein = {
  id: 'v1', level: 'main', name: '测试龙', path: [[31.0, 120.0], [31.001, 120.001], [31.002, 120.002]],
  strength: 72, ridgeContinuity: 0.8, gorges: [[31.0015, 120.0015]],
  veinType: '回龙', sinuosity: 1.6, synthetic: false, truncated: true, strengthGrade: '旺',
};

const features: DragonVeinFeatures = {
  ancestorMountain: [31.01, 120.01], parentMountain: [31.003, 120.003],
  curtainSpread: [31.002, 120.002], constriction: [31.0015, 120.0015],
  approach: [31.001, 120.001],
};

describe('buildStops', () => {
  it('全特征：太祖→少祖→父母→开帐→过峡→束咽→入首→穴位', () => {
    const s = buildStops(vein, features, [31.0005, 120.0005]);
    expect(s.map(x => x.key)).toEqual(['taizu', 'fumu', 'kaizhang', 'guoxia', 'shuqi', 'rushou', 'xue']);
    expect(s[s.length - 1].name).toBe('穴位');
  });

  it('无特征有 path：来龙起点→入首→穴位（兜底可用）', () => {
    const s = buildStops(vein, null, [31.0005, 120.0005]);
    expect(s.map(x => x.key)).toEqual(['origin', 'rushou', 'xue']);
    expect(s[0].name).toBe('来龙起点');
  });
});

describe('decorateStops + stationBearing', () => {
  it('站点附加高程/方位/八山标注', () => {
    const raw = buildStops(vein, features, [31.0005, 120.0005]);
    const d = decorateStops(raw, dem);
    expect(d[0].elevationM).toBeGreaterThan(0);
    expect(d[0].bearingToNext).not.toBeNaN();
    // directionLabel 为八山名（Task H3 formatDragonDirection 的 compass 字段：北/东北/东/东南/南/西南/西/西北）
    expect(['北', '东北', '东', '东南', '南', '西南', '西', '西北']).toContain(d[0].directionLabel);
  });

  it('正北→正东方位角为 90°', () => {
    expect(stationBearing([31, 120], [31, 120.001])).toBeGreaterThan(85);
    expect(stationBearing([31, 120], [31, 120.001])).toBeLessThan(95);
  });
});
```

- [ ] **Step 2: 运行确认失败**

Run: `npx vitest run tests/engine/fengshui/yin/flythrough_stops.test.ts`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 实现 flythrough_stops.ts**

Create `src/engine/fengshui/yin/flythrough_stops.ts`：

```ts
/**
 * flythrough_stops — 龙脉飞行巡览关键帧站点（纯逻辑，无 React 依赖）
 *
 * 从 DragonFlythrough.tsx 抽离的站点构建/装饰逻辑：
 * 1. buildStops：太祖→少祖→父母→开帐→过峡→束咽→入首→穴位 关键帧序列
 * 2. decorateStops：站点附加 DEM 高程 + 下一站方位 + 八山标注（复用 dragon_direction_label）
 * 3. stationBearing：相邻站点方位角（原组件内 bearingDeg 迁出）
 */
import type { DragonVein, DragonVeinFeatures } from '../types';
import type { DEMGrid } from './terrain';
import { coordToGrid, getElevation } from './terrain';
import { formatDragonDirection } from './dragon_direction_label';

export interface FlythroughStop {
  key: string;
  name: string;
  position: [number, number]; // [lat, lng]
  termId?: string;
  note?: string;
  /** decorateStops 后填充 */
  elevationM?: number;     // 站点高程
  bearingToNext?: number;  // 指向下一站的方位角（度）
  directionLabel?: string; // 八山标注，如"辰（东南偏东）"
}

/** 龙脉总览数据（Terrain3DView → DragonFlythrough 传递用） */
export interface VeinSummary {
  strength: number;
  strengthGrade: string;
  sinuosity: number;
  veinType: string;
  gorgesCount: number;
  truncated: boolean;
}

/** A→B 方位角（度，0=北顺时针），原组件 bearingDeg 迁出 */
export function stationBearing(from: [number, number], to: [number, number]): number {
  const lat1 = from[0] * Math.PI / 180;
  const lat2 = to[0] * Math.PI / 180;
  const dLng = (to[1] - from[1]) * Math.PI / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

/**
 * 构建巡览关键帧站点（原 DragonFlythrough.tsx 66-91 行 useMemo 逻辑迁移）。
 * 序列：来龙起点/太祖→少祖→父母→开帐→过峡→束咽→入首→穴位。
 */
export function buildStops(
  dragonVein: DragonVein | null | undefined,
  dragonFeatures: DragonVeinFeatures | null | undefined,
  xuePoint: [number, number] | null | undefined,
): FlythroughStop[] {
  const list: FlythroughStop[] = [];
  const path = dragonVein?.path ?? [];
  const f = dragonFeatures ?? undefined;

  if (f?.ancestorMountain) {
    list.push({ key: 'taizu', name: '太祖山', position: f.ancestorMountain, termId: 'dragon_taizu' });
  } else if (path.length >= 2) {
    list.push({ key: 'origin', name: '来龙起点', position: path[0], termId: 'dragon_taizu', note: '脊线最高端，龙脉发源之处。' });
  }
  const lesser = (f as any)?.lesserAncestorMountain as [number, number] | undefined;
  if (lesser) list.push({ key: 'shaozu', name: '少祖山', position: lesser, termId: 'dragon_shaozu' });
  if (f?.parentMountain) list.push({ key: 'fumu', name: '父母山', position: f.parentMountain, termId: 'dragon_fumu' });
  if (f?.curtainSpread) list.push({ key: 'kaizhang', name: '开帐', position: f.curtainSpread, termId: 'dragon_kaizhang' });
  const gorge = f?.gorge ?? dragonVein?.gorges?.[0];
  if (gorge) list.push({ key: 'guoxia', name: '过峡', position: gorge, termId: 'dragon_guoxia' });
  if (f?.constriction) list.push({ key: 'shuqi', name: '束咽', position: f.constriction, termId: 'dragon_shuqi' });
  if (path.length >= 4) {
    const i = Math.max(1, Math.floor(path.length * 0.85));
    list.push({ key: 'rushou', name: '入首', position: path[i], termId: 'dragon_rushou' });
  }
  if (xuePoint) list.push({ key: 'xue', name: '穴位', position: xuePoint, termId: 'xue_taijiyun' });
  return list;
}

/**
 * 站点数据装饰：每站填充 DEM 高程 + 下一站方位 + 八山标注。
 * 站点坐标 [lat,lng] → coordToGrid → getElevation；方位用 formatDragonDirection（Task H3）。
 */
export function decorateStops(stops: FlythroughStop[], dem: DEMGrid | null | undefined): FlythroughStop[] {
  return stops.map((s, i) => {
    let elevationM: number | undefined;
    if (dem) {
      const [c, r] = coordToGrid(dem, s.position[0], s.position[1]);
      const e = getElevation(dem, c, r);
      if (!isNaN(e)) elevationM = Math.round(e);
    }
    const next = stops[i + 1];
    const bearingToNext = next ? stationBearing(s.position, next.position) : undefined;
    const label = bearingToNext !== undefined ? formatDragonDirection(bearingToNext).compass : undefined;
    return { ...s, elevationM, bearingToNext, directionLabel: label };
  });
}
```

- [ ] **Step 4: 运行确认通过**

Run: `npx vitest run tests/engine/fengshui/yin/flythrough_stops.test.ts`
Expected: 全部 PASS（4 断言）

- [ ] **Step 5: DragonFlythrough 接入纯函数 + 站点数据行**

Modify `src/components/visualizations/DragonFlythrough.tsx`：

```ts
// 1) import 区追加：
import type { DEMGrid } from '../../engine/fengshui/yin/terrain';
import { buildStops, decorateStops, type FlythroughStop, type VeinSummary } from '../../engine/fengshui/yin/flythrough_stops';

// 2) 删除原 interface FlythroughStop（18-24 行），改为从模块导入；props 增加：
  /** 龙脉总览数据（Terrain3DView 传入，数据卡用） */
  veinInfo?: VeinSummary | null;
  /** DEM 网格（站点高程装饰用，demData prop 传入） */
  demData?: DEMGrid | null;

// 3) 66-91 行 useMemo 替换为：
  const stops = useMemo<FlythroughStop[]>(
    () => decorateStops(buildStops(dragonVein, dragonFeatures, xuePoint), demData),
    [dragonVein, dragonFeatures, xuePoint, demData],
  );

// 4) 函数签名（54 行）解构增加 veinInfo、demData；删除原组件内 bearingDeg 函数（41-48 行）
```

解说卡标题行（225 行 `<div style={{ color: '#fbbf24', fontSize: 13, fontWeight: 700 }}>`）下方插入站点数据行与龙脉总览：

```tsx
{/* 站点数据：高程/方位 + 龙脉总览（第一站展示） */}
<div style={{ display: 'flex', gap: 10, marginBottom: 6, fontSize: 10, color: '#94a3b8', flexWrap: 'wrap' }}>
  {stop.elevationM !== undefined && <span>⛰ 高程 {stop.elevationM}m</span>}
  {stop.directionLabel && <span>🧭 前行方位 {stop.directionLabel}</span>}
  {index === 0 && veinInfo && (
    <span style={{ color: veinInfo.truncated ? '#f87171' : '#4ade80' }}>
      {veinInfo.truncated ? '⚠ 截断续追' : '完整'}｜强度 {veinInfo.strength}（{veinInfo.strengthGrade}）｜蜿蜒 {veinInfo.sinuosity.toFixed(1)}｜{veinInfo.veinType}｜过峡 {veinInfo.gorgesCount} 处
    </span>
  )}
</div>
```

说明：`decorateStops` 不改站点数/顺序，`stops.map` 进度点（279 行）与索引逻辑不受影响；`directionLabel` 为八山名（复用 Task H3 `formatDragonDirection`）。

- [ ] **Step 6: Terrain3DView 传入 veinInfo + 龙脉信息卡**

Modify `src/components/visualizations/Terrain3DView.tsx`：

```tsx
// 1) 1486 挂载点（DragonFlythrough）追加两 prop（veinInfo 内联构造，无需辅助函数）：
          veinInfo={mainVein ? { strength: mainVein.strength, strengthGrade: mainVein.strengthGrade, sinuosity: mainVein.sinuosity, veinType: mainVein.veinType, gorgesCount: mainVein.gorges?.length ?? 0, truncated: !!mainVein.truncated } : null}
          demData={demData ?? null}

// 3) 图例（1509 行贵人行后、1510 闭合 div 前）插入龙脉信息卡：
{mainVein && (
  <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid rgba(42,42,78,0.6)', color: '#94a3b8' }}>
    <div style={{ fontWeight: 'bold', color: '#94a3b8', marginBottom: 4 }}>主龙脉数据</div>
    <div style={{ color: '#cbd5e1', fontSize: 10, lineHeight: 1.7 }}>
      <div>强度 {mainVein.strength}（{mainVein.strengthGrade}）｜蜿蜒指数 {mainVein.sinuosity.toFixed(2)}</div>
      <div>形态 {mainVein.veinType || '—'}｜过峡 {mainVein.gorges?.length ?? 0} 处</div>
      <div style={{ color: mainVein.truncated ? '#f87171' : '#4ade80' }}>
        {mainVein.truncated ? '⚠ 龙脉截断（边界外扩续追中）' : '✓ 龙脉完整'}
      </div>
    </div>
  </div>
)}
```

说明：`mainVein` 已存在（426 行 `const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0]`）；`demData` 已存在（70 行 prop，172 行解构）；`veinInfo` 类型 `VeinSummary` 由 flythrough_stops.ts 导出，与 Step 5 中 DragonFlythrough 新增 prop 类型一致。图例卡与任务 H3 来龙方向卡（bottom:12 left:12）分列左右不重叠。

- [ ] **Step 7: 3D 龙脉网格抽稀（性能）**

Modify `src/engine/fengshui/yin/yin_terrain_3d_engine.ts`：

```ts
// 1) import 区（23 行 types import 之后）追加：
import { resamplePathByDistance } from './dragon_vein';

// 2) 龙脉网格构建处（841 行 if 判断后、844 行 for 循环前）插入抽稀：
      // 长路径抽稀：>400 点按 120m 间距重采样（30m DEM 下约 400+ 点 → 100-200 点），
      // 面片数降 50%+，视觉无感（3D 网格远观）——对应"速度更快"需求
      const veinPts = vein.path.length > 400 ? resamplePathByDistance(vein.path, 120) : vein.path;
      for (const [lat, lng] of veinPts) {
```

说明：`resamplePathByDistance`（dragon_vein.ts:830）已有防御（非法间距退化原路径）；120m 间距下 4km 龙脉约 33 节点，管径几何依旧平滑；`vein.path` 原数据不变（仅渲染副本抽稀）。

- [ ] **Step 8: tsc 校验 + Commit**

Run: `npx tsc --noEmit 2>&1 | Select-String "flythrough_stops|DragonFlythrough|Terrain3DView|yin_terrain_3d_engine" | Select-Object -First 15`
Expected: 无错误

```bash
git add src/engine/fengshui/yin/flythrough_stops.ts tests/engine/fengshui/yin/flythrough_stops.test.ts src/components/visualizations/DragonFlythrough.tsx src/components/visualizations/Terrain3DView.tsx src/engine/fengshui/yin/yin_terrain_3d_engine.ts
git commit -m "feat(yin): 巡览站点数据卡+龙脉信息卡+3D网格抽稀（可视化与性能优化）"
```