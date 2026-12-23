/**
 * B5638 —— 用户原始清单里剩下的**寻龙/阳宅/门店/择日/紫微**条目（"逐一全部完成"）。
 *
 * 本批落地的十项：
 *  寻龙 P0-1 经纬度手输（点选会吸附网格，三次三个分 ⇒ 不可复现）
 *  寻龙 P0-2 可信度 + DEM 有效分辨率 显示在分数旁
 *  寻龙 P1-1 夸张倍数持久化（曾"4.0× 改回只剩 2.2×"）
 *  寻龙 P1-2 站内截图导出（PNG）+ 工具栏可收起
 *  阳宅 P1-1 罗盘锁定（默认锁：点图只选点不转盘）
 *  阳宅 P1-2 三流派分差解释
 *  门店 P1-1 效果图取景自适应（宽度实测 + 16:10）
 *  门店 P1-2 开店检查单（四块各一句 + 复制）
 *  择日 P2-1 只显示今天及以后（并说明隐藏了几个过去日期）
 *  紫微 P2-1 空宫借对宫推导展开（并修掉"读错字段导致每格都是 —"）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { describeBorrowStar } from '../../src/components/panels/ziwei/transit_overlay.ts';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B5638 寻龙/阳宅/门店/择日/紫微 剩余条目', () => {
  it('寻龙①：经纬度输入 + 半径显示（并接到父级，不走第二套落点逻辑）', () => {
    const tb = read('src/components/panels/yin/YinToolbar.tsx');
    expect(tb).toContain('data-testid="yin-coord-input"');
    expect(tb).toContain('aria-label="纬度"');
    expect(tb).toContain('aria-label="经度"');
    expect(tb).toContain('data-testid="yin-radius-info"');
    expect(tb).toContain('寻龙半径 {searchRadiusKm}km');
    expect(tb).toContain('onCoordinatesEnter');
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain('onCoordinatesEnter={(lat, lng) => {');
    // 与点选同一条路径：setSelectedPoint + 居中 + bbox 同步
    expect(panel).toMatch(/onCoordinatesEnter=\{\(lat, lng\) => \{[\s\S]{0,400}setSelectedPoint\(\[lat, lng\]\)[\s\S]{0,400}setBbox\(nb\)/);
  });

  it('寻龙②：分数旁显示 可信度 + DEM 有效分辨率（>60m 明说受限）', () => {
    const p = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(p).toContain('data-testid="yin-score-quality"');
    expect(p).toContain('数据可信度 {score}/100');
    expect(p).toContain('DEM {Math.round(res)}m/格');
    expect(p).toContain('微地形判据受限');
  });

  it('寻龙③：夸张倍数持久化（读写 localStorage，构造时回填）', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain("localStorage.getItem('yin3d_exaggeration')");
    expect(s).toContain("localStorage.setItem('yin3d_exaggeration'");
    expect(s).toContain('exaggeration: exagDisplay ?? exaggeration');
  });

  it('寻龙④：站内截图 + 工具栏收起（状态持久化）', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain('data-testid="yin3d-snapshot"');
    expect(s).toContain("captureSnapshot('overview')");
    expect(s).toContain('data-testid="yin3d-toolbar-collapse"');
    expect(s).toContain('data-testid="yin3d-toolbar-expand"');
    expect(s).toContain("localStorage.setItem('yin3d_toolbar_collapsed'");
  });

  it('阳宅①：罗盘锁定默认开，锁定态点图不改坐向', () => {
    const p = read('src/components/panels/FengshuiYangPanel.tsx');
    expect(p).toContain("localStorage.getItem('yang_luopan_lock') !== '0'");
    expect(p).toContain('data-testid="yang-luopan-lock"');
    // 锁定后提前 return（不写 degree/sitting/facing）
    expect(p).toMatch(/if \(luopanLocked\) return;[\s\S]{0,200}setDegree\(sittingDeg\)/);
  });

  it('阳宅②：三流派分差有一句解释（且写明不可横比）', () => {
    const p = read('src/components/panels/yang/YangResultsPanel.tsx');
    expect(p).toContain('data-testid="yang-school-score-note"');
    expect(p).toContain('分数不可横向比较');
    for (const k of ['八宅', '玄空', '河洛']) expect(p).toContain(k);
  });

  it('门店①：效果图取景自适应（实测容器宽度，替换写死 780×480）', () => {
    const p = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(p).toContain('data-testid="store-render3d-stage"');
    expect(p).toContain('new ResizeObserver(measure)');
    expect(p).toContain('width={view3dSize.w}');
    expect(p).toContain('height={view3dSize.h}');
    // 注释里还会提到 780（历史说明），只要求 JSX 属性不再写死
    expect(p).not.toMatch(/width=\{780\}\s*\n\s*height=\{480\}/);
  });

  it('门店②：开店检查单四块各一句 + 复制（缺数据写"未评估"）', () => {
    const p = read('src/components/panels/FengshuiStoreLayoutPanel.tsx');
    expect(p).toContain('data-testid="store-checklist"');
    expect(p).toContain('【开店检查单】');
    for (const k of ['① 选址', '② 外煞', '③ 店内布局', '④ 催动方法']) expect(p).toContain(k);
    expect(p).toContain('navigator.clipboard?.writeText(text)');
  });

  it('择日：只显示今天及以后，并如实说出隐藏了几个', () => {
    const p = read('src/components/panels/FengshuiOpenDatePanel.tsx');
    expect(p).toContain('data-testid="zeri-past-filtered"');
    expect(p).toContain('已隐藏 {filteredPastCount} 个已过去的日期');
    expect(p).toContain('candidates.filter((c) => isFuture(c.date))');
  });

  it('紫微：借对宫推导可展开（读对字段 + 亮度/力量比）', () => {
    const out = describeBorrowStar({
      emptyPalaceCount: 1,
      borrowResults: {
        7: {
          isBorrowed: true, palaceName: '父母', duigongName: '疾厄',
          borrowedStars: [
            { starName: '天同', powerRatio: 0.7, originalBrightness: '不', borrowedBrightness: '闲' },
            { starName: '死', powerRatio: 0.6, originalBrightness: '平', borrowedBrightness: '闲' },
          ],
        },
        9: { isBorrowed: false, palaceName: '官禄' },
      },
    }) as { emptyPalaceCount: number; list: Array<{ palaceName: string; duigongName: string; stars: Array<{ name: string; powerRatio: number; brightness: string | null }> }> };
    expect(out.emptyPalaceCount).toBe(1);
    expect(out.list).toHaveLength(1);                 // 只列"真的借了"的宫
    expect(out.list[0].palaceName).toBe('父母');
    expect(out.list[0].duigongName).toBe('疾厄');
    expect(out.list[0].stars[0]).toEqual({ name: '天同', powerRatio: 0.7, brightness: '不→闲' });
    const card = read('src/components/panels/ziwei/ZiweiTransitCards.tsx');
    expect(card).toContain('推导：本宫无主星');
    expect(card).toContain('brightness');
  });

  it('八字 P2：六亲有独立区块、健康只给方向+就医提示（不给结论）', () => {
    const p = read('src/components/panels/BaziPanel.tsx');
    // 六亲：已有"六亲详析"独立区块（本批只做核对，不重复造）
    expect(p).toContain('六亲详析');
    expect(p).toContain('analyzeLiuqin');
    // 健康：新块 + 免责
    expect(p).toContain('data-testid="bazi-health-direction"');
    expect(p).toContain('非医学诊断');
    expect(p).toContain('不构成医学诊断或用药建议');
    expect(p).toContain('如有不适请及时就医');
  });
});
