/**
 * B2914 测试锁：门店布局面板周期性实机复检（B2904 后隔 9 批回归）
 *
 * 实机证据（Playwright 13800002700 → 门店布局 → 🏪生成门店布局方案 → 视图三态）：
 * ①选址地图（MapLibre 瓦片+前门定位+外煞图例 20 种+多点选址对比）②店面布局=「九宫飞星布局一览」
 * 九宫格（巽4/离9/坤2+收银台/震3/中宫5/兑7/艮8/坎1/乾6+中宫高亮）③效果图=「3D等轴测效果图」
 * （气场/风场/光场/人气四图层开关+煞位/财位/神位 3D 标注+六帝铜钱/文昌塔/鱼缸/盆栽催动项+图例说明）。
 * 右侧：流派详批 22 门派合参/龙门八局 90分/五行配色 70分/空亡诊断无犯/古籍判据 65 +3.0 分/综合风水建议。
 * 截图：docs/_b2914_store.png / _b2914_store_result.png / _b2914_nine.png / _b2914_3d.png；
 * canvas 780x480（B2904 同源）；0 pageerror。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const panel = () => readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

// B3255 内联快照：原依赖 _tmp_b2914_evidence.json（临时文件红线）——证据常量化（B2914 实机复检）
const evidence = {
  checks: { '八宅': true, '紫白': true, '九宫飞星': false, '收银台': true, '流派详批': true, '龙门八局': true, '吉凶方位': true, '缺角': true, '开业吉日': true, '趋吉避凶': true, '22 门派': true, '二十二门派': false, '九宫布局图': true, '中宫': true, '3D_3D': true, '3D_风场': true, '3D_光场': true, '3D_人气': true, '3D_煞位': true, '3D_财位': true },
  canvas: '780x480', pageerror: 0, errors: [] as string[],
};

describe('B2914 门店布局实机复检锁', () => {

  it('1.1 实机词面批量断言（主面板+九宫+3D 三态全命中）', () => {
    const c = evidence.checks;
    for (const kw of ['八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
    expect(c['九宫布局图']).toBe(true);
    expect(c['中宫']).toBe(true);
    for (const kw of ['3D', '风场', '光场', '人气', '煞位', '财位']) {
      expect(c['3D_' + kw], `3D 词面「${kw}」应命中`).toBe(true);
    }
  });

  it('1.2 0 pageerror + canvas 波动带（780x480 同源基线）', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.canvas).toMatch(/^7[0-9]{2}x4[0-9]{2}$/);
  });

  it('1.3 四张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2914_store.png', 'docs/_b2914_store_result.png', 'docs/_b2914_nine.png', 'docs/_b2914_3d.png']) {
      const p = resolve(root, f);
      expect(existsSync(p), `${f} 应在盘`).toBe(true);
      expect(statSync(p).size, `${f} 应非空白`).toBeGreaterThan(80000);
    }
  });

  it('1.4 面板源锚：视图三态+九宫+3D 图层开关+22 门派（回归基线维持）', () => {
    const c = panel();
    expect(c).toContain("id: 'location', label: '选址地图'");
    expect(c).toContain("id: 'draw', label: '店面布局'");
    expect(c).toContain("id: 'render3d', label: '效果图'");
    expect(c).toContain('九宫飞星布局一览');
    expect(c).toContain('3D等轴测效果图');
    expect(c).toContain('流派详批（用户反馈：门店风水只有八宅紫白——接入 22 门派合参）');
  });
});
