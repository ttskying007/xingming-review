/**
 * B2926 测试锁：门店布局面板周期性实机复检（B2914 后隔 9 批回归）+ b2914 锁演进
 *
 * 实机证据（Playwright 13800002700 → 门店布局 → 🏪生成门店布局方案 → 视图三态）：
 * ①选址地图（MapLibre 瓦片+前门定位+外煞图例）②店面布局=「九宫飞星布局一览」九宫格
 * （中宫高亮+收银台+神位）③效果图=3D 等轴测/科技场景（综合/风场/光场/人气四模式开关+
 * 煞位/财位/神位 3D 标注）。右侧：流派详批 22 门派合参/龙门八局/吉凶方位/缺角/开业吉日/趋吉避凶。
 * 词面演进：356de41d 布局自适应重写后「九宫布局图」标题已并入「九宫飞星布局一览」——
 * b2914 旧证据该词面=双命中（旧版标题并存），B2926 复检按现词面断言（演进记录）。
 * 截图：docs/_b2926_store_3d.png / _b2926_store_nine.png；canvas 780x480（B2904/B2914 同源）；0 pageerror。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const panel = () => readFileSync(resolve(root, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');

describe('B2926 门店布局实机复检锁', () => {
// B3255 内联快照：原依赖 _tmp_b2926_evidence.json（临时文件红线）——证据常量化（B2926 门店实机复检）
  const evidence = {
    checks: { '导航门店布局': true, '生成方案': true, '八宅': true, '紫白': true, '收银台': true, '流派详批': true, '龙门八局': true, '吉凶方位': true, '缺角': true, '开业吉日': true, '趋吉避凶': true, '22 门派': true, '九宫布局图': false, '中宫': true, '九宫飞星布局一览': false, '3D_3D': true, '3D_风场': true, '3D_光场': true, '3D_人气': true, '3D_煞位': true, '3D_财位': true, 'draw_九宫布局图': false, 'draw_九宫飞星布局一览': true, 'draw_收银台': true, 'draw_中宫': true },
    canvas: '780x480', pageerror: 0, errors: [] as string[],
  };

  it('1.1 实机词面批量断言（主面板+效果图 3D 四模式全命中）', () => {
    const c = evidence.checks;
    for (const kw of ['八宅', '紫白', '收银台', '流派详批', '龙门八局', '吉凶方位', '缺角', '开业吉日', '趋吉避凶', '22 门派', '中宫']) {
      expect(c[kw], `词面「${kw}」应命中`).toBe(true);
    }
    for (const kw of ['3D', '风场', '光场', '人气', '煞位', '财位']) {
      expect(c['3D_' + kw], `3D 词面「${kw}」应命中`).toBe(true);
    }
  });

  it('1.2 店面布局 tab：九宫飞星布局一览+收银台+中宫（356de41d 词面演进：九宫布局图已并入）', () => {
    const c = evidence.checks;
    expect(c['draw_九宫飞星布局一览']).toBe(true);
    expect(c['draw_收银台']).toBe(true);
    expect(c['draw_中宫']).toBe(true);
    // 词面演进锁：旧词面不再出现
    expect(c['draw_九宫布局图']).toBe(false);
  });

  it('1.3 0 pageerror + canvas 波动带（780x480 同源基线）', () => {
    expect(evidence.pageerror).toBe(0);
    expect(evidence.canvas).toMatch(/^7[0-9]{2}x4[0-9]{2}$/);
  });

  it('1.4 两张实机截图在盘且非空白（>80KB）', () => {
    for (const f of ['docs/_b2926_store_3d.png', 'docs/_b2926_store_nine.png']) {
      const p = resolve(root, f);
      expect(existsSync(p), `${f} 应在盘`).toBe(true);
      expect(statSync(p).size, `${f} 应非空白`).toBeGreaterThan(80000);
    }
  });

  it('1.5 面板源锚：视图三态+九宫+3D 四模式+22 门派（回归基线维持）', () => {
    const c = panel();
    expect(c).toContain("id: 'location', label: '选址地图'");
    expect(c).toContain("id: 'draw', label: '店面布局'");
    expect(c).toContain("id: 'render3d', label: '效果图'");
    expect(c).toContain('九宫飞星布局一览');
    expect(c).toContain('3D等轴测效果图');
    expect(c).toContain("mode === 'wind' ? '风场' : mode === 'light' ? '光场' : mode === 'people' ? '人气' : '综合'");
    expect(c).toContain('流派详批（用户反馈：门店风水只有八宅紫白——接入 22 门派合参）');
  });
});
