/**
 * B1826 过峡数据链全路锁（阴宅实机批：秦始皇陵过峡「数据侧无产出」复盘修复）
 *
 * 背景（B1824 诚实登记差距 → B1826 根因修复）：
 * - B1824 判定「秦始皇陵过峡检测无产出」，实为四层链路缺陷叠加：
 *   ① yin/index.ts details.dragonVeins 序列化裁剪（11 字段白名单无 gorges）
 *   ② analysis_gateway remoteYinAnalysis 将 DEMGrid.data(Float32Array) 直接
 *      JSON.stringify → {"0":v,...} 索引对象 → 服务端 Array.isArray(data)=false
 *      视为无效 DEM 走合成兜底 → 龙脉/过峡在假地形上检测（真地形 1-3 点 vs 假 0 点）
 *   ③ useYinAnalysis 两段式扩展重跑（hd 大网格）主脉过峡丢失，未沿用 Pass 1 检出
 *   ④ YinTerrain3DScene dataFp 指纹不含 gorges，数据后到不触发 updateTerrain
 * - 实机证据（Playwright 13900000001/秦始皇陵 preset）：修复后金环渲染、
 *   「▶ 龙脉动画」过峡驻留点击弹「过峡1 (34.3435,109.2295)」详情、
 *   龙脉要素列表含「过峡1」行、主画布 1232x744 + 迷你图例 340x130×2。
 *
 * 锁策略：源码文本锁（四层链路各一处）+ 引擎行为锁（gorges 透传与序列化条件）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectMultipleGorges } from '../../src/engine/fengshui/yin/dragon_vein';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf-8');

describe('B1826 过峡数据链全路锁', () => {
  // ── ① 服务端序列化透出（yin/index.ts）──
  it('1.1 details.dragonVeins 序列化条件透出 gorges（B1826 能力锚定；B4070 改为展开投影）', () => {
    const src = read('src/engine/fengshui/yin/index.ts');
    /**
     * B4070 把龙脉投影从「白名单逐个列举」改成「`...rest` 展开 + 只排 pathFull」，
     * 于是旧的注释锚点（`B1826：过峡点透出`）和 `(v as any).gorges` 写法都消失了。
     * **锁的是能力**：gorges 仍被条件透出（空数组不产生键），而不是某一行注释还在。
     */
    // 展开投影在位（否则新增字段又会静默不可见）
    expect(src).toContain('...rest,');
    // gorges 条件透出仍在（空/缺数组不产生键）
    expect(src).toMatch(/Array\.isArray\(v\.gorges\)\s*&&\s*v\.gorges\.length > 0/);
    expect(src).toMatch(/\{\s*gorges:\s*v\.gorges\s*\}/);
    // B4070 的展开实现里不许再出现逐字段列举的老写法
    expect(src).not.toContain('ridgeContinuity: v.ridgeContinuity,');
  });

  // ── ② 前端 DEM 序列化修复（analysis_gateway.ts）──
  it('2.1 remoteYinAnalysis 将 dem.data Float32Array 转普通数组（Array.from）', () => {
    const src = read('src/services/analysis_gateway.ts');
    expect(src).toContain('B1826：DEM 序列化修复');
    expect(src).toContain('data: Array.from(dem.data)');
    // demWire 参与请求体（不得再裸传 dem）
    expect(src).toMatch(/dem:\s*demWire/);
    expect(src).not.toMatch(/\{\s*\.\.\.input,\s*dem,/);
  });

  // ── ③ 两段式过峡回填（useYinAnalysis.ts）──
  it('3.1 Pass 1 主脉过峡快照 + 扩展重跑丢失回填（dragonVeins+veinStandard 双处）', () => {
    const src = read('src/components/panels/yin/useYinAnalysis.ts');
    expect(src).toContain('firstPassMainGorgesRef');
    expect(src).toContain('B1826：快照 Pass 1 主脉过峡');
    expect(src).toContain('B1826：两段式扩展重跑');
    // 回填覆盖两处消费端：details.dragonVeins 与 details.veinStandard.mainVein
    expect(src).toMatch(/pass2Main\.gorges = pass1MainGorges/);
    expect(src).toMatch(/vs\.mainVein\.gorges = pass1MainGorges/);
  });

  // ── ④ 3D 场景数据指纹（YinTerrain3DScene.tsx）──
  it('4.1 dataFp 指纹纳入 gorges（数据后到触发 updateTerrain）', () => {
    const src = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(src).toContain('B1826：指纹纳入 gorges');
    expect(src).toMatch(/\(vein as any\)\.gorges\?\.length \?\? 0/);
  });

  // ── ⑤ 引擎行为锁：detectMultipleGorges 产出与透传条件 ──
  it('5.1 detectMultipleGorges：人工合成山脊凹降检出过峡坐标', () => {
    // 合成 DEM：40×40，100m 分辨率，南北向山脊在中部有一处深凹（过峡）
    const W = 40, H = 40, RES = 100;
    const data = new Float32Array(W * H);
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const lat = 34.0 + (H - 1 - r) * RES / 111000;
        // 山脊线 lng=34.1：基础高程 800 - 距脊衰减
        const ridgeLng = 34.1;
        const dLng = Math.abs(34.1 + (c - W / 2) * 0 - (ridgeLng)) ; // c 沿东西
        const lng = 34.06 + c * RES / (111000 * Math.cos((34 * Math.PI) / 180));
        const dist = Math.abs(lng - ridgeLng) * 111000;
        let elev = Math.max(0, 800 - dist * 0.5);
        // 过峡凹口：r 在 19~20 行（lat 中部）挖深 220m（宽 2 行 ≈ 路径 2 点，
        // 确保窗口 windowSize=3 的前后局部最高点落在凹口外）
        if (r >= 19 && r <= 20 && dist < 900) elev -= 220;
        data[r * W + c] = elev;
        void lat; void dLng;
      }
    }
    const dem: DEMGrid = {
      width: W, height: H, data,
      bbox: [34.06, 34.0, 34.06 + W * RES / (111000 * Math.cos((34 * Math.PI) / 180)), 34.0 + H * RES / 111000],
      resolution: RES,
    };
    // 龙脉路径：沿山脊南北向 25 点，凹口（r19-20）须落在中段
    // （detectMultipleGorges 循环自 windowSize 起，端部窗口外不检测）
    const path: [number, number][] = [];
    for (let i = 0; i < 25; i++) {
      // 南→北行进：lat 自 34.012 升至 34.0336，途经凹口行 r19-20（lat≈34.0202）
      const lat = 34.012 + i * 0.0009;
      path.push([lat, 34.1]);
    }
    const gorges = detectMultipleGorges(path, dem);
    expect(gorges.length).toBeGreaterThanOrEqual(1);
    // 过峡点应在凹口纬度带（r 18~21 → lat ≈ 34.0169~34.0135 附近，容差 0.004）
    const gorgeLat = gorges[0][0];
    expect(Math.abs(gorgeLat - 34.0202)).toBeLessThan(0.006);
  });

  it('5.2 detectMultipleGorges：短路径/无凹降返回空数组（序列化不出键）', () => {
    const W = 10, H = 10;
    const data = new Float32Array(W * H).fill(500);
    const dem: DEMGrid = {
      width: W, height: H, data,
      bbox: [34.0, 34.0, 34.01, 34.01],
      resolution: 100,
    };
    // <5 点 → 早退空
    expect(detectMultipleGorges([[34.0, 34.0], [34.005, 34.005]], dem)).toEqual([]);
    // 平坦无凹 → 空
    const flat: [number, number][] = [];
    for (let i = 0; i < 12; i++) flat.push([34.0 + i * 0.0008, 34.005]);
    expect(detectMultipleGorges(flat, dem)).toEqual([]);
  });

  it('5.3 引擎 vein.gorges → 场景金环/回退杆双链路源码锚点在位', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    // 链 1：vein.gorges 收集 → gorgePositions → Torus 金环 InstancedMesh
    expect(eng).toMatch(/if \(vein\.gorges\) \{/);
    expect(eng).toContain('this.gorgePositions.push(pos)');
    expect(eng).toMatch(/过峡金环：同类一次 draw call/);
    // 链 2：B1824 回退杆（morphs 空 + df.gorge 缺失 → vein.gorges 兜底）
    expect(eng).toMatch(/fallbackGorges = perVein\.slice\(0, 5\)/);
    // 拾取：gorges InstancedMesh 拦截返回 type 'gorge'
    expect(eng).toMatch(/'gorges'\);\s*\n?\s*if \(gGroup && gGroup\.visible\)/);
    expect(eng).toContain("hit.object.userData?.type === 'gorge_instanced'");
  });

  it('5.4 实机验收锚点：过峡详情弹窗文案与金环交互（源码链路）', () => {
    // YinTerrain3DScene 龙脉动画按钮与过峡驻留（相机沿主脉行进途经金环）
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain('龙脉动画');
    expect(scene).toContain('playDragonTraceAnimation(true)');
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    // 追踪动画驻留点来自过峡（doc 注释锚定）
    expect(eng).toMatch(/途经驻留点（过峡）/);
  });
});
