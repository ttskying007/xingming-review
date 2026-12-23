/**
 * B1027 永久测试：寻龙 3D —— 洼地积水面 + 风场流线图层（接线 + 契约锁）
 *
 * 承接 B1026（水文流向），本批补两类「地形过程」可视化：
 *   · **洼地积水**：按 `detectDepressions` 的**溢流高程**绘制盆地位面 + 洼心标记柱；
 *   · **风场流线**：按 `computeWindExposure` 沿风向布流线（迎风暖色 / 风影冷色）+ 流动粒子。
 *
 * 3D 引擎依赖 WebGL ⇒ 沿用仓库范式：**源码/接线锁 + 纯函数集成**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  detectDepressions, computeWindExposure, traceWindProfile,
} from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ENGINE = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');

function makeDem(w: number, h: number, f: (c: number, r: number) => number, res = 30): DEMGrid {
  const data = new Float32Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) data[r * w + c] = f(c, r);
  return { width: w, height: h, data, bbox: [114, 29, 115, 30], resolution: res };
}

describe('B1027 洼地积水 + 风场流线图层', () => {
  it('引擎：两图层已注册，构建调用到位，配置项齐备', () => {
    expect(ENGINE).toContain("| 'depressions' // B1027：洼地积水面");
    expect(ENGINE).toContain("| 'windField'   // B1027：地形风场流线");
    expect(ENGINE).toContain("'hydrology', 'depressions', 'windField',");
    // B1132：updateFlowField 情景切换新增一处构建调用（buildAll + updateFlowField = 3）
    // B1515：构造链包 safeBuild 防崩（黑屏修复），调用点不变，匹配不带分号子串
    expect(ENGINE.split('this.buildDepressions()').length - 1).toBe(3);
    // B1132：updateFlowField 情景切换新增一处构建调用（buildAll + updateFlowField = 3）
    expect(ENGINE.split('this.buildWindField()').length - 1).toBe(3);
    expect(ENGINE).toContain('depressions: config.depressions ?? null as any');
    expect(ENGINE).toContain('windField: config.windField ?? null as any');
    expect(ENGINE).toContain('windStreamlineCount: config.windStreamlineCount ?? 10'); // B3298：24→10
  });

  it('洼地图层契约：水位=溢流高程、边缘收缩、洼心标记、盆地数上限', () => {
    expect(ENGINE).toContain('private buildDepressions(): void');
    // B3796：水面按深度色合批、洼心柱实例化（对象数 48 → ≤5），userData 类型随之改名
    expect(ENGINE).toContain("type: 'depression_water_batch'");
    expect(ENGINE).toContain("type: 'depression_sink_batch'");
    // 水位面抬到 spillElev
    expect(ENGINE).toContain('const elevY = this.projectElevationAt(b.spillElev);');
    // B3799：边缘收缩口径修正——"四邻全在内"会把**一格宽的 D8 汇水路径**100% 丢掉
    // （实测 waterQuadsKept 0 / skipped 3493 ⇒ 这一层从来没画出来过），改为"至少 1 邻在内"
    expect(ENGINE).toContain('const insideNeighbors = nbs.filter((n) => inBasin.has(n)).length;');
    expect(ENGINE).toContain('if (insideNeighbors === 0) { cellQuadsSkipped += 1; continue; }');
    // 盆地数上限（避免碎小坑铺屏）
    // B4590/B4591 按能力迁移：上限 24 → 常量（现 200），判据是「有上限常量 + 丢弃数可见」
    expect(ENGINE).toContain('const basins = dep.basins.slice(0, BASIN_MAX);');
    expect(ENGINE).toContain('depressionBasinsDropped');
    // 高程→场景 y 口径复用
    expect(ENGINE).toContain('private projectElevationAt(elev: number): number');
  });

  it('风场图层契约：上风侧起点、流线着色、粒子速度随倍率', () => {
    expect(ENGINE).toContain('private buildWindField(): void');
    // B3823：流线合批后 userData 改名（shape 含 tubeCount + segments）
    expect(ENGINE).toContain("type: 'wind_streamline_batch', tubeCount: windTubes");
    // B3779：风场粒子改为 InstancedMesh 批量（userData 标记随之变成 *_batch）
    expect(ENGINE).toContain("type: 'wind_particle_batch'");
    expect(ENGINE).toContain('windBatch.count = windIdx;');
    // 用风向驱动剖线（B1159 起改用带绕流偏折+隔挡截断的追踪，转向/风止可视化）
    // B3849c：改为传入共享的风暴露场（原每条流线重算整幅网格）
    expect(ENGINE).toContain('traceWindProfileDeflected(dem, [sc, sr], wind.windDirDeg, 80, { field: windExposureField })');
    // B1159：逐段着色（每顶点按当地倍率染色，替代旧全程单色）
    expect(ENGINE).toContain("new THREE.BufferAttribute(colors, 3)");
    expect(ENGINE).toContain('vertexColors: true');
    // 倍率→颜色（迎风暖 / 风影冷）
    expect(ENGINE).toContain('r >= 1.25 ? 0x67e8f9');
    expect(ENGINE).toContain('r <= 0.75 ? 0x164e63');
    // 粒子速度随倍率
    expect(ENGINE).toContain('speedPerSec: 0.26 + 0.10 * Math.max(0, avgRatio - 1)'); // B3298：0.16→0.26
    // 起点取上风侧边界
    expect(ENGINE).toContain('starts.push([bx > 0 ? 0.5 : width - 1.5, Math.round(f * (height - 1))]);');
  });

  it('粒子动画已泛化：按各自图层可见性推进，且纳入连续出帧判定', () => {
    expect(ENGINE).toContain("layer: 'hydrology' | 'windField'");
    expect(ENGINE).toContain("hydrology: !!this.layers.get('hydrology')?.visible,");
    expect(ENGINE).toContain("windField: !!this.layers.get('windField')?.visible,");
    expect(ENGINE).toContain('if (!visible[d.layer]) continue;');
    expect(ENGINE).toContain('const streamFlowing = this.flowDroplets.length > 0');
    // 重建风场时只清风场粒子（不误删水文粒子）
    expect(ENGINE).toContain("this.flowDroplets = this.flowDroplets.filter((d) => d.layer !== 'windField');");
  });

  it('场景组件：两图层开关 + 计算（含守卫）+ 构造器传参', () => {
    expect(SCENE).toContain('depressions: true,   // B1027：洼地积水面（默认开）');
    /**
     * B4371（锁迁移）：B4337 把 `windField` 默认改成 **false**（静态流线挡住卫星贴图，
     * 方向/流速改由"流动尾迹"表达）。判据本意是"风场图层必须存在且**有明确默认值 + 理由**"⇒
     * 改为：默认值必须在场，且**注释写明为什么**（不再要求特定 true/false）。
     */
    expect(SCENE).toMatch(/windField: (true|false),\s+\/\/ B\d+/);
    expect(SCENE).toContain("{ id: 'depressions', label: '洼地积水(溢流水位面·淤积深度)'");
    expect(SCENE).toContain("{ id: 'windField', label: '风场流线(迎风加速/背风风影·流动粒子)'");
    expect(SCENE).toContain('const depressionResult = useMemo(');
    expect(SCENE).toContain('const windFieldResult = useMemo(');
    expect(SCENE).toContain('detectDepressions(dem, { minDepth: 1.5 })');
    // B1130：风/雨情景化——computeWindExposure 风向风速由 resolveWindScenario 解析；
    // 降雨强度由 RAIN_SCENARIOS 档位参数化（默认中雨/迎面风 = B1026/B1027 现状口径）
    expect(SCENE).toContain('resolveWindScenario(dem, facing, windScenarioId)');
    expect(SCENE).toContain('const [rainScenarioId, setRainScenarioId]');
    expect(SCENE).toContain('RAIN_SCENARIOS.find((s) => s.id === rainScenarioId)');
    expect(SCENE).toContain("useState<RainScenarioId>('steady')");
    expect(SCENE).toContain("useState<WindScenarioId>('facing')");
    const ctor = SCENE.slice(SCENE.indexOf('new YinTerrain3DEngine({'));
    const body = ctor.slice(0, ctor.indexOf('});'));
    expect(body).toContain('depressions: depressionResult,');
    expect(body).toContain('windField: windFieldResult,');
  });

  it('集成：碗状地形的盆地带溢流水位（供积水面上抬）', () => {
    const bowl = makeDem(15, 15, (c, r) => 1000 + Math.hypot(c - 7, r - 7) * 7);
    const dep = detectDepressions(bowl, { minDepth: 1 });
    expect(dep.basins.length).toBeGreaterThanOrEqual(1);
    const b = dep.basins[0];
    expect(b.spillElev).toBeGreaterThan(b.sink.elev); // 水位高于洼心 ⇒ 有积水可视化高度
    expect(b.maxDepth).toBeCloseTo(b.spillElev - b.sink.elev, 1);
    expect(b.cells.length).toBeGreaterThan(10);
    // 边缘收缩可用性：盆地内存在四邻皆在盆内的格（否则水面片会是空的）
    const set = new Set(b.cells);
    const inner = b.cells.filter((idx) => {
      const c = idx % 15;
      const r = Math.floor(idx / 15);
      return [r * 15 + (c - 1), r * 15 + (c + 1), (r - 1) * 15 + c, (r + 1) * 15 + c].every((n) => set.has(n));
    });
    expect(inner.length).toBeGreaterThan(0);
  });

  it('集成：山脊风场同时产出加速带与风影区，且流线沿风向推进', () => {
    const ridge = makeDem(21, 21, (c) => 1000 + 350 - Math.abs(c - 10) * 35);
    const wind = computeWindExposure(ridge, { windDirDeg: 270, windSpeedMs: 4 });
    expect(wind.speedupCells).toBeGreaterThan(0);
    expect(wind.shelterCells).toBeGreaterThan(0);
    expect(wind.maxRatio).toBeGreaterThan(1);
    expect(wind.minRatio).toBeLessThan(1);
    // 流线：西风自西向东，经度递增
    const prof = traceWindProfile(ridge, [0, 10], 270, 18);
    expect(prof.coords.length).toBeGreaterThan(5);
    expect(prof.coords[prof.coords.length - 1][0]).toBeGreaterThan(prof.coords[0][0]);
  });
});
