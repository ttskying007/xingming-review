/**
 * B4771 —— 九星水法八方位产出端（此前 2D「黄泉九星」图层的九星标注恒空，P2 挂账）。
 *
 * 判据分三层：
 *  ① 引擎**行为**：八方位 × 九星，吉凶各 4；非法坐山 ⇒ []（不产「未知」标签）；
 *  ② 接线：`details.nineStarDirections` → `useYinDerived` → `TerrainMap.nineStarData`；
 *  ③ 反证：必须**复用** `buildNineStarPerMountain`（同一概念两套实现必然漂移，B4711）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildNineStarDirections } from '../../src/engine/fengshui/yin/water_method';

describe('B4771 九星水法八方位', () => {
  it('① 坎山：八方位各一星，吉凶各 4，且方位-星名与辅星翻卦一致', () => {
    const list = buildNineStarDirections('子');
    expect(list).toHaveLength(8);
    const byDir = Object.fromEntries(list.map((n) => [n.dir, n.star]));
    // 本卦（坎/北）= 辅弼；上→中→下→中→上→中→下 变爻得贪狼…破军
    expect(byDir['北']).toBe('辅弼');
    expect(byDir['西']).toBe('贪狼');
    expect(byDir['东']).toBe('巨门');
    expect(byDir['南']).toBe('禄存');
    expect(byDir['西北']).toBe('文曲');
    expect(byDir['东南']).toBe('廉贞');
    expect(byDir['东北']).toBe('武曲');
    expect(byDir['西南']).toBe('破军');
    expect(list.filter((n) => n.luck === 'auspicious')).toHaveLength(4);
    expect(list.filter((n) => n.luck === 'inauspicious')).toHaveLength(4);
    // 角度：正北 0°、正东 90°、正南 180°、正西 270°（顺时针）
    expect(list.find((n) => n.dir === '北')!.angle).toBe(0);
    expect(list.find((n) => n.dir === '东')!.angle).toBe(90);
    expect(list.find((n) => n.dir === '南')!.angle).toBe(180);
    expect(list.find((n) => n.dir === '西')!.angle).toBe(270);
  });

  it('② 同卦三山结果一致；换坐山则排布不同（不是常量表）', () => {
    const a = buildNineStarDirections('子');
    const b = buildNineStarDirections('壬');
    const c = buildNineStarDirections('癸');
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    const kan = buildNineStarDirections('子');
    const dui = buildNineStarDirections('酉');
    expect(kan.map((n) => n.star).join(',')).not.toBe(dui.map((n) => n.star).join(','));
  });

  it('③ 非法坐山 ⇒ []（不产出「未知」星，B3918）', () => {
    expect(buildNineStarDirections('')).toEqual([]);
    expect(buildNineStarDirections('甲子')).toEqual([]);
    expect(buildNineStarDirections('北')).toEqual([]);
  });

  it('④ 反证：必须复用 buildNineStarPerMountain，不许另写一套翻卦', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/water_method.ts', 'utf8');
    const fn = s.indexOf('export function buildNineStarDirections');
    expect(fn).toBeGreaterThan(0);
    const body = s.slice(fn, fn + 1200);
    expect(body).toContain('buildNineStarPerMountain(sitting)');
    // 反证：函数体内不许出现第二份变爻序列（FLIP_SEQ 之类）
    expect(body).not.toMatch(/FLIP_(SEQ|ORDER)\s*=/);
  });

  it('⑤ 接线：引擎 details → 面板 → 2D 渲染 + 图例 + 自证计数', () => {
    const idx = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(idx).toContain('nineStarDirections: buildNineStarDirections(sittingMountainName)');
    expect(idx).toMatch(/buildNineStarDirections\s*,?\s*\}\s*from '\.\/water_method\.ts'/);

    const derived = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(derived).toContain('details as any)?.nineStarDirections');
    expect(derived).toContain('luMaGuiRenData, huangQuanData, nineStarData,');

    const view = fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8');
    expect(view).toContain('nineStarData={nineStarData}');

    const layers = fs.readFileSync('src/components/visualizations/terrain_map/terrain_map_extra_layers.ts', 'utf8');
    expect(layers).toContain('props.nineStarData');
    expect(layers).toContain('__yin2dDebug.nineStarSectors');
    // 画扇形（不是 8 个文字标签）——否则 z14 下互相压掉 8/9（B4757 口径：被压掉的标签等于没有）
    const fn = layers.indexOf('props.nineStarData && props.nineStarData.length > 0');
    expect(fn).toBeGreaterThan(0);
    const body = layers.slice(fn, fn + 1600);
    expect(body).toContain('L.polygon');
    expect(body).toContain('九星水法·${ns.star}');

    const legend = fs.readFileSync('src/components/visualizations/LegendPanel.tsx', 'utf8');
    expect(legend).toContain("九星水法吉方: '#22c55e'");
    expect(legend).toContain("九星水法凶方: '#ef4444'");
    const map = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(map).toContain('九星水法吉方');

    const audit = fs.readFileSync('src/engine/fengshui/yin/audit/pipeline_coverage.ts', 'utf8');
    // 幽灵键裁决：产出端与消费端都要登记（否则审计会报 phantom / 无读者）
    expect(audit).toContain("'nineStarDirections'");
  });

  it('⑦ 真机证据（缺文件则 skip）：八瓣扇形全画出、4 吉 4 凶、零 pageerror', () => {
    const EV = 'docs/evidence/_tmp_b4642_yin2d_elements.json';
    if (!fs.existsSync(EV)) return;   // 证据未生成：跳过但不失败（B4119 口径）
    const j = JSON.parse(fs.readFileSync(EV, 'utf8'));
    expect(j?.map?.nineStarSectors).toBe(8);
    expect(j?.map?.nineStarAuspicious).toBe(4);
    /**
     * 扇形必须进「黄泉九星」组（这一组 = 8 瓣扇形 + N 条黄泉标注）。
     *
     * B5067 —— 旧断言写死 `>= 11`（= 3 条黄泉标注 + 8 瓣），**把“某个坐山的标注条数”当成了常量**：
     * 八煞黄泉只有 **8/24 坐山**成立（B4733），本证据文件（`_tmp_b4642_yin2d_elements.json`）
     * 是与 2D 元素盘点共享的，换坐山/取数就变成 **9**（ 8 扇形 + 1 标注）⇒ 假红（B4119「场景变了」）。
     * 判据只该锁**不变量**：`扇形数 ≤ 该组子项数`（多出来的就是标注，随坐山而变）。
     */
    expect(j.map.groupCounts['黄泉九星']).toBeGreaterThanOrEqual(j.map.nineStarSectors);
    expect(j.errors).toHaveLength(0);
  });

  it('⑥ 反证：旧「未实现（P2 登记）」注释不许复活', () => {
    for (const f of [
      'src/components/panels/yin/useYinDerived.ts',
      'src/components/visualizations/terrain_map/terrain_map_extra_layers.ts',
    ]) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s).not.toContain('九星水法方位数据尚未实现');
    }
  });
});
