/**
 * B4772 —— 随龙水 / 元辰水（阴宅水法最后两项「引擎无产出端」的 P2 挂账）。
 *
 * 判据三层：
 *  ① 几何原语（距离/方位/夹角/长度/蜿蜒/点到折线）；
 *  ② **行为**：合成地形下"平行贴身"与"发源近祖山+曲屈+入堂"各能命中，反向样本必须落空；
 *  ③ 接线 + 真机证据（缺文件 skip）。
 *
 * 语料：《疑龙经》「龙行必有随龙水，水随龙行龙行止」；《葬书》「水有四源…随龙水」；
 *      《平砂玉尺经》「辅龙发源…曲屈随龙到堂…是元辰入局」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  distanceM, bearingDeg, angleDiffDeg, pathLengthM, sinuosityOf, distanceToPathM,
  detectSuiLongWater, detectYuanChenWater,
} from '../../src/engine/fengshui/yin/suilong_yuanchen_water';
import type { WaterFeature } from '../../src/engine/fengshui/types';

const LAT0 = 34.4;
const LNG0 = 109.25;
const mLat = (m: number) => m / 110540;
const mLng = (m: number) => m / (111320 * Math.cos((LAT0 * Math.PI) / 180));
type Pt = [number, number];
const P = (southM: number, eastM: number): Pt => [LAT0 - mLat(southM), LNG0 + mLng(eastM)];

const vein: Pt[] = [P(0, 0), P(750, 0), P(1500, 0)];   // 祖山(北) → 结穴(南)
const water = (path: Pt[], source: 'osm' | 'dem_inferred' = 'osm'): WaterFeature => ({
  direction: '南', distance: 300, flowType: '来水', path, source, kind: 'stream',
});

describe('B4772 随龙水 / 元辰水', () => {
  it('① 几何原语：距离/方位/夹角/长度/蜿蜒/点到折线', () => {
    expect(distanceM(P(0, 0), P(0, 1000))).toBeGreaterThan(990);      // 东 1000m（局部等距近似 ±1%）
    expect(distanceM(P(0, 0), P(0, 1000))).toBeLessThan(1015);
    expect(distanceM(P(0, 0), P(1000, 0))).toBeGreaterThan(990);
    expect(distanceM(P(0, 0), P(1000, 0))).toBeLessThan(1015);
    expect(bearingDeg(P(0, 0), P(0, 1000))).toBeCloseTo(90, 0);         // 正东
    expect(bearingDeg(P(0, 0), P(1000, 0))).toBeCloseTo(180, 0);        // 正南
    expect(angleDiffDeg(10, 350)).toBe(20);
    expect(angleDiffDeg(0, 180)).toBe(180);
    expect(pathLengthM([P(0, 0), P(1000, 0)])).toBeGreaterThan(990);
    expect(pathLengthM([P(0, 0), P(1000, 0)])).toBeLessThan(1015);
    expect(sinuosityOf([P(0, 0), P(1000, 0)])).toBeCloseTo(1, 2);
    expect(sinuosityOf([P(0, 0), P(500, 300), P(1000, 0)])).toBeGreaterThan(1.1);
    expect(distanceToPathM(P(500, 200), [P(0, 0), P(1000, 0)])).toBeGreaterThan(190);
    expect(distanceToPathM(P(500, 200), [P(0, 0), P(1000, 0)])).toBeLessThan(210);
  });

  it('② 随龙水：平行且贴身 ⇒ 命中；垂直/过远/过短 ⇒ 落空', () => {
    // 与主脉平行、东侧 300m、长 1000m
    const ok = detectSuiLongWater(vein, [
      water([P(200, 300), P(700, 300), P(1200, 300)]),
      water([P(600, 300), P(600, 1300)]),                 // 垂直（走向正东）
      water([P(200, 2000), P(1200, 2000)]),               // 平行但 2000m 远
      water([P(200, 300), P(300, 300)]),                  // 只有 100m
    ]);
    expect(ok).not.toBeNull();
    expect(ok!.waterIndex).toBe(0);
    expect(ok!.judgment).toBe('accompany');
    expect(ok!.minDistM).toBeGreaterThan(250);
    expect(ok!.minDistM).toBeLessThan(350);
    expect(ok!.thresholds.maxMinDistM).toBe(500);          // 阈值诚实回写
    expect(ok!.note).toContain('随龙水');

    // 反证：只留不合格样本 ⇒ null（不臆断）
    expect(detectSuiLongWater(vein, [
      water([P(600, 300), P(600, 1300)]),
      water([P(200, 2000), P(1200, 2000)]),
      water([P(200, 300), P(300, 300)]),
    ])).toBeNull();
    // 空/退化输入
    expect(detectSuiLongWater([], [water([P(0, 0), P(100, 0)])])).toBeNull();
  });

  it('③ 元辰水：发源近祖山 + 曲屈 + 水尾入堂 ⇒ 命中；直线/发源过远 ⇒ 落空', () => {
    const xue = P(1500, 0);
    const zig: Pt[] = [P(0, 100), P(300, 180), P(600, 60), P(900, 160), P(1200, 50), P(1500, 0)];
    const ok = detectYuanChenWater(vein, [water(zig)], xue);
    expect(ok).not.toBeNull();
    expect(ok!.judgment).toBe('enter_court');
    expect(ok!.sourceDistM).toBeLessThan(200);            // 发源离祖山 ~100m
    expect(ok!.mouthDistM).toBeLessThan(50);
    expect(ok!.sinuosity).toBeGreaterThan(1.03);
    expect(ok!.note).toContain('元辰水');

    // 反证 1：近直线（蜿蜒 1.00）⇒ 不是"曲屈随龙"
    expect(detectYuanChenWater(vein, [water([P(0, 100), P(1500, 0)])], xue)).toBeNull();
    // 反证 2：发源离祖山 5km（不是"辅龙发源"）
    expect(detectYuanChenWater(vein, [water([P(5000, 5000), P(1500, 0)])], xue)).toBeNull();
    // 反证 3：水尾离穴 5km（不到堂）
    expect(detectYuanChenWater(vein, [water([P(0, 100), P(300, 180), P(5000, 5000)])], xue)).toBeNull();
  });

  it('④ 元辰水：水体存点方向相反（水尾在前）也必须命中，并标 reversed', () => {
    const xue = P(1500, 0);
    const zig: Pt[] = [P(0, 100), P(300, 180), P(600, 60), P(900, 160), P(1200, 50), P(1500, 0)];
    const rev = detectYuanChenWater(vein, [water([...zig].reverse())], xue);
    expect(rev).not.toBeNull();
    expect(rev!.reversed).toBe(true);
    expect(rev!.sourceDistM).toBeLessThan(200);
    expect(rev!.mouthDistM).toBeLessThan(50);
  });

  it('⑤ 接线：引擎 details → 派生 → 视图 → 渲染 → 图例 → 审计登记', () => {
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(idx).toContain('detectSuiLongWater, detectYuanChenWater');
    // B4775 迁移：改为先算成变量（细节与 recommendations 共用），断言能力不变
    expect(idx).toContain('suiLongWater: suiLongWaterReport,');
    expect(idx).toContain('yuanChenWater: yuanChenWaterReport,');
    // 只认主脉（level === 'main'）—— 支脉/砂走向不同，拿支脉判"随龙"会把横向水都算进来
    expect(idx).toContain("dragonVeins.find(v => v.level === 'main')");

    const derived = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(derived).toContain('details as any)?.suiLongWater');
    expect(derived).toContain('details as any)?.yuanChenWater');
    expect(derived).toContain('suiLongWaterData, yuanChenWaterData,');

    const view = fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8');
    expect(view).toContain('suiLongWater={suiLongWaterData}');
    expect(view).toContain('yuanChenWater={yuanChenWaterData}');

    const layers = fs.readFileSync('src/components/visualizations/terrain_map/terrain_map_extra_layers.ts', 'utf8');
    expect(layers).toContain("getGroup('元辰随龙')");
    expect(layers).toContain("color: '#87CEEB'");
    expect(layers).toContain("color: '#00BFFF'");
    expect(layers).toContain('dbg.suiLongWaterDrawn');

    const legend = fs.readFileSync('src/components/visualizations/LegendPanel.tsx', 'utf8');
    expect(legend).toContain("随龙水: '#87CEEB'");
    expect(legend).toContain("元辰水: '#00BFFF'");

    const audit = fs.readFileSync('src/engine/fengshui/yin/audit/pipeline_coverage.ts', 'utf8');
    expect(audit).toContain("'suiLongWater', 'yuanChenWater'");
  });

  it('⑥ 反证：旧「引擎无对应产出 / 尚未产出」注释不许复活（全阴宅域普查）', () => {
    const files = [
      'src/components/panels/yin/useYinDerived.ts',
      'src/engine/fengshui/yin/audit/pipeline_coverage.ts',
      'src/components/visualizations/terrain_map/terrain_map_extra_layers.ts',
    ];
    for (const f of files) {
      const s = fs.readFileSync(f, 'utf8');
      // 三种「我们没做」的写法都算复活（B4771 只堵了其中一条，另一种措辞溜过去了）
      expect(s).not.toContain('引擎无对应产出');
      expect(s).not.toContain('引擎尚未产出');
      expect(s).not.toContain('未实现该两项水法检测');
    }
    // 收口后必须留下"已实现"的可检索痕迹（否则下一个人还会再查一遍）
    const audit = fs.readFileSync('src/engine/fengshui/yin/audit/pipeline_coverage.ts', 'utf8');
    expect(audit).toContain('幽灵键已全部收口');
  });

  it('⑦ 渲染行为：两条水体各画一条 polyline（颜色与图例同值）+ 自证计数', async () => {
    const { renderExtraLayers } = await import('../../src/components/visualizations/terrain_map/terrain_map_extra_layers');
    const drawn: Array<{ pts: unknown; opts: any; popup?: string }> = [];
    const make = () => {
      const o: any = {
        addTo() { return o; },
        bindPopup(t: string) { o.popup = t; return o; },
      };
      drawn.push(o);
      return o;
    };
    const L = {
      polyline: (pts: unknown, opts: any) => { const o = make(); o.pts = pts; o.opts = opts; return o; },
      polygon: () => make(),
      marker: () => make(),
      circleMarker: () => make(),
      divIcon: () => ({}),
    };
    const groups: Record<string, { items: number }> = {};
    const getGroup = (name: string) => {
      groups[name] ??= { items: 0 };
      const g: any = { items: groups[name].items, addLayer() {} };
      return g;
    };
    const waterPath: Pt[] = [P(200, 300), P(700, 300), P(1200, 300)];
    const wf = { path: waterPath, flowType: '来水', source: 'osm' as const };
    const xue: Pt = P(1500, 0);
    (globalThis as any).window = { __yin2dDebug: {} };
    try {
      renderExtraLayers(L as any, getGroup as any, xue, 180, {
        suiLongWater: {
          waterIndex: 0, kind: 'stream', minDistM: 300, meanDistM: 300, lengthM: 1000,
          parallelDeg: 0, source: 'osm', judgment: 'accompany', note: '随龙水：…',
        },
        yuanChenWater: {
          waterIndex: 0, kind: 'stream', sourceDistM: 100, mouthDistM: 20, lengthM: 1500,
          sinuosity: 1.08, source: 'osm', reversed: false, judgment: 'enter_court', note: '元辰水：…',
        },
        waterFeatures: [wf],
      } as any);
    } finally {
      delete (globalThis as any).window;
    }
    const colors = drawn.filter((d) => d.opts?.color).map((d) => d.opts.color);
    expect(colors).toContain('#87CEEB');   // 随龙水
    expect(colors).toContain('#00BFFF');   // 元辰水
    // waterIndex 越界 ⇒ 一条都不画（不猜、不画错水体）
    drawn.length = 0;
    (globalThis as any).window = { __yin2dDebug: {} };
    try {
      renderExtraLayers(L as any, getGroup as any, xue, 180, {
        suiLongWater: { waterIndex: 9, minDistM: 1, meanDistM: 1, lengthM: 1, parallelDeg: 0, judgment: 'accompany', note: 'x' },
        yuanChenWater: undefined,
        waterFeatures: [wf],
      } as any);
    } finally {
      delete (globalThis as any).window;
    }
    expect(drawn.filter((d) => d.opts?.color).length).toBe(0);
  });

  it('⑧ 真机证据（probe_b4772，缺文件则 skip）：真实引擎 + 真实 DEM 两条均命中', () => {
    const EV = 'docs/evidence/_tmp_b4772_suilong_yuanchen.json';
    if (!fs.existsSync(EV)) return;
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(j.ok).toBe(true);
    expect(j.suiLongWater.judgment).toBe('accompany');
    expect(j.yuanChenWater.judgment).toBe('enter_court');
    // 阈值不需要"刚刚好"——但要能读出是哪条水体、多远
    expect(typeof j.suiLongWater.waterIndex).toBe('number');
    expect(j.yuanChenWater.sinuosity).toBeGreaterThan(1.03);
  });

  it('⑧b 报告正文同源（B4775）：details 有 ⇒ recommendations 必须有，且文案不带重复前缀', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    // 先算成变量（细节与建议共用一份结论，避免"两处各算一次"漂移）
    expect(s).toContain('const suiLongWaterReport = (() => {');
    expect(s).toContain('const yuanChenWaterReport = (() => {');
    expect(s).toContain('suiLongWater: suiLongWaterReport,');
    expect(s).toContain('yuanChenWater: yuanChenWaterReport,');
    // 建议行：只报"检出"，且去掉 note 自带的「随龙水：」前缀（否则会出现「随龙水：随龙水：…」）
    expect(s).toContain("recommendations.push(`随龙水：${suiLongWaterReport.note.replace(/^随龙水：/, '')}`)");
    expect(s).toContain("recommendations.push(`元辰水：${yuanChenWaterReport.note.replace(/^元辰水：/, '')}`)");

    // 真机证据（探针会断言 recommendations 同时含两条；缺失 skip）
    const EV = 'docs/evidence/_tmp_b4772_suilong_yuanchen.json';
    if (!fs.existsSync(EV)) return;
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(j.recommendations).toHaveLength(2);
    expect(j.recommendations[0]).toMatch(/^随龙水：走向与主脉平行/);
    expect(j.recommendations[1]).toMatch(/^元辰水：发源距祖山/);
    // 反证：不许出现重复前缀
    for (const line of j.recommendations) expect(line).not.toMatch(/^(随龙水|元辰水)：/);
  });

  it('⑨ 真机证据（2D 面板，缺文件则 skip）：两条水体输入 ⇒ 画来自洽', () => {
    const EV = 'docs/evidence/_tmp_b4642_yin2d_elements.json';
    if (!fs.existsSync(EV)) return;
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    const m = j?.map ?? {};
    // "输入 1 ⇒ 画出 1"，"输入 0 ⇒ 画出 0"（B4689 口径：只报画出分不清"没数据"与"没画"）
    expect(m.suiLongWaterDrawn).toBe(m.suiLongWaterInput);
    expect(m.yuanChenWaterDrawn).toBe(m.yuanChenWaterInput);
    expect(j.errors).toHaveLength(0);
  });
});
